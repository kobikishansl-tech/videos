// The explainer's overlays (master prompt #8): a DAY tag that slams in (scale 2 -> 1 over 6 frames)
// and an ALMOST TRUE-style stamp that hits harder (scale 2 -> 1 in 3 frames, decaying shake, pop-past-1
// overshoot). All times are seconds of the film; position is a 0-1 fraction of the frame. Text sits in
// the safe area: nothing above y 0.115 or below y 0.80, 64 px side margins.
import React from 'react';
import { useCurrentFrame, useVideoConfig, AbsoluteFill } from 'remotion';

export interface Overlay {
  kind: 'tag' | 'stamp' | 'card';
  text: string;
  size?: number; // card font size, px (default 96) - long taglines must fit the safe width
  at: number; // seconds when it slams in
  x?: number; // 0-1, default 0.5
  y?: number; // 0-1
  color?: string;
  rotate?: number; // degrees, stamps lean
  hold?: number; // seconds it stays up; default: until the film ends
}

const easeSlam = (k: number, from: number) => {
  // from -> 1 with overshoot: from -> 1.06 -> 1.0
  if (k >= 1) return 1;
  if (k < 0.5) return from - (from - 1) * (k / 0.5); // from -> 1
  return 1 + 0.06 * Math.sin(((k - 0.5) / 0.5) * Math.PI); // settle with overshoot
};

const easeCard = (k: number) => {
  // end-card tagline bounce: 0.6 -> 1.08 -> 1.0 over ~12 frames
  if (k >= 1) return 1;
  if (k < 0.55) return 0.6 + (k / 0.55) * 0.48;
  return 1.08 - ((k - 0.55) / 0.45) * 0.08;
};

export const Overlays: React.FC<{ overlays: Overlay[] }> = ({ overlays }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {overlays.map((o, i) => {
        const dt = t - o.at;
        if (dt < 0) return null;
        if (o.hold !== undefined && dt > o.hold) return null;
        const frames = dt * fps;
        const stamp = o.kind === 'stamp';
        const card = o.kind === 'card';
        const k = Math.min(1, frames / (stamp ? 4 : card ? 12 : 6));
        const scale = card ? easeCard(k) : easeSlam(k, stamp ? 3 : 2);
        // stamp: 300% -> 100% in 4 frames, small decaying shake (2-3 px)
        const shake = stamp && frames < 4 ? (1 - frames / 4) * (frames % 2 === 0 ? -1 : 1) * 3 : 0;
        // tag: 6-frame slide-in from above (translateY -40 -> 0) alongside the scale-in
        const slide = !stamp && !card && frames < 6 ? -40 * (1 - k) : 0;
        const opacity = k > 0 ? 1 : 0;
        const common: React.CSSProperties = {
          position: 'absolute',
          left: (o.x ?? 0.5) * width,
          top: (o.y ?? 0.4) * height,
          transform: `translate(-50%, -50%) translate(${shake}px, ${slide}px) rotate(${o.rotate ?? (stamp ? -6 : 0)}deg) scale(${scale})`,
          opacity,
          fontFamily: stamp ? 'CapSans, sans-serif' : "'Inter', sans-serif",
          fontWeight: 900,
          whiteSpace: 'nowrap',
        };
        if (card) {
          return (
            <div key={i} style={{ ...common, fontFamily: 'CapSans, sans-serif', color: o.color ?? '#fcfaf4', fontSize: o.size ?? 96, letterSpacing: '-0.01em', textShadow: '0 6px 20px rgba(0,0,0,0.45)' }}>
              {o.text}
            </div>
          );
        }
        if (stamp) {
          return (
            <div key={i} style={{ ...common, color: o.color ?? '#d93a2b', border: `6px solid ${o.color ?? '#d93a2b'}`, padding: '10px 26px', borderRadius: 10, fontSize: 64, letterSpacing: 2, textShadow: '0 4px 14px rgba(0,0,0,0.35)', background: 'rgba(252,250,244,0.10)' }}>
              {o.text}
            </div>
          );
        }
        return (
          <div key={i} style={{ ...common, background: '#2e5a8a', color: '#fcfaf4', padding: '8px 22px', borderRadius: 12, fontSize: 54, boxShadow: '0 6px 18px rgba(0,0,0,0.3)' }}>
            {o.text}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
