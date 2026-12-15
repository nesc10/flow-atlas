import { copyFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

const site='dist/pages';
await mkdir(site,{recursive:true});
await build({
  entryPoints:['src/pages.ts'],bundle:true,minify:true,target:'es2022',
  outfile:site+'/dist/atlas.js'
});
for(const file of ['index.html','design.html','atlas.css','LICENSE'])await copyFile(file,site+'/'+file);
