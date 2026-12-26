import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchCues } from '../scripts/search-captions.mjs';
test('从 WebVTT 提取整毫秒的时间点，跳过注释和格式标签，拒绝重叠与损坏的字幕', () => {
  const body =
    '\uFEFFWEBVTT\r\n\r\nNOTE 未发布备注\r\n\r\na1\r\n00:00:54.150 --> 00:00:58.200 align:start\r\n先输入 <b>@</b>\r\n再选图片\r\n\r\n01:01.120 --> 01:02.000\r\n完成';
  assert.deepEqual(searchCues(body, 'sample.vtt'), [
    [54150, '先输入 @ 再选图片'],
    [61120, '完成'],
  ]);
  assert.throws(() => searchCues(body.replace('01:01.120', '00:58.000'), 'sample.vtt'), /字幕重叠/);
  assert.throws(() => searchCues(body.replace('01:02.000', '01:65.000'), 'sample.vtt'), /请检查字幕时间/);
  assert.throws(() => searchCues('WEBVTT\n\nNOTE 只有批注', 'example.vtt'), /字幕为空/);
});
