// The Green Room - FilmDef: phrase-chunk captions with active-word highlight, the LONDON tag,
// the CASE CLOSED stamp, and the loop end card. Word indices into words.json (whisper-timed).
import { FilmDef, Word } from '../../types';
import { Film, DURATION, W } from './film';
import words from './words.json';

const words_ = words as Word[];

export const green: FilmDef = {
  id: 'GreenRoom',
  duration: DURATION,
  words: words_,
  voice: 'green/voice.wav',
  // FIX PASS 2 #4: ONE word at a time (refs' measured style), fixed size for the whole film,
  // yellow ONLY on the explicit emphasis list (numbers, key nouns, punchline words) - never
  // stop-words. No phrase chunks: the brand-wrap problem does not exist in this script.
  captions: {
    words: 1,
    size: 160,
    y: 0.68,
    stroke: 8,
    activeColor: '#ffd23f',
    emphasis: [1, 4, 10, 16, 21, 29, 35, 38, 44, 57, 61, 62, 69, 79, 87, 96, 99, 112, 116, 121, 128, 135, 144, 146, 149, 153],
  },
  overlays: [
    { kind: 'tag', text: 'LONDON, 1862', at: 4.55, x: 0.5, y: 0.13, hold: 3.6 },
    // FIX PASS 2 #6: stamp in empty upper-right space (never across the chest/face), slam+SFX,
    // held 0.9 s so it is gone before the end card at 42.95 (no graphic collision).
    { kind: 'stamp', text: 'CASE CLOSED', at: W.stamp + 0.69, x: 0.66, y: 0.2, rotate: -6, hold: 0.9 },
    // FIX PASS 2 #4: card shrunk to fit the safe width (96 px made 'PAINT RESPONSIBLY.' wider
    // than the frame and it collided with the stamp).
    { kind: 'card', text: 'PAINT RESPONSIBLY.', at: W.card + 0.10, x: 0.5, y: 0.32, size: 72 },
  ],
  create: (canvas, o) => Film.create(canvas, o),
};
