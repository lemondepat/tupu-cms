import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practiceTargets, expectedChapter } from '../scripts/practice-targets.mjs';
test('本地练习实测只收录前台能打开的允许地址，按入口合并来源，排除正文、示例代码、外链和媒体', () => {
  const url = '/academy/asset-library?watch=1&step=5';
  const yes = '[实录](' + url + ')';
  const { count, targets, warnings } = practiceTargets([
    {
      documentId: 'one',
      body: [
        yes,
        yes,
        '[外链](https://example.org' + url + ')',
        '[主站](/app/practice/collection/test)',
        '[错别字](/academy/asset-library?watch=1&step=55)',
        '[媒体](/uploads/learn.jpg)',
        '[未允许](//example.org/learn/asset-library)',
      ].join('\n'),
    },
    {
      documentId: 'two',
      body:
        yes +
        '\n常见错误 ' +
        String.fromCharCode(96) +
        '[代码](/academy/asset-library)' +
        String.fromCharCode(96),
    },
    { documentId: 'three', body: '[编辑器](/learn/image-editor/?project=cat&time=day)' },
    { documentId: 'four', body: null },
  ]);
  assert.equal(count, 4);
  assert.equal(targets.size, 2);
  assert.deepEqual([...targets.get(url)], ['one', 'two']);
  assert.deepEqual(
    warnings.map((w) => w.documentId),
    ['one'],
  );
  assert.equal(expectedChapter(url), 5);
  assert.equal(expectedChapter('/academy/course-design-poster-layout?drill=1&typefilm=1&chapter=3'), 3);
  assert.equal(expectedChapter('/academy/asset-library?drill=1&step=5'), undefined);
  assert.equal(expectedChapter('/academy/asset-library?watch=1'), 1);
});
