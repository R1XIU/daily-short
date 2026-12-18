// The ant film: "What Happens If You Shrink to the Size of an Ant?" (PILES.md, REVISIONS.md in films/06-ant).
import { FilmDef, Word } from '../../types';
import { DURATION, Film, W } from './film';
import words from './words.json';

const words_ = words as Word[];

export const ant: FilmDef = {
  id: 'Ant',
  duration: DURATION,
  words: words_,
  // speed lines on the two falls past the glass, from the words
  bursts: [
    { a: W.ant0 - 0.05, b: W.and0 - 0.1, cx: 0.5, cy: 0.5 },
    { a: W.fall0 - 0.05, b: W.walk1 - 0.1, cx: 0.5, cy: 0.5 },
  ],
  // the channel's voice (Piper lessac, PILES.md); words.json is its timing
  voice: 'ant/voice.wav',
  // the channel's captions (the Earth film's)
  captions: { words: 1, pairShort: true, y: 0.705, lead: 0.1, font: 'Fredoka', weight: 700, size: 77, color: '#FFFFFF', stroke: 7, strokeColor: '#2A2230', shadow: '0px 4px 8px rgba(42,34,48,0.5)' },
  create: (canvas, o) => Film.create(canvas, o),
};
