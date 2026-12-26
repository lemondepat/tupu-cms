import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Clipboard, Images } from 'lucide-react';
import type { Article, Course } from './data';
import './library.css';

type Note = {
  slug: string;
  topic: string;
  title: string;
  summary: string;
  lessonId: string;
  cover: string;
  before: string;
  beforeCaption: string;
  caption: string;
  video?: string;
  sections: { title: string; text: string; cue?: number }[];
  prompt: string;
  assignment: string;
  bodyHtml?: string;
  reviewDate?: string;
};

const notes: Note[] = [
  {
    slug: 'notes-five-second-coffee',
    topic: '视频剪辑',
    title: '五秒的咖啡广告，旁白该在哪一秒停？',
    summary: '同一只咖啡杯，晨光和雨夜各有一种节奏。把镜头停在三个位置，给旁白留出呼吸。',
    lessonId: 'basics-video-edit-audio',
    before: '/learn/media/lesson02-frame-start.jpg',
    beforeCaption: '晨光原片的开场参考图。先记下杯柄朝向和杯子在桌面上的位置。',
    cover: '/learn/media/lesson05-video-edit-poster.jpg',
    video: '/learn/kits/coffee-ad.mp4',
    caption: '有声样片。先听人声在哪一刻响起，再点下方时间点，观察画面如何收尾。',
    sections: [
      {
        title: '让观众先看见咖啡',
        cue: 0,
        text: '静音看一遍。你第一眼看到的是黑色杯子，还是窗外的亮点？想让人先看到杯子，可以在改视频指令里降低背景亮度，把暖光留在杯沿。开头半秒留白，让观众先看清环境。',
      },
      {
        title: '只留一个感受',
        cue: 2,
        text: '试着念一遍「推开门，雨声就远了」。画面已经交代了咖啡和窗户，声音只需要讲进店后的感觉。把「推开门」放在前半句，停一拍再念后半句。念得太赶就删字。',
      },
      {
        title: '把收尾留给画面',
        cue: 4.5,
        text: '雨夜画面约 5.04 秒，完整旁白文件约 5.26 秒，合成后尾帧会多停约 0.21 秒。在配音台去掉「雨夜推门而入」，等半秒再开口，最后就能留出接近一秒给杯口的热气。',
      },
    ],
    prompt:
      '保持咖啡杯的轮廓、位置和原有运镜。把窗外改成雨夜，远处灯光轻微虚化，室内暖光映在杯沿，玻璃上的雨滴只做背景。',
    assignment:
      '为同一段短片写两句旁白，一句招呼赶路的人，一句给想独处的人。各录一遍，听听哪一句能给结尾多留半秒。',
  },
  {
    slug: 'notes-speaker-scene',
    topic: '电商摄影',
    title: '音箱换了背景，怎么判断它真的放在桌上？',
    summary: '合成商品图时，底座下的一道暗边，往往比再添几个形容词更管用。',
    lessonId: 'basics-multi-ref',
    before: '/learn/media/lesson03-ref-subject.jpg',
    beforeCaption: '产品原图。记住顶部金属旋钮、机身的开孔和底部深色窄边。',
    cover: '/learn/media/lesson03-result.jpg',
    caption: '客厅样图。左侧窗户照亮音箱，右侧桌面留下投影。',
    sections: [
      {
        title: '先确定哪些细节不能改',
        text: '看产品原图，给自己定三条验收条件。银色旋钮紧贴顶部，出音孔沿机身绕出短弧，底座只露出一道深色窄边。换场景后逐一核对，看看它还是不是同一款产品。',
      },
      {
        title: '让两张参考图各管一件事',
        text: '把音箱图先接入新图片节点，再连客厅图。检查输入框上方的编号，明确让第一张图决定商品形状，第二张图决定空间与窗光。若换了连线顺序，提示词里的引用也要一起核对。',
      },
      {
        title: '沿着桌面找接触点',
        text: '放大看底座和桌面的交界。最深的一道影子应贴住底座，然后往背光侧逐渐变淡。再缩小看整张图，音箱的受光面应当和沙发、茶几一致。如果只有影子不自然，下一轮先只修改光线描述。',
      },
    ],
    prompt:
      '保留 @image1 中音箱的绿色外壳、弧形出音孔和银色旋钮。让它放在 @image2 的茶几中央，左侧窗光照亮机身，底座紧贴桌面，短而柔和的阴影向右延伸。',
    assignment:
      '把产品照和客厅照都放进画布。先做一张居中的主图，再把音箱移到右侧三分之一处，给左侧留一行广告语的位置。两次只改摆放位置。',
  },
  {
    slug: 'notes-poster-proof',
    topic: '海报设计',
    title: '这张香水海报，标题挡住了什么？',
    summary: '对照排版前后的两张图，找回被标题区遮住的木质瓶盖，再做一次交付前校对。',
    lessonId: 'design-poster-layout',
    before: '/learn/media/lesson02-style-v2.jpg',
    beforeCaption: '原始照片。圆柱形瓶盖有清楚的木纹，瓶身下方还有一圈水波。',
    cover: '/learn/media/lesson11-poster.jpg',
    caption: '第一版排版示例。浅色标题区盖住了大部分木质瓶盖，底部规格落在反光里。',
    sections: [
      {
        title: '先在原片上画出产品边界',
        text: '切换到原始素材，沿木盖顶端、玻璃瓶身和瓶底画一个想象中的框。标题可以进入空白处，尽量别压到这个框。回到示例，浅色标题区几乎贴着瓶肩，瓶盖的木纹已经很难看清。',
      },
      {
        title: '把四行文字分出主次',
        text: '先保留「晨光柑橘」和英文副标，把说明文字移到下方试排。空间还是不够，就缩小产品或扩展上方背景。调完再放回卖点，给标题和木盖之间留出一小段空隙。',
      },
      {
        title: '缩小看层次，放大查细节',
        text: '缩到手机预览大小，确认第一眼能读到品名并认出香水瓶。再放大到原尺寸，逐字检查副标、香调和容量。示例里底部的规格紧挨水面高光，可以移到更平整的区域，保留独立文字层方便下一款复用。',
      },
    ],
    prompt:
      '保留香水瓶的完整木盖、金色瓶身和底部水波。向上扩展浅暖色背景，主标题「晨光柑橘」和副标「CITRUS DAWN」排在瓶盖上方。让产品轮廓完全露出，容量文字避开水面高光。',
    assignment:
      '做一版只留中文标题的封面，再做一版带完整信息的详情图。两张并排放，确认木盖、瓶身和光线没有改变。',
  },
];

export const journal = notes.map(note => ({ ...note, href: '/blog/' + note.slug }));
const initialJournal = journal.slice();

// Local sample paths and Strapi media uploads (including encoded Chinese filenames).
export function studyMedia(value: unknown) {
  if (typeof value !== 'string') return '';
  if (/^\/learn\/(?:[\w-]+\/)*[\w-][\w.-]*$/.test(value)) return value;
  if (!value.startsWith('/uploads/')) return '';
  try {
    const file = decodeURIComponent(value.slice('/uploads/'.length));
    if (!file || file.startsWith('.') || /[\\/?#%\x00-\x1f]/.test(file)) return '';
    return '/uploads/' + encodeURIComponent(file);
  } catch {
    return '';
  }
}

// The reader renders Markdown headings as h2. Rebuild the controls from those
// headings so removing or retiming a paragraph also updates the film.
function noteSections(html: string): Note['sections'] {
  const plain = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
  const cues = new Set<number>();
  return html.split(/<h2\b[^>]*>/i).slice(1).map(part => {
    const [heading, content = ''] = part.split(/<\/h2>/i);
    const title = plain(heading);
    const match = /^(\d+(?:\.\d+)?)\s*秒\s*·\s*(.+)$/.exec(title);
    const seconds = match ? Number(match[1]) : NaN;
    if (match && Number.isFinite(seconds) && !cues.has(seconds)) {
      cues.add(seconds);
      return { title: match[2], cue: seconds, text: plain(content) };
    }
    return { title, text: plain(content) };
  });
}

export function hydrateJournal(articles: Article[], review: boolean) {
  const active = new Map((review ? [] : initialJournal).map(note => [note.slug, note]));
  const order = new Map(initialJournal.map((note, index) => [note.slug, index]));
  for (const a of articles) {
    const r = a.readerData;
    if (r?.kind !== 'journal' || a.section !== 'blog' || !(a.publishedAt || review)) continue;
    if (![a.slug, r.lessonId].every(id => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))) continue;
    const before = studyMedia(r.before), cover = studyMedia(a.cover) || studyMedia(r.cover);
    if (!before || !cover || !a.title?.trim() || !a.bodyHtml) continue;
    const text = (value: unknown) => typeof value === 'string' ? value : '';
    active.set(a.slug, {
      slug: a.slug, href: '/blog/' + a.slug, topic: a.scenario || a.category || '设计实践',
      title: a.title, summary: a.summary || '', lessonId: r.lessonId,
      before, cover, beforeCaption: text(r.beforeCaption), caption: text(r.caption),
      video: studyMedia(a.video) || studyMedia(r.video) || undefined,
      sections: noteSections(a.bodyHtml), bodyHtml: a.bodyHtml,
      prompt: a.prompt || '', assignment: text(r.assignment), reviewDate: !a.publishedAt ? a.reviewDate : undefined,
    });
  }
  const rank = (note: Note) => order.get(note.slug) ?? Number.MAX_SAFE_INTEGER;
  journal.splice(0, journal.length, ...Array.from(active.values()).sort((a, b) => rank(a) - rank(b)));
}

function Study({ note }: { note: Note }) {
  const [original, select] = useState(false);
  const [cue, setCue] = useState<number>();
  const media = useRef<HTMLVideoElement>(null);
  const [unavailable, fail] = useState(false);
  function pauseAt(time: number) {
    const video = media.current;
    if (!video) return;
    video.pause();
    video.currentTime = time;
    setCue(time);
  }
  return (
    <figure>
      <div className="note-media">
        {note.video && !unavailable && (
          <video
            ref={media}
            hidden={original}
            controls
            playsInline
            preload="metadata"
            src={note.video}
            poster={note.cover}
            aria-label={note.title + '样片'}
            onPlay={() => setCue(undefined)}
            onError={() => fail(true)}
          />
        )}
        {(original || !note.video || unavailable) && (
          <img src={original ? note.before : note.cover} alt={original ? note.beforeCaption : note.caption} />
        )}
      </div>
      <div className="note-inspect">
        <div aria-label="切换素材" role="group">
          {['原始素材', '效果示例'].map((label, index) => (
            <button
              key={label}
              aria-pressed={original === (index === 0)}
              onClick={() => {
                media.current?.pause();
                setCue(undefined);
                select(index === 0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {note.video && !original && !unavailable && note.sections.some(section => section.cue !== undefined) && (
          <div role="group" aria-label="暂停在指定时间">
            {note.sections.map(
              item =>
                item.cue !== undefined && (
                  <button key={item.cue} aria-pressed={cue === item.cue} onClick={() => pauseAt(item.cue!)}>
                    {item.cue} 秒
                  </button>
                ),
            )}
          </div>
        )}
      </div>
      <figcaption aria-live="polite">
        {original
          ? note.beforeCaption
          : unavailable
            ? '视频暂不可用，当前显示样片封面。'
            : cue !== undefined
              ? note.sections.find(item => item.cue === cue)?.text
              : note.caption}
      </figcaption>
    </figure>
  );
}

function Example({ prompt }: { prompt: string }) {
  const [label, set] = useState('复制练习提示词');
  const text = useRef<HTMLParagraphElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      set('已复制');
    } catch {
      if (text.current) window.getSelection()?.selectAllChildren(text.current);
      set('请手动复制');
    }
  }
  return (
    <aside className="note-prompt">
      <p ref={text}>{prompt}</p>
      <button className="library-action" onClick={copy}>
        <Clipboard size={15} />
        {label}
      </button>
    </aside>
  );
}

export function Journal({ slug, courses }: { slug: string; courses: Course[] }) {
  const note = journal.find(item => item.slug === slug);
  if (!note)
    return (
      <div className="notice">
        暂时找不到这篇手记。
        <a className="button main" href="/blog">
          返回博客
        </a>
      </div>
    );
  const related = courses.find(course => course.id === note.lessonId);
  return (
    <article className="library note-article">
      <a href="/blog" className="library-action">
        <ArrowLeft size={16} />
        官方博客
      </a>
      <header className="library-heading">
        <div className="library-byline">
          <span>学院手记</span>
          {note.reviewDate && <span>草稿预览</span>}
          {note.topic}
        </div>
        <h1>{note.title}</h1>
        <p>{note.summary}</p>
      </header>
      <Study note={note} />
      <div className="note-body">
        {note.bodyHtml ? <section dangerouslySetInnerHTML={{ __html: note.bodyHtml }} /> : note.sections.map(step => (
          <section key={step.title}>
            <h2>
              {step.cue !== undefined && <small>{step.cue} 秒</small>}
              {step.title}
            </h2>
            <p>{step.text}</p>
          </section>
        ))}
        {note.prompt && <Example prompt={note.prompt} />}
        {(note.assignment || related) && <section>
          <h2>换你试试</h2>
          <p>{note.assignment}</p>
          {related && (
            <div className="note-actions">
              <a className="button main" href={related.href + '?practice=1'}>
                <BookOpen size={16} />
                开始跟练
              </a>
              <a className="button subtle" href={'/cases/sample-' + note.lessonId}>
                <Images size={16} />
                查看案例
              </a>
            </div>
          )}
        </section>}
        <p className="note-credit">
          本地学院手记，取材自灵感图谱公开课程
          {related && <a href={related.href}>《{related.title}》</a>}。
        </p>
        <nav className="note-next" aria-label="更多学院手记">
          {journal
            .filter(item => item.slug !== slug)
            .map(item => (
              <a key={item.slug} href={item.href}>
                {item.title}
                <ArrowRight size={16} />
              </a>
            ))}
        </nav>
      </div>
    </article>
  );
}
