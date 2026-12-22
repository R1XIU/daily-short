// The whale film: "What Happens If You Get Swallowed by a Whale?" (PILES.md, REVISIONS.md in films/11-whale).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];

export const whale: FilmDef = {
  id: 'Whale',
  duration: DURATION,
  words: words_,
  // the channel's voice (Kokoro am_liam, PILES.md); words.json is its timing
  voice: 'whale/voice.wav',
  // the channel's captions (the Earth film's)
  captions: { words: 1, pairShort: true, y: 0.705, lead: 0.1, font: 'Fredoka', weight: 700, size: 77, color: '#FFFFFF', stroke: 7, strokeColor: '#2A2230', shadow: '0px 4px 8px rgba(42,34,48,0.5)' },
  create: (canvas, o) => Film.create(canvas, o),
};
