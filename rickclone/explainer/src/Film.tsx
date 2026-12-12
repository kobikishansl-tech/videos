import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FILMS } from './films';
import { FilmEngine } from './types';
import { Captions } from './Captions';
import { SpeedLines } from './SpeedLines';
import { Overlays } from './Overlays';

export interface FilmProps {
  film: string; // a FilmDef id
  quality: number; // 0: one subframe per frame (stills, previews); 1: each shot's motion blur
  scale: number; // render scale (0.5 for quick drafts; measure at 1, see references/loop.md)
  captions: boolean;
  audio: boolean;
  [key: string]: unknown;
}

let fontsReady: Promise<void> | null = null;
/** Open fonts only (SIL OFL, licences in public/fonts): Inter for in-world text, Archivo Black for captions. */
export function loadFonts() {
  if (!fontsReady) {
    const faces = [
      new FontFace('Inter', `url(${staticFile('fonts/Inter-Bold.ttf')}) format('truetype')`, { weight: '700' }),
      new FontFace('Inter', `url(${staticFile('fonts/Inter-Black.ttf')}) format('truetype')`, { weight: '900' }),
      new FontFace('CapSans', `url(${staticFile('fonts/ArchivoBlack-Regular.ttf')}) format('truetype')`, { weight: '900' }),
    ];
    fontsReady = Promise.all(faces.map((f) => f.load())).then((fs) => {
      for (const f of fs) (document.fonts as unknown as { add: (f: FontFace) => void }).add(f);
    });
  }
  return fontsReady;
}

/** Static fine noise over the picture (fixes #11/#29): a tiled SVG turbulence at ~4% in overlay
 *  blend dithers the sky gradients and the truck stripe so the 8-bit H.264 does not band. Static on
 *  purpose: animated grain shimmers on encoders, this reads as texture. */
const GRAIN =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="240" height="240" filter="url(#n)"/></svg>'
  );

const Grain: React.FC = () => (
  <AbsoluteFill
    style={{
      pointerEvents: 'none',
      backgroundImage: `url("${GRAIN}")`,
      backgroundRepeat: 'repeat',
      opacity: 0.045,
      mixBlendMode: 'overlay',
    }}
  />
);

// FIX PASS 2 #3 (motion + refs look): the refs carry drifting dust/atmosphere in every lamplit
// scene. 42 deterministic motes (seeded hash, no Math.random - renders must be reproducible),
// slow diagonal drift + sway + twinkle, screen-blended so they only ADD light. This is the
// refs' 'particles' layer, not per-pixel grain (measured: grain adds ~0 to YDIF through the
// 12 Mbps cap; structured motes move whole blobs).
const rng = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const MOTES = Array.from({ length: 42 }, (_, i) => ({
  bx: rng(i * 3 + 1),
  by: rng(i * 3 + 2),
  s: 0.0022 + rng(i * 3 + 3) * 0.0035,
  vx: 0.010 + rng(i * 7 + 11) * 0.022,
  vy: -(0.005 + rng(i * 7 + 12) * 0.013),
  ph: rng(i * 7 + 13) * 6.28,
  o: 0.30 + rng(i * 7 + 14) * 0.35, // round 8: brighter motes (dust measured +0.08 YDIF at 0.2-0.5)
}));
const Dust: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      {MOTES.map((m, i) => {
        const x = (((m.bx + t * m.vx) % 1.1) + 1.1) % 1.1 - 0.05;
        const y = (((m.by + t * m.vy) % 1.1) + 1.1) % 1.1 - 0.05;
        const sway = Math.sin(t * 0.7 + m.ph) * 0.012;
        const tw = 0.75 + 0.25 * Math.sin(t * 2.1 + m.ph * 2);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: (x + sway) * width,
              top: y * height,
              width: m.s * width,
              height: m.s * width,
              borderRadius: '50%',
              background: '#fff',
              opacity: m.o * tw,
              filter: 'blur(1.5px)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const FilmPlayer: React.FC<FilmProps> = ({ film: id, quality, scale, captions, audio, thumbCam }) => {
  const film = FILMS.find((f) => f.id === id);
  if (!film) throw new Error(`No film "${id}" in src/films/index.ts`);
  // a thumbnail's own camera ({ pos, tgt, fov }), read by an engine's renderShot if it supports one
  (globalThis as { __thumbCam?: unknown }).__thumbCam = thumbCam ?? null;
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<FilmEngine | null>(null);
  const [init] = useState(() => delayRender(`Building ${id}`));
  const first = useRef(true);

  useEffect(() => {
    let e: FilmEngine | null = null;
    loadFonts()
      .then(() => film.create(canvas.current!, { width, height, scale }))
      .then((x) => {
        e = x;
        setEngine(x);
      })
      .catch((err) => cancelRender(err));
    return () => e?.dispose();
  }, [film, width, height, scale]);

  useLayoutEffect(() => {
    if (!engine) return;
    const h = delayRender(`frame ${frame}`);
    try {
      engine.frame(frame / fps, fps, quality);
      // FIX PASS 2 QA sidecar: the rig's projected head boxes for this frame. render.mjs
      // captures these console lines into <name>.qa_head.jsonl (onBrowserLog).
      const qa = (engine as { qaBoxes?: () => unknown }).qaBoxes?.();
      if (qa) console.log(`QA_HEAD ${JSON.stringify({ f: frame, heads: qa })}`);
    } catch (err) {
      cancelRender(err);
    }
    continueRender(h);
    if (first.current) {
      first.current = false;
      continueRender(init);
    }
  }, [engine, frame, fps, quality, init]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <canvas ref={canvas} width={width} height={height} style={{ width, height }} />
      <Grain />
      <Dust />
      <SpeedLines bursts={film.bursts ?? []} />
      {film.overlays ? <Overlays overlays={film.overlays} /> : null}
      {captions ? <Captions words={film.words} style={film.captions} /> : null}
      {audio && film.voice ? <Audio src={staticFile(film.voice)} /> : null}
    </AbsoluteFill>
  );
};
