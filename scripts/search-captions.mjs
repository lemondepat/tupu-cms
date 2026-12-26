// The Academy records plain, timed Chinese narration in WebVTT. Build this
// compact lookup only from the public files next to local teaching films.
export function searchCues(source, file) {
  const blocks = source
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n[ \t]*\n+/);
  if (!/^WEBVTT(?:\s|$)/.test(blocks.shift() || '')) throw Error('请检查字幕文件头 ' + file);
  const results = [];
  const parse = stamp => {
    const parts = /^(?:(\d+):)?([0-5]\d):([0-5]\d)\.(\d{3})$/.exec(stamp);
    if (!parts) throw Error('请检查字幕时间 ' + file + ' ' + stamp);
    return ((+(parts[1] || 0) * 60 + +parts[2]) * 60 + +parts[3]) * 1000 + +parts[4];
  };
  let end = 0;
  for (const block of blocks) {
    if (/^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(block)) continue;
    const lines = block.trim().split('\n');
    if (!lines[0].includes('-->')) lines.shift();
    const range = /^(\S+)\s+-->\s+(\S+)/.exec(lines.shift() || '');
    const line = lines
      .join(' ')
      .replace(/<[^>]*>/g, '')
      .trim();
    if (!range || !line) throw Error('请检查字幕 ' + file + ' 第 ' + (results.length + 1) + ' 句');
    const start = parse(range[1]);
    const stop = parse(range[2]);
    if (start < end || stop <= start) throw Error('字幕重叠或时长无效 ' + file + ' ' + range[1]);
    end = stop;
    results.push([start, line]);
  }
  if (!results.length) throw Error('字幕为空 ' + file);
  return results;
}
