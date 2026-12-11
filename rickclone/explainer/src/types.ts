// What a film gives the player: its length, its words (for the captions), and an engine that draws any time.
export interface Word {
  w: string; // the word
  s: number; // start, seconds
  e: number; // end, seconds
  p: string; // punctuation after it
}

/** Frame-wide speed lines on a panic beat: from a to b seconds, round a clear oval at (cx, cy) (0-1 of the frame). */
export interface Burst {
  a: number;
  b: number;
  cx: number;
  cy: number;
}

/** How the captions look and move: set these from the teardown's caption section (reverse-video). */
export interface CaptionStyle {
  /** FIX PASS 2 #4: word indices (into the film's words.json) that may be highlighted yellow;
   *  stop-words never highlight. When absent, no word is highlighted (refs' measured fill is
   *  white in all 16 cells). */
  emphasis?: number[];
  words: number; // words a caption (the worked example's reference: 1; the cold test's: 3)
  minHold: number; // with words > 1: a caption that would be gone sooner (s) takes one more word
  y: number; // the caption's centre, 0-1 of the frame height
  lead: number; // seconds a caption comes up before its first word is spoken
  font: string; // 'CapSans' (Archivo Black) or 'Inter' (open fonts in public/fonts)
  weight: number;
  size: number; // px at 1080 wide
  color: string;
  stroke: number; // outline width, px (0: none)
  strokeColor: string;
  shadow: string; // CSS text-shadow
  /** explicit phrase chunks, [firstWordIndex, lastWordIndex] inclusive — overrides `words` grouping */
  chunks?: [number, number][];
  /** colour of the spoken (active) word, e.g. a brand yellow */
  activeColor?: string;
}

export interface FilmEngine {
  /** draw the film at t seconds; quality 0 = one subframe (previews), 1 = each shot's motion blur */
  frame(t: number, fps: number, quality: number): void;
  dispose(): void;
  /** FIX PASS 2 QA: project every placed actor's rig head sphere to screen px after frame(t).
   *  render.mjs captures the console line into <name>.qa_head.jsonl for qa.py's rig gates. */
  qaBoxes?(): { id: string; box: [number, number, number, number] }[];
}

/** An on-screen overlay (DAY tag, ALMOST TRUE stamp): slams in at `at` seconds. See src/Overlays.tsx. */
export interface Overlay {
  kind: 'tag' | 'stamp' | 'card';
  text: string;
  size?: number; // card font size, px (default 96) - long taglines must fit the safe width
  at: number;
  x?: number;
  y?: number;
  color?: string;
  rotate?: number;
  /** how long the overlay stays up (s); default until the film ends */
  hold?: number;
}

export interface FilmDef {
  id: string; // the Remotion composition id
  duration: number; // seconds
  words: Word[];
  bursts?: Burst[];
  overlays?: import('./Overlays').Overlay[];
  /** the captions, if they differ from the worked example's (src/Captions.tsx, DEFAULT_CAPTIONS) */
  captions?: Partial<CaptionStyle>;
  /** the narration under public/, e.g. 'mill/voice.wav' (played when the audio prop is on) */
  voice?: string;
  create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }): FilmEngine | Promise<FilmEngine>;
}
