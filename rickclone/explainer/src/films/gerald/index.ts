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
  // FIX PASS 2 #4: ONE word at a time (refs' measured style), fixed size for the whole film,
  // yellow ONLY on the explicit emphasis list. Emphasis words (indices into words.json):
  // never(4) couch(7) piano(13) four(15) flights(16) alone(17) complaint(22).
  captions: {
    words: 1,
    size: 160,
    y: 0.68,
    stroke: 10,
    activeColor: '#ffd23f',
    emphasis: [4, 7, 13, 15, 16, 17, 22],
  },
  overlays: [
    // tag pops with the second cut (2.98) so the badge reads from the first relevant shot, bigger
    { kind: 'tag', text: 'DAY 1', at: 3.05, x: 0.5, y: 0.165 },
    // stamp slams after the deadpan hold (W.stamp), in clear sky left of Gerald, never on the keys
    // FIX PASS 2 #6: stamp moved to empty upper-right space - it sat across Gerald's chest
    { kind: 'stamp', text: 'ALMOST TRUE', at: 10.15, x: 0.7, y: 0.22, rotate: -6, hold: 0.85 },
    // end-card tagline bounce for the replay loop
    { kind: 'card', text: 'MOVING. MOSTLY.', at: 11.0, x: 0.5, y: 0.32 },
  ],
  create: (canvas, o) => Film.create(canvas, o),
};
