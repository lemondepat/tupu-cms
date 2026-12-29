// 从读者页使用的品牌几何导出后台图标、站点图标及预览标志。
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { transform } from 'esbuild';

const logo = await transform(await readFile('reader/logoWordmark.ts','utf8'), {loader:'ts', format:'esm'});
const { BOAT_VB, BOAT_MARK, BOAT_COLORS } = await import('data:text/javascript;base64,' + Buffer.from(logo.code).toString('base64'));
const { ink, sun, sail } = BOAT_COLORS.light;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOAT_VB}" role="img" aria-label="灵感图谱">
  <path d="${BOAT_MARK.sun}" fill="${sun}"/>
  <path d="${BOAT_MARK.sail}" fill="${sail}"/>
  <path d="${BOAT_MARK.hull}" fill="${ink}"/>
</svg>
`;
await writeFile('public/tupu-logo.svg', svg);
const image = sharp(Buffer.from(svg), {density: 288});
await image.resize(168,168).extend({top:12, bottom:12, left:12, right:12, background:'#ffffff'})
  .flatten({background:'#ffffff'}).png().toFile('src/admin/extensions/tupu.png');
await writeFile('favicon.png', await readFile('reader/favicon-32.png'));
