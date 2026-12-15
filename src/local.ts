import snapshot from './data/flows.json' with {type:'json'};
import { start } from './atlas.ts';

start(snapshot,'local');
