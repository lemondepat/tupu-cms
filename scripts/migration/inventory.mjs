import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

// Freeze the actual exercises (including reader-side corrections), not the pre-edit course feed.
export async function inventory() {
  const b = await build({
    stdin: { contents: `
      export { buildCourses, withCourseMedia } from './reader/data';
      export { references } from './reader/SupportCatalog';
      export { releases } from './reader/resources';
      export { journal } from './reader/Journal';
      export { paths } from './reader/Paths';
      export { pieces } from './reader/collections';`, resolveDir:process.cwd() },
    bundle:true, platform:'node', format:'esm', write:false, loader:{'.css':'empty'},jsx:'automatic'
  });
  const x=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'));
  const lessons=JSON.parse(await readFile('public/learn/catalog.json','utf8')).map(x.withCourseMedia);
  const portal={courses:x.buildCourses(lessons,[]),articles:[],offline:false};
  return {help:x.references([],'help'),faq:x.references([],'faq'), lessons,paths:x.paths,
    cases:x.pieces(portal,'cases'),prompts:x.pieces(portal,'prompts'),journal:x.journal, releases:x.releases};
}
