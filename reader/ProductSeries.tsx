import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Download,
  Expand,
  Images,
  LoaderCircle,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import JSZip from 'jszip';
import { type Course, type Article, readLocal, writeLocal } from './data';
import {
  type Layout,
  type Frame,
  formats,
  sets,
  original,
  custom,
  safelyRead,
  compose,
  crop,
  makeList,
} from './series';
import './series.css';

const storage = 'project.dusk.v1';
const photoSource = '/learn/media/dusk.png';
const fieldNames = [
  ['brand', '品牌', 20],
  ['headline', '主题', 18],
  ['detail', '副标题', 28],
] as const;
function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.download = name;
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function picture(photo: ImageBitmap, n: number, layout: Layout) {
  const canvas = document.createElement('canvas');
  compose(canvas, photo, n, layout);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(data => (data ? resolve(data) : reject(Error('导出失败'))), 'image/png'),
  );
}
function Board({ photo, n, settings }: { photo: ImageBitmap; n: number; settings: Layout }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) compose(ref.current, photo, n, settings);
  }, [photo, n, settings]);
  return <canvas ref={ref} role="img" aria-label={formats[n].label + '预览'} />;
}
type State = { photo: ImageBitmap; own: boolean; layout: Layout };
export function ProductSeries({ courses, article }: { courses: Course[]; article?: Article }) {
  const [job, set] = useState<State>();
  const [active, choose] = useState(0);
  const [busy, work] = useState(false);
  const [error, fail] = useState('');
  const [loading, loadingImage] = useState(true);
  const [status, say] = useState('');
  const [inspect, view] = useState(false);
  const [approved, verify] = useState<number[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const generation = useRef(0);
  const file = useRef<HTMLInputElement>(null);
  const series = job?.layout || original;
  const item = formats[active];
  const frame = series.frames[active];
  const area = job && crop(active, job.photo.width, job.photo.height, frame);
  const complete = approved.length === formats.length;
  const valid = !!series.brand.trim() && !!series.headline.trim();
  const lesson = courses.find(c => c.id === 'basics-multi-ref');
  async function load(local?: File) {
    const operation = ++generation.current;
    fail('');
    say('');
    loadingImage(true);
    try {
      if (
        local &&
        (!['image/png', 'image/jpeg', 'image/webp'].includes(local.type) || local.size > 15 * 1024 * 1024)
      )
        throw Error('请使用 15 MB 以内的 PNG、JPG 或 WebP 图片。');
      const photo = await createImageBitmap(local || (await (await fetch(photoSource)).blob()));
      if (operation !== generation.current) {
        photo.close();
        return;
      }
      if (photo.width * photo.height > 40000000) {
        photo.close();
        throw Error('请把图片缩小到 4000 万像素以内后再试。');
      }
      set({
        photo,
        own: !!local,
        layout: local ? custom : safelyRead(readLocal<Layout | null>(storage, null)),
      });
      choose(0);
      verify([]);
    } catch (e) {
      if (operation === generation.current)
        fail(e instanceof Error && e.name === 'Error' ? e.message : '无法读取图片，请换一张图片重试。');
    } finally {
      if (operation === generation.current) loadingImage(false);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, []);
  useEffect(() => () => job?.photo.close(), [job?.photo]);
  useEffect(() => {
    if (job && !job.own) writeLocal(storage, job.layout);
  }, [job]);
  useEffect(() => {
    if (inspect) dialog.current?.showModal();
  }, [inspect]);
  function change(values: Partial<Layout>, affected: number[]) {
    if (job) set({ ...job, layout: { ...job.layout, ...values } });
    verify(items => items.filter(n => !affected.includes(n)));
    say('');
  }
  function adjust(changes: Partial<Frame>) {
    change({ frames: series.frames.map((f, n) => (n === active ? { ...f, ...changes } : f)) }, [active]);
  }
  function select(event: ChangeEvent<HTMLInputElement>) {
    const local = event.target.files?.[0];
    if (local) void load(local);
    event.target.value = '';
  }
  async function exportImage(all: boolean) {
    if (!job || busy || loading) return;
    work(true);
    fail('');
    say('');
    try {
      if (!all) saveBlob(await picture(job.photo, active, series), 'tupu-' + item.key + '.png');
      else {
        const zip = new JSZip();
        for (const [i, f] of formats.entries()) zip.file(f.key + '.png', await picture(job.photo, i, series));
        zip.file('制作清单.txt', makeList(series, job.own ? '本机选图' : '学院 DUSK 样图'));
        saveBlob(await zip.generateAsync({ type: 'blob' }), 'tupu-product-series.zip');
      }
      say(all ? '已打包 3 张 PNG 和制作清单。' : '已导出 ' + item.label + '。');
    } catch {
      fail('导出时出现问题，请关闭多余页面或减小原图尺寸后重试。');
    } finally {
      work(false);
    }
  }
  return (
    <article className="series">
      <a href="/academy" className="back">
        <ArrowLeft size={16} />
        教程学院
      </a>
      <div className="series-title">
        <div>
          <h1>{article?.title || '一张商品图，做一组电商物料'}</h1>
          <p>{article?.summary || '为一次新品上架准备主图、海报和横幅。每张单独取景，三张共用一套文案。'}</p>
        </div>
        <span>本地排版 · 0 金币</span>
      </div>
      <div className="series-grid">
        <div className="series-design">
          <div className="series-tabs" aria-label="选择版式">
            {formats.map((f, i) => (
              <button
                key={f.key}
                aria-pressed={active === i}
                onClick={() => {
                  choose(i);
                  say('');
                }}
              >
                {approved.includes(i) && <Check size={14} aria-label="已检查" />}
                {f.label}
                <small>{f.ratio}</small>
              </button>
            ))}
          </div>
          <div className="series-stage">
            {job ? <Board photo={job.photo} settings={series} n={active} /> : <p>准备样图…</p>}
            {job && (
              <button className="square" aria-label="放大检查" onClick={() => view(true)}>
                <Expand size={18} />
              </button>
            )}
          </div>
          <div className="series-hint">
            <div>
              <h2>
                {item.label}{' '}
                <small>
                  {item.width} × {item.height} px
                </small>
              </h2>
              <p>{item.note}</p>
            </div>
            <button
              disabled={!job || busy || loading}
              className="button subtle"
              onClick={() => exportImage(false)}
            >
              <Download size={16} />
              下载此图
            </button>
          </div>
          {area && area.scale > 1.8 && (
            <p className="series-warning">
              <CircleAlert size={15} />
              当前取景放大了原图，交付前请检查细小文字与边缘清晰度。
            </p>
          )}
        </div>
        <section className="series-desk" aria-label="编辑套图">
          <div className="series-tools">
            <h2>商品素材</h2>
            <input
              ref={file}
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp"
              onChange={select}
              aria-label="本机商品图"
            />
            <button disabled={loading || busy} onClick={() => file.current?.click()}>
              <Upload size={15} />
              换一张图
            </button>
            {job?.own && (
              <button disabled={loading || busy} onClick={() => load()}>
                用样图
              </button>
            )}
          </div>
          <p>
            {job?.own
              ? '本机图片与本次改动只在此页保留，离开前请先下载。'
              : 'DUSK 样图可直接试排。换图只在浏览器中处理，不上传。'}
          </p>
          <div className="series-fields">
            {fieldNames.map(([key, title, len]) => (
              <label key={key}>
                {title}
                <input
                  autoComplete="off"
                  value={series[key]}
                  maxLength={len}
                  onChange={e => change({ [key]: e.target.value }, [1, 2])}
                  placeholder={key === 'detail' ? '可选填' : title + '文案'}
                />
              </label>
            ))}
            <div>
              <span>配色</span>
              <div className="series-swatches">
                {sets.map(({ paper, label }, i) => (
                  <button
                    key={label}
                    aria-label={label}
                    title={label}
                    aria-pressed={i === series.tone}
                    onClick={() => change({ tone: i }, [1, 2])}
                    style={{ backgroundColor: paper, color: sets[i].ink }}
                  >
                    {i === series.tone && <Check size={15} />}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {active === 0 && (
            <p>
              主图保留原包装。查看
              <a
                href="#story"
                onClick={e => {
                  e.preventDefault();
                  choose(1);
                }}
              >
                上新海报
              </a>
              可预览文案和配色。
            </p>
          )}
          <div className="series-tools">
            <h2>单张取景</h2>
            <button onClick={() => adjust((job?.own ? custom : original).frames[active])}>
              <RotateCcw size={14} />
              复位
            </button>
          </div>
          <div className="series-ranges">
            {(
              [
                ['zoom', '放大'],
                ['x', '水平'],
                ['y', '垂直'],
              ] as const
            ).map(([key, title]) => {
              const disabled =
                !!area &&
                !!job &&
                ((key === 'x' && job.photo.width - area.width < 1) ||
                  (key === 'y' && job.photo.height - area.height < 1));
              return (
                <label key={key} title={disabled ? '当前方向已完整显示，放大后可移动' : undefined}>
                  {title}
                  <input
                    type="range"
                    aria-label={title}
                    min={key === 'zoom' ? 100 : 0}
                    max={key === 'zoom' ? 180 : 100}
                    disabled={disabled}
                    value={frame[key]}
                    onChange={e => adjust({ [key]: e.target.valueAsNumber })}
                  />
                  <span>{disabled ? '居中' : frame[key] + '%'}</span>
                </label>
              );
            })}
          </div>
          <div className="series-check">
            <button
              className="button subtle"
              disabled={!job || busy || loading || (!valid && active !== 0)}
              aria-pressed={approved.includes(active)}
              onClick={() => {
                const next = approved.includes(active)
                  ? approved.filter(n => n !== active)
                  : [...approved, active];
                verify(next);
                say('');
                if (next.length > approved.length && next.length < 3)
                  choose(formats.findIndex((_, n) => !next.includes(n)));
              }}
            >
              <Check size={16} />
              {approved.includes(active) ? '取消确认' : '确认此图'} · {approved.length}/3
            </button>
            <button
              className="button main"
              disabled={!job || !valid || busy || loading}
              onClick={() => exportImage(true)}
            >
              {busy ? <LoaderCircle size={16} /> : <Download size={16} />}打包下载
            </button>
          </div>
          <p role="status">
            {error ||
              status ||
              (!valid
                ? '先填品牌和主题，避免海报留空。'
                : complete
                  ? '三份已确认，压缩包只含成图和制作清单。'
                  : '逐张确认构图。修改版式后，受影响的图片需重新核对。')}
          </p>
        </section>
      </div>
      {inspect && job && (
        <dialog ref={dialog} className="series-full" aria-label="放大看成图" onClose={() => view(false)}>
          <button className="square" onClick={() => dialog.current?.close()} aria-label="关闭大图">
            <X size={21} />
          </button>
          <Board photo={job.photo} n={active} settings={series} />
        </dialog>
      )}
      {article?.bodyHtml && <div className="prose" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />}
      <section className="series-links">
        <h2>还没有商品照片？</h2>
        <a href="/cases/dusk-coffee">
          <Images size={17} />看 DUSK 原图怎么做
          <ArrowRight size={15} />
        </a>
        {lesson && (
          <a href={lesson.href + '?practice=1'}>
            把商品放进新场景
            <ArrowRight size={15} />
          </a>
        )}
      </section>
    </article>
  );
}
