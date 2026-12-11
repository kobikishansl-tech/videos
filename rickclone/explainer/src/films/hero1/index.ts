// HERO-1: the vertical-slice hero-shot test (Gerald moving the piano, golden hour).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];

export const hero1: FilmDef = {
  id: 'Hero1',
  duration: DURATION,
  words: words_,
  voice: 'hero1/voice.wav',
  captions: {
    words: 2,
    size: 118,
    y: 0.68,
    stroke: 11,
    activeColor: '#ffd23f',
    chunks: [[0, 1], [2, 3], [4, 6], [7, 7]],
  },
  overlays: [],
  create: (canvas, o) => Film.create(canvas, o),
};
