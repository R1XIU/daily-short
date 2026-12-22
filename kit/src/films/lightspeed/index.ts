// The light-speed film: "What happens if you travel at almost the speed of light?" (films/15-lightspeed).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

const words_ = words as Word[];

export const lightspeed: FilmDef = {
  id: 'LightSpeed',
  duration: DURATION,
  words: words_,
  // the channel's voice (Kokoro am_liam, PILES.md); words.json is its timing
  voice: 'lightspeed/voice.wav',
  // the channel's captions (the Earth film's)
  captions: { words: 1, pairShort: true, y: 0.705, lead: 0.1, font: 'Fredoka', weight: 700, size: 77, color: '#FFFFFF', stroke: 7, strokeColor: '#2A2230', shadow: '0px 4px 8px rgba(42,34,48,0.5)' },
  create: (canvas, o) => Film.create(canvas, o),
};
