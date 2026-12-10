// The Green Room - FilmDef: phrase-chunk captions with active-word highlight, the LONDON tag,
// the CASE CLOSED stamp, and the loop end card. Word indices into words.json (whisper-timed).
import { FilmDef, Word } from '../../types';
import { Film, DURATION } from './film';
import words from './words.json';

const words_ = words as Word[];

export const green: FilmDef = {
  id: 'GreenRoom',
  duration: DURATION,
  words: words_,
  voice: 'green/voice.wav',
  captions: {
    words: 2,
    size: 84,
    y: 0.68,
    stroke: 8,
    activeColor: '#ffd23f',
    chunks: [
      [0, 4], [5, 10], [11, 16], [17, 21], [22, 27], [28, 35], [36, 41], [42, 46],
      [47, 53], [54, 61], [62, 69], [70, 79], [80, 88], [89, 98], [99, 102], [103, 105], [106, 109],
    ],
  },
  overlays: [
    { kind: 'tag', text: 'LONDON, 1862', at: 4.55, x: 0.5, y: 0.13, hold: 3.6 },
    { kind: 'stamp', text: 'CASE CLOSED', at: 41.9, x: 0.3, y: 0.3, rotate: -6 },
    { kind: 'card', text: 'PAINT RESPONSIBLY.', at: 42.95, x: 0.5, y: 0.32 },
  ],
  create: (canvas, o) => Film.create(canvas, o),
};
