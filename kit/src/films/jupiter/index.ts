// The Jupiter film: "Can You Land on Jupiter?" (PILES.md, STYLE.md, REVISIONS.md in the project folder).
import { FilmDef, Word } from '../../types';
import { DURATION, Film, W } from './film';
import words from './words.json';

const words_ = words as Word[];

export const jupiter: FilmDef = {
  id: 'Jupiter',
  duration: DURATION,
  words: words_,
  // speed lines on the two big beats, from the words: he falls fast, the winds throw him
  bursts: [
    { a: W.falls - 0.05, b: W.first - 0.1, cx: 0.5, cy: 0.55 },
    { a: W.throw - 0.1, b: W.a0 - 0.15, cx: 0.45, cy: 0.5 },
  ],
  // the channel's voice (Piper lessac, PILES.md); words.json is its timing
  voice: 'jupiter/voice.wav',
  // the channel's captions (the black hole film's)
  captions: { words: 1, pairShort: true, y: 0.705, lead: 0.1, font: 'Fredoka', weight: 700, size: 77, color: '#FFFFFF', stroke: 7, strokeColor: '#2A2230', shadow: '0px 4px 8px rgba(42,34,48,0.5)' },
  create: (canvas, o) => Film.create(canvas, o),
};
