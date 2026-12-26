import { login } from './admin.mjs';
const admin = await login();
const labels = {
  demoVideo:'动手练习示范视频', readerData: '学习内容与展示设置', title: '标题', section: '栏目', summary: '摘要', slug: '链接标识', cover: '封面', body: '正文',
  video: '教学视频', videoUrl: '视频直链', practiceTitle: '互动课程名称', practicePath: '互动课程路径',
  scenario: '创作场景', difficulty: '适合水平', prompt: '可复制提示词', chapters: '视频章节',
  canvasPath: '示例画布路径', category: '分类', tags: '标签', relatedArticles: '相关文章',
  createdAt: '创建时间', updatedAt: '最近修改', createdBy: '创建人', updatedBy: '修改人',
  name: '名称', description: '说明',
};
const hints = {
  demoVideo:'场景实训中独立播放的操作录屏，使用带字幕的 MP4。',
  readerData: '互动课可在 steps 编辑场景、选项、答案和解析。学习路径可调整 lessons 和 checks。保留 kind 和固定标识，更新后请在本机预览。',
  slug: '使用简短的英文和连字符，例如 video-edit。发布后请保持不变。',
  summary: '用一两句话说明读者能学会什么，最多 500 字。',
  scenario: '按用户想完成的任务归类，建议沿用已有场景名称。',
  difficulty: '选择课程、案例或提示词适合的用户水平。其他文章可以留空。',
  prompt: '直接填写用户可复制的完整指令。模型选择、替换素材和参数说明请写在正文。',
  chapters: '按开始时间排序。填写跟练步骤后，章节可与对应步骤联动。步骤从 1 开始。',
  video: '从媒体库选择或上传，推荐 MP4。可与互动课程同时使用。',
  videoUrl: '也可填写 HTTPS 视频文件地址。已选择教学视频时优先播放媒体库文件。',
  practicePath: '填写主站单课路径，预览时会显示「开始练习」。',
  canvasPath: '只填写公开画布的预览路径，例如 /preview/画布编号。',
};
for (const model of ['article', 'category', 'tag']) {
  const path = '/content-manager/content-types/api::' + model + '.' + model + '/configuration';
  const { settings, layouts, metadatas } = (await admin(path)).data.contentType;
  delete metadatas.documentId;
  for (const [field, { edit, list }] of Object.entries(metadatas)) {
    delete list.mainField;
    if (labels[field]) edit.label = list.label = labels[field];
    if (hints[field]) edit.description = hints[field];
    if (field === 'practicePath') edit.placeholder = '/app/practice/tupu-whats-new/whatsnew-seedance-video-edit';
    if (field === 'scenario') edit.placeholder = '例如电商设计、商业摄影、影视广告';
  }
  settings.defaultSortBy = 'updatedAt';
  settings.defaultSortOrder = 'DESC';
  settings.pageSize = 20;
  if (model === 'article') {
    layouts.list = ['title','section','scenario','category','updatedAt'];
    layouts.edit = [
      ['title','section'], ['slug','category'], ['scenario','difficulty'], ['summary'],
      ['cover','video'], ['videoUrl'], ['demoVideo'], ['practiceTitle','practicePath'], ['chapters'],
      ['prompt'], ['body'], ['canvasPath','tags'], ['relatedArticles'], ['readerData'],
    ].map(row => row.map(name => ({ name, size: 12 / row.length })));
  } else {
    layouts.list = ['name', 'slug', 'updatedAt'];
  }
  await admin(path, 'PUT', { settings, layouts, metadatas });
  console.log('已配置中文编辑布局', model);
}
