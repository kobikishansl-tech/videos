// The explainer test film (master prompt M1): 10 s, one location, walk + talk, captions, overlays.
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];

export const gerald: FilmDef = {
  id: 'GeraldM1',
  duration: DURATION,
  words: words_,
  voice: 'gerald/voice.wav',
  // phrase chunks (word indices into words.json): numbers stay with their nouns, breaks on clause ends
  captions: {
    words: 2,
    // refs measure caption block ≈ 0.075 × H (ref_still_measurements.json); 84 px was 0.044 × H
    size: 118,
    y: 0.68,
    stroke: 11,
    activeColor: '#ffd23f',
    chunks: [
      [0, 2], [3, 5], [6, 7], [8, 9], [10, 13], [14, 16], [17, 17], [18, 19], [20, 22],
    ],
  },
  overlays: [
    // tag pops with the second cut (2.98) so the badge reads from the first relevant shot, bigger
    { kind: 'tag', text: 'DAY 1', at: 3.05, x: 0.5, y: 0.165 },
    // stamp slams after the deadpan hold (W.stamp), in clear sky left of Gerald, never on the keys
    { kind: 'stamp', text: 'ALMOST TRUE', at: 10.15, x: 0.3, y: 0.3, rotate: -6 },
    // end-card tagline bounce for the replay loop
    { kind: 'card', text: 'MOVING. MOSTLY.', at: 11.0, x: 0.5, y: 0.32 },
  ],
  create: (canvas, o) => Film.create(canvas, o),
};
