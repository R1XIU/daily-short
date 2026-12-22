// The tunnel film: "What Happens If You Jump Through the Earth?" (PILES.md, REVISIONS.md in films/10-tunnel).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];

export const tunnel: FilmDef = {
  id: 'Tunnel',
  duration: DURATION,
  words: words_,
  // the channel's voice (Piper ryan, PILES.md); words.json is its timing
  voice: 'tunnel/voice.wav',
  // the channel's captions (the Earth film's)
  captions: { words: 1, pairShort: true, y: 0.705, lead: 0.1, font: 'Fredoka', weight: 700, size: 77, color: '#FFFFFF', stroke: 7, strokeColor: '#2A2230', shadow: '0px 4px 8px rgba(42,34,48,0.5)' },
  create: (canvas, o) => Film.create(canvas, o),
};
