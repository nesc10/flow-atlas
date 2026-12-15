import { start } from './atlas.ts';
import type { Published } from './published.ts';

declare const SNAPSHOT:Published;
start(SNAPSHOT);
