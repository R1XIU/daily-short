// The pepper film: "What happens if you eat the world's hottest pepper?" (PILES.md, REVISIONS.md in films/20-pepper).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const pepper: FilmDef = {
  id: 'Pepper',
  duration: DURATION,
  words: words as Word[],
  voice: 'pepper/voice.wav',
  // the channel's captions (the tunnel film's)
  captions: { words: 1, pairShort: true, y: 0.705, lead: 0.1, font: 'Fredoka', weight: 700, size: 77, color: '#FFFFFF', stroke: 7, strokeColor: '#2A2230', shadow: '0px 4px 8px rgba(42,34,48,0.5)' },
  create: (canvas, o) => Film.create(canvas, o),
};
