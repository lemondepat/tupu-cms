import { md, inspectPracticeLinks } from '../src/preview.ts';

// Only links recognized by the reader. Draft bodies never reach a browser.
export function practiceTargets(articles) {
  const targets = new Map(),
    warnings = [];
  let count = 0;
  for (const article of articles) {
    const { body, documentId } = article;
    const { active, message } = inspectPracticeLinks(body);
    if (message) warnings.push({ documentId, message });
    if (!active) continue;
    let found = 0;
    for (const block of md.parse(body, {})) {
      if (block.type !== 'inline') continue;
      for (const t of block.children || []) {
        if (t.type !== 'link_open') continue;
        const href = t.attrGet('href');
        if (!/^\/(?:academy|learn)\/[a-z0-9-]+\/?(?:\?[a-zA-Z0-9=&_-]+)?$/.test(href)) continue;
        const ids = targets.get(href) || new Set();
        ids.add(documentId);
        targets.set(href, ids);
        found++;
      }
    }
    if (found !== active) throw Error('本机入口规则已变化，请核对文章解析与浏览器检查范围。');
    count += found;
  }
  return { count, targets, warnings };
}
export function expectedChapter(href) {
  const p = new URL(href, 'http://127.0.0.1').searchParams;
  if (
    ![
      'watch',
      'chapter',
      'extract',
      'studio',
      'boardfilm',
      'typefilm',
      'gradefilm',
      'catfilm',
      'barfilm',
      'gallery',
    ].some((k) => p.has(k))
  )
    return;
  return Number(p.get('chapter') || p.get('step') || 1);
}
