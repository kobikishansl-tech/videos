// The explainer's overlays (master prompt #8): a DAY tag that slams in (scale 2 -> 1 over 6 frames)
// and an ALMOST TRUE-style stamp that hits harder (scale 2 -> 1 in 3 frames, decaying shake, pop-past-1
// overshoot). All times are seconds of the film; position is a 0-1 fraction of the frame. Text sits in
// the safe area: nothing above y 0.115 or below y 0.80, 64 px side margins.
import React from 'react';
import { useCurrentFrame, useVideoConfig, AbsoluteFill } from 'remotion';

export interface Overlay {
  kind: 'tag' | 'stamp';
  text: string;
  at: number; // seconds when it slams in
  x?: number; // 0-1, default 0.5
  y?: number; // 0-1
  color?: string;
  rotate?: number; // degrees, stamps lean
}

const easeSlam = (k: number) => {
  // 0 -> 1 with overshoot: 2 -> 1.06 -> 1.0 in 6 frames
  if (k >= 1) return 1;
  if (k < 0.5) return 2 - k * 2; // 2 -> 1
  return 1 + 0.06 * Math.sin(((k - 0.5) / 0.5) * Math.PI); // settle with overshoot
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
        const frames = dt * fps;
        const stamp = o.kind === 'stamp';
        const k = Math.min(1, frames / (stamp ? 3 : 6));
        const scale = easeSlam(k);
        // 3-frame shake on the stamp, decaying
        const shake = stamp && frames < 4 ? (1 - frames / 4) * (frames % 2 === 0 ? -1 : 1) * 10 : 0;
        const opacity = k > 0 ? 1 : 0;
        const common: React.CSSProperties = {
          position: 'absolute',
          left: (o.x ?? 0.5) * width,
          top: (o.y ?? 0.4) * height,
          transform: `translate(-50%, -50%) translate(${shake}px, 0) rotate(${o.rotate ?? (stamp ? -8 : 0)}deg) scale(${scale})`,
          opacity,
          fontFamily: stamp ? 'CapSans, sans-serif' : "'Inter', sans-serif",
          fontWeight: 900,
          whiteSpace: 'nowrap',
        };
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
