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
    // FIX PASS 2 #4: single-word captions, fixed size, emphasis-list-only highlight
    words: 1,
    size: 160,
    y: 0.68,
    stroke: 10,
    activeColor: '#ffd23f',
    emphasis: [3, 6, 7],
  },
  overlays: [],
  create: (canvas, o) => Film.create(canvas, o),
};
