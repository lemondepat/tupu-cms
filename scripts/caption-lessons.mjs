// From the CMS root, run `node scripts/caption-lessons.mjs` to check the four
// edited recordings and stage WebVTT locally. Add --write to refresh the public
// tracks after review, then run build:reader. FFMPEG may name a local binary.
// Nothing in this script starts the app, synthesizes speech, or accesses a URL.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';

const staging = '.local/caption-audit';
const localFFmpeg = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const ffmpeg = process.env.FFMPEG || (existsSync(localFFmpeg) ? localFFmpeg : 'ffmpeg');
const catalog = JSON.parse(readFileSync('public/learn/catalog.json', 'utf8'));
const rate = 8000;
const trackDir = 'public/learn/recordings';

// These cuts mirror the mux commands in record-{lamp,reference,image-editor}.
// In particular, the old STL offer, screen positions and button names have
// been removed from the recordings and should not reappear in the captions.
const cut = (from, to) => "aselect='not(between(t," + from + ',' + to + "))',asetpts=N/SR/TB";
const trim = end => 'atrim=end=' + end + ',asetpts=PTS-STARTPTS';
const edits = {
  'wn4-intro': cut(3.75, 9.73),
  'wn4-try-explode': cut(7.65, 10.14),
  'wn4-try-recolor': cut(4.76, 7.14),
  'wn4-export': trim(7.94),
  'wn4-summary': trim(7.62),
  'why-text-fails-product': trim(13.96),
  'inspect-refs': trim(14.23),
  'reuse-as-plugin': trim(11.46),
  'wn2-edit-text': 'atrim=start=2.96,asetpts=PTS-STARTPTS',
};

// Offsets in seconds, measured from the start of each edited voice clip.
// The spoken lines follow the recordings, including the terminology used
// there. Current UI instructions live in the accompanying step cards.
const lines = {
  'whatsnew-3d-parts-recolor': {
    'wn4-intro': [
      [0, '我们已经把一个真实的 3D 台灯模型'],
      [2.61, '放到了画布上。'],
      [4.05, '全屏拖滑杆炸开查看结构，'],
      [6.68, '还能按零件免费改颜色和透明度。'],
    ],
    'wn4-two-paths': [
      [0, '无论新生成还是已有模型，'],
      [2.28, '都可以直接拆件。'],
    ],
    'wn4-do-split': [
      [0, '现在亲手试一次！'],
      [1.82, '点击 3D 台灯节点上方高亮的「拆件」按钮，'],
      [5.5, '在弹窗里点确认拆分。'],
      [7.61, '右侧会拆出一个新的已拆件 3D 节点，'],
      [10.71, '并自动推进。'],
    ],
    'wn4-try-explode': [
      [0, '右侧已经拆出了「已拆件 · 3D 台灯」新节点！'],
      [3.94, '点击它右上角的全屏图标，'],
      [6.04, '打开 3D 查看器。'],
      [7.92, '亲眼看看底座、灯柱、柔光灯芯、'],
      [11.22, '外灯罩、顶盖，'],
      [12.93, '5 个零件优雅散开！'],
    ],
    'wn4-try-recolor': [
      [0, '在全屏查看器里，'],
      [1.65, '直接点击灯罩或底座，选中零件。'],
      [4.88, '拖动色盘换色、调透明度，'],
      [7.4, '比如把灯罩调半透明，看内部灯芯。'],
      [10.56, '改色完全 0 金币，不收费。'],
    ],
    'wn4-export': [
      [0, '选中 3D 节点，'],
      [1.73, '上方工具栏可直接「下载 GLB」，'],
      [5.1, '导入 Blender、C4D 等渲染。'],
    ],
    'wn4-tips': [
      [0, '填写零件名时优先写 3～8 个核心大件，'],
      [3.96, '如底座、灯柱、灯罩，'],
      [6.36, '别写螺丝钉等过小细节。'],
      [8.57, '另外，不同部件材质或颜色区分越明显，'],
      [12.24, 'AI 切分接缝越利落。'],
    ],
    'wn4-summary': [
      [0, '恭喜完成 3D 拆件实操课！'],
      [2.66, '你已经亲手把 3D 台灯拆成了 5 个零件，'],
      [5.71, '并在全屏里炸开改色。'],
    ],
  },
  'basics-multi-ref': {
    intro: [
      [0, '欢迎来到第四课，'],
      [1.66, '多图参考与精准控图！'],
      [4.29, '做电商主图、品牌海报或者角色分镜时，'],
      [8.35, '甲方绝不允许产品外观随便变样。'],
      [11.44, '这节课带你搞懂怎么用多图参考，'],
      [14.12, '加上 @ 编号引用，'],
      [15.93, '把产品和场景同时控得稳稳当当。'],
    ],
    'why-text-fails-product': [
      [0, '先理解一个底层原理。'],
      [2.01, '为什么纯文字锁不住真实产品？'],
      [4.87, '因为文字是高度压缩的抽象符号，'],
      [7.64, '哪怕你写得再细，'],
      [9.5, '模型每次去噪还是会重新猜高宽比、'],
      [12.66, '倒角和纹理。'],
    ],
    'how-multiref-works': [
      [0, '单张图生图通常只改背景或风格，'],
      [3.01, '而多图参考允许你把「拍什么」'],
      [5.49, '和「在哪拍」拆开给模型。'],
      [7.53, '比如商品白底图配实景客厅图，'],
      [10.82, '或者角色定妆照配指定服装道具，'],
      [13.86, '让模型像摄影棚布景一样，'],
      [16.12, '把多份视觉线索融进同一张画面。'],
    ],
    'inspect-refs': [
      [0, '画布左侧已经放好了两张素材。'],
      [2.7, '上方是棚拍的鼠尾草绿蓝牙音箱主体，'],
      [6.12, '下方是茶几留白的原木客厅场景。'],
      [8.91, '注意看场景图特意留出了摆放空间，'],
      [12.13, '清晨窗光方向也很清晰。'],
    ],
    'create-target-image': [
      [0, '先点击上方蓝牙音箱节点右侧亮起的加号，'],
      [4.01, '选择「图片」，'],
      [5.41, '新建一个用于多图融合的下游图片节点。'],
    ],
    'connect-second-ref': [
      [0, '再按住下方原木客厅节点右侧的加号，'],
      [3.15, '拖出连线，'],
      [4.46, '接到刚建好的目标图片节点左侧。'],
      [7.43, '这样一张图片节点就同时接进了'],
      [9.8, '两张上游参考图，'],
      [11.71, '提示词框上方也会出现'],
      [13.55, '「图片 1」和「图片 2」两枚有序标签。'],
    ],
    'mention-rule': [
      [0, '同时连入多张图以后，'],
      [1.86, '千万别让模型猜谁放进谁里面。'],
      [4.7, '在提示词框里输入 @ 符号，'],
      [7.05, '就能联想引用对应编号的参考图。'],
      [10.15, '用一句话说清四件事。'],
      [12.11, '谁是主体、放在哪儿、'],
      [14.2, '保留哪些产品细节、'],
      [15.87, '怎么融入现场光线。'],
    ],
    'write-mention-prompt': [
      [0, '现在选中目标图片节点，'],
      [2.11, '输入带 @image1 和 @image2 的精准分工指令。'],
      [6.18, '你也可以直接点下方按钮，'],
      [7.83, '一键填入标准写法。'],
    ],
    'avoid-ref-conflicts': [
      [0, '在点击生成之前，'],
      [1.7, '花十秒记住多图参考最容易翻车的三个坑。'],
      [5.63, '第一，写明遵循场景图光线，'],
      [8.68, '避免棚拍死白光像生硬抠图。'],
      [11.81, '第二，说明产品占桌面的大小比例。'],
      [15.11, '第三，补一句保持主体原始材质与造型不变，'],
      [19.14, '防止风格词把产品改变形。'],
    ],
    'run-fusion': [
      [0, '好啦，点击提示词框右下角的「生成」按钮，'],
      [3.69, '看看音箱自然融入原木客厅茶几后的'],
      [6.27, '真实商业摄影效果！'],
      [8.22, '演练模式零金币。'],
    ],
    'check-fusion-quality': [
      [0, '融图大片出来啦！'],
      [1.73, '像专业商业修图师一样验收三个地方。'],
      [5.01, '茶几透视和音箱底面贴不贴合，'],
      [8.01, '音箱底部有没有真实的接触阴影，'],
      [10.72, '顶部金属旋钮有没有反射出清晨窗光。'],
      [14.18, '这三点都对了，'],
      [15.46, '画面就有了真实拍摄的质感。'],
    ],
    'inpaint-and-hd': [
      [0, '如果桌面上多了件杂物，'],
      [2.01, '选中成品图，'],
      [3.54, '用顶部的「局部重绘」涂抹杂物和投影，'],
      [7.07, '定稿后再点「一键高清」。'],
      [9.48, '想动手练习局部重绘，'],
      [11.37, '可以看「商业设计」里的专课'],
      [13.52, '《精准局部重绘与魔棒选区》。'],
    ],
    'layer-and-poster': [
      [0, '灵感图谱还打通了出图到排版的最后一公里。'],
      [4.16, '点顶部动作栏的「图片分层」，'],
      [6.4, '可以把音箱主体和背景拆成独立透明图层，'],
      [10.14, '直接进海报排版器加主标题、'],
      [12.8, '卖点标和价格签，'],
      [14.68, '整张电商海报全在画布里搞定。'],
    ],
    'reuse-as-plugin': [
      [0, '把常用的融图提示词和参数保存成「插件」，'],
      [4.1, '下次选中产品图后，'],
      [5.76, '就能从左侧工具栏一键套用，'],
      [8.58, '也可以在提示词里输入「/」引用。'],
    ],
    finish: [
      [0, '第四课完课啦！'],
      [1.41, '你已经掌握了多图参考的底层逻辑、'],
      [4.42, '@ 编号分工、避坑清单和后期精修链路。'],
      [8.76, '点「完成」转为自由画布，'],
      [10.87, '或者点「下一课」，'],
      [12.13, '学习直接改视频与商业配音！'],
    ],
  },
  'whatsnew-image-editor': {
    'wn2-intro': [
      [0, '我们已经把一份分好 8 个独立图层的'],
      [2.77, '植物展海报放到了画布上。'],
      [5.13, '接下来我们直接打开「图片编辑」，'],
      [7.78, '跟练面板和聚光灯会全程留在右侧，'],
      [10.68, '陪你一步步动手操作！'],
    ],
    'wn2-open-editor': [
      [0, '点击海报正上方高亮的「图片编辑」按钮，'],
      [3.51, '打开统一图片编辑器。'],
      [5.8, '编辑器会自动停靠在左侧，'],
      [8.64, '右侧跟练抽屉不会遮挡操作，'],
      [11.24, '打开后本步自动推进！'],
    ],
    'wn2-select-layer': [
      [0, '看最左侧高亮的图层列表！'],
      [2.3, '这里列出了底图和全部 8 个独立图层，'],
      [5.58, '可以拖拽排序、隐藏或锁定。'],
      [8.41, '现在点击选中「花朵主体」或任意一层，'],
      [11.66, '选中后自动推进！'],
    ],
    'wn2-per-layer-grade': [
      [0, '点击上方高亮的「调色」按钮！'],
      [2.7, '调色工具（曝光、饱和度、'],
      [5.46, '色阶、曲线、色彩平衡与滤镜）'],
      [8.91, '只作用于当前选中的图层。'],
      [11.52, '你可以试着把花朵调得更浓烈或黑白，'],
      [14.81, '文字和底图完全不受影响！'],
    ],
    'wn2-crop-tool': [
      [0, '再点击上方高亮的「裁剪」按钮！'],
      [2.92, '选中「整张图片」时，'],
      [4.65, '可按 1:1、3:4、9:16 裁整张海报。'],
      [9.49, '选中单个图片图层时，'],
      [11.42, '还能只裁剪这一层多余的边缘。'],
    ],
    'wn2-edit-text': [
      [0, '切回「排版」，双击画布上的「花期」，'],
      [3.04, '「4 月 16 日到 5 月 24 日」，'],
      [5.32, '就能直接改字并调用 52 款字体、'],
      [8.38, '渐变填色与曲线文字！'],
    ],
    'wn2-open-templates': [
      [0, '点击左侧竖条工具栏高亮的「模板」图标！'],
      [3.86, '弹出的面板顶部可以切换'],
      [6.21, '「系统模板」「我的模板」和「AI 排版」。'],
      [10.01, '没灵感时直接让 AI 看图出整版，'],
      [13.17, '改好的版式还能存成「我的模板」复用。'],
    ],
    'wn2-safety-net': [
      [0, '改完想看前后差异，'],
      [1.89, '长按顶栏高亮的「按住对比」一秒看原样。'],
      [5.44, '万一调色或挪位改乱了，'],
      [7.61, '随时点旁边的「一键恢复」，'],
      [9.68, '就能回到刚分层时的干净状态，'],
      [12.25, '放心大胆试错！'],
    ],
    'wn2-extract-back': [
      [0, '点击左下角高亮的「全部提取到画布」，'],
      [3.11, '或先点单个图层，再点「提取选中素材」，'],
      [6.58, '就会按你当前的调色和改字效果，'],
      [9.16, '把独立图层拆回画布变成新节点！'],
    ],
    'wn2-summary': [
      [0, '恭喜完成！'],
      [1.26, '你已经亲手在图片编辑器里走通了'],
      [4.16, '选图层、逐层调色、裁剪、改字、'],
      [7.74, '模板与 AI 排版、按住对比，'],
      [10.35, '以及提取图层回画布全流程。'],
      [13.09, '下一课带你实战'],
      [14.59, '「Seedance 2.5 直接改视频」！'],
    ],
  },
  'whatsnew-seedance-video-edit': {
    'wn3-intro': [
      [0, '连上一段 4～30 秒的原视频，'],
      [2.62, '写清要改什么，'],
      [4.09, '换背景、换衣服、加下雪或夜景，'],
      [7.53, 'Seedance 2.5 就能在原视频上直接修改，'],
      [10.91, '画面比例和时长自动跟随原片。'],
    ],
    'wn3-edit-vs-ref': [
      [0, '连上原视频后不用找复杂开关，'],
      [2.26, '节点会根据你的提示词自动判断走哪种模式。'],
      [5.98, '如果偶尔判错，'],
      [7.27, '下方状态条一键就能手动切回来。'],
    ],
    'wn3-face-guard': [
      [0, '如果参考素材带真人写实人脸，'],
      [2.75, '被上游风控拦截，'],
      [4.55, '可先用 Seedream 文生图'],
      [6.32, '生成非真人或风格化角色再进视频。'],
      [9.4, '另外，改衣服或换场景时，'],
      [11.78, '可以再连一张参考图配合 @ 点名替换，'],
      [15.02, '还原度更高。'],
    ],
    'wn3-add-video': [
      [0, '把鼠标移到左侧'],
      [1.51, '「原视频 · 咖啡师拉花镜头」右侧，'],
      [4.67, '点击「+」号，新建一个「视频」节点。'],
    ],
    'wn3-prompt-formula': [
      [0, '实战中模型选 Seedance 2.5 或 2.5 Flash，'],
      [4.16, '写词按这三段式最稳。'],
    ],
    'wn3-write-edit-prompt': [
      [0, '在下游视频节点里输入修改要求，'],
      [2.99, '或点下方「一键填入示例」。'],
    ],
    'wn3-run-drill': [
      [0, '点击「生成」，'],
      [1.37, '看看 Seedance 2.5 改完背景后的视频效果！'],
    ],
    'wn3-compare-result': [
      [0, '点击播放，对比左右两条视频。'],
      [2.73, '主体动作连贯，'],
      [4.13, '背景与环境光自然衔接，'],
      [6.49, '一条实拍或 AI 视频'],
      [8.52, '就能快速变出多套场景投放素材。'],
    ],
    'wn3-summary': [
      [0, '恭喜掌握 Seedance 2.5 直接改视频！'],
      [3.48, '下一课带你直接在画布上亲手拆件、'],
      [6.77, '炸开、免费改色一个真实 3D 模型！'],
    ],
  },
};

function pcm(file, filter) {
  const result = spawnSync(
    ffmpeg,
    [
      '-nostdin',
      '-v',
      'error',
      '-xerror',
      '-protocol_whitelist',
      'file,pipe',
      '-i',
      file,
      '-vn',
      ...(filter ? ['-af', filter] : []),
      '-ac',
      '1',
      '-ar',
      String(rate),
      '-f',
      's16le',
      '-',
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(String(result.stderr));
  const bytes = result.stdout;
  return new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
}

// Locate the actual narration around the expected +360 ms mux point. Matching
// the final AAC samples also checks any omitted passages and any new timing.
function alignment(track, clip, anchor) {
  let best = -1,
    delta = 0;
  for (let shift = -480; shift <= 480; shift++) {
    let xx = 0,
      yy = 0,
      xy = 0;
    for (let i = 0; i < clip.length; i += 39) {
      const x = clip[i],
        y = track[anchor + shift + i] || 0;
      xx += x * x;
      yy += y * y;
      xy += x * y;
    }
    const similarity = xy / Math.sqrt(xx * yy);
    if (similarity > best) {
      best = similarity;
      delta = shift;
    }
  }
  return {
    startMs: Math.round(((anchor + delta) * 1000) / rate),
    offsetMs: (delta * 1000) / rate,
    similarity: +best.toFixed(4),
  };
}
function stamp(ms) {
  return new Date(ms).toISOString().slice(11, 23);
}
function render(id) {
  const lesson = catalog.find(item => item.id === id);
  const file = trackDir + '/' + id;
  const track = pcm(file + '.mp4');
  const chapters = JSON.parse(readFileSync(file + '.json', 'utf8'));
  const seconds = track.length / rate;
  const rows = [],
    report = [];
  assert.equal(chapters.length, lesson.steps.length, id);
  assert.equal(chapters.length, Object.keys(lines[id]).length, id);
  for (const [i, chapter] of chapters.entries()) {
    const step = lesson.steps[i];
    const key = step.id;
    assert.equal(chapter.step, i + 1, key);
    assert.equal(step.audio, '/learn/audio/' + id + '/' + key + '.mp3');
    const phrases = lines[id][key];
    assert.equal(phrases?.[0][0], 0, key);
    const clip = pcm('public' + step.audio, edits[key]);
    const match = alignment(track, clip, Math.round((chapter.seconds + 0.36) * rate));
    assert.ok(
      match.similarity > 0.93 && Math.abs(match.offsetMs) < 40,
      '请重新核对本章配音及剪辑时间 ' + id + '/' + key,
    );
    const end = Math.round(
      Math.min((chapters[i + 1]?.seconds ?? seconds) * 1000, match.startMs + (clip.length * 1000) / rate),
    );
    const speechEnd = match.startMs + (clip.findLastIndex(x => Math.abs(x) > 350) * 1000) / rate;
    assert.ok(speechEnd <= end + 25, '请检查旁白是否跨到下一章 ' + key);
    for (const [j, [offset, text]] of phrases.entries()) {
      const from = match.startMs + Math.round(offset * 1000);
      const next = phrases[j + 1];
      const to = (next ? match.startMs + Math.round(next[0] * 1000) : end) - 10;
      assert.ok(!rows.length || from > rows.at(-1).to, key);
      assert.ok(to - from >= 980 && to - from < 5000, '请调整字幕时长 ' + key + ' ' + text);
      assert.ok(!/[<>\r\n]/.test(text) && text.trim().length > 0, '请检查字幕文本 ' + key);
      rows.push({ from, to, text });
    }
    report.push({ step: key, cues: phrases.length, ...match });
  }
  const vtt =
    'WEBVTT\n\n' + rows.map(r => stamp(r.from) + ' --> ' + stamp(r.to) + '\n' + r.text).join('\n\n') + '\n';
  return { id, vtt, stats: { id, cues: rows.length, seconds, chapters: report } };
}

const ids = process.argv.slice(2).filter(id => id !== '--write');
const tracks = (ids.length ? ids : Object.keys(lines)).map(id => {
  assert.ok(Object.hasOwn(lines, id), '没有该录屏的逐字稿 ' + id);
  return render(id);
});
mkdirSync(staging, { recursive: true });
for (const { id, vtt, stats } of tracks) {
  const name = id + '.zh-CN.vtt';
  writeFileSync(staging + '/' + name, vtt);
  writeFileSync(staging + '/' + id + '.json', JSON.stringify(stats, null, 2) + '\n');
  if (process.argv.includes('--write')) writeFileSync(trackDir + '/' + name, vtt);
  console.log(
    id,
    stats.chapters.length +
      ' 章，' +
      stats.cues +
      ' 条字幕，最低音频相关系数 ' +
      Math.min(...stats.chapters.map(c => c.similarity)),
  );
}
