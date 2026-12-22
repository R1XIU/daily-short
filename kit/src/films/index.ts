// Every film in this project. A new film: copy films/starter (the minimal template, a day and a night look) or
// films/mill (the full worked example) to films/<name>, then add it here.
import { FilmDef } from '../types';
import { ant } from './ant';
import { earth } from './earth';
import { jupiter } from './jupiter';
import { lightning } from './lightning';
import { nosleep } from './nosleep';
import { quicksand } from './quicksand';
import { tunnel } from './tunnel';
import { water } from './water';
import { mill } from './mill';
import { starterDay, starterNight } from './starter';

export const FILMS: FilmDef[] = [ant, earth, jupiter, lightning, mill, nosleep, quicksand, starterDay, starterNight, tunnel, water];
