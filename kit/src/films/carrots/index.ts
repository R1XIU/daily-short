// The carrots film: "What happens if you eat too many carrots?" (PILES.md, REVISIONS.md in films/18-carrots).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const carrots: FilmDef = {
  id: 'Carrots',
  duration: DURATION,
  words: words as Word[],
  voice: 'carrots/voice.wav',
  // the channel's captions (the tunnel film's)
  captions: { words: 1, pairShort: true, y: 0.705, lead: 0.1, font: 'Fredoka', weight: 700, size: 77, color: '#FFFFFF', stroke: 7, strokeColor: '#2A2230', shadow: '0px 4px 8px rgba(42,34,48,0.5)' },
  create: (canvas, o) => Film.create(canvas, o),
};
