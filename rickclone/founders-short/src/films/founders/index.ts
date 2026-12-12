// The founders film: three quits, one receipts payoff, 58.8s from the measured voice.
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];

export const founders: FilmDef = {
  id: 'Founders',
  duration: DURATION,
  words: words_,
  voice: 'founders/voice.wav',
  captions: { words: 3 },
  create: (canvas, o) => Film.create(canvas, o, 'navy'),
};
