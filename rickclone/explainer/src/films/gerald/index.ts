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
  captions: { words: 2, size: 84 },
  overlays: [
    // times come from the measured words (never raw seconds): the tag lands on "Day", the stamp on "complaint"
    { kind: 'tag', text: 'DAY 1', at: 4.0, x: 0.5, y: 0.16 },
    { kind: 'stamp', text: 'ALMOST TRUE', at: 9.38, x: 0.5, y: 0.38, rotate: -8 },
  ],
  create: (canvas, o) => Film.create(canvas, o),
};
