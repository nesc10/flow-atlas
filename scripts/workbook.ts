import { execFileSync } from 'node:child_process';

export const sessionDate=(s:string)=>new Date(s.replace(/^As of /,'').replaceAll('-',' ')+' 00:00 UTC').toISOString().slice(0,10);

export const clean = (s: string) => s.replace(/<[^>]+>/g,'').replaceAll('&amp;','&').replaceAll('&#39;',"'")
  .replaceAll('&quot;','"').replaceAll('&nbsp;',' ').trim();

export function worksheet(name: string, sheet: number, limit=Infinity) {
  const xml = (file: string) => execFileSync('unzip', ['-p',name,'xl/'+file+'.xml'],
    {encoding:'utf8', maxBuffer:48*1024*1024});
  const strings = Array.from(xml('sharedStrings').matchAll(/<si>(.*?)<\/si>/gs), m=>clean(m[1]));
  const rows: string[][] = [];
  for (const row of xml('worksheets/sheet'+sheet).matchAll(/<row r="(\d+)"[^>]*>(.*?)<\/row>/gs)) {
    if (+row[1]>limit) break;
    const cells: string[] = [];
    for (const cell of row[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      const index = Array.from(cell[1]).reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
      const value = cell[3]?.match(/<v>(.*?)<\/v>/)?.[1] ?? '';
      cells[index] = cell[2].includes('t="s"') && value ? strings[+value] : value;
    }
    rows[+row[1]-1]=cells;
  }
  return rows;
}
