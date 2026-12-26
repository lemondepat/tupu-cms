import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  ArrowLeft,
  Check,
  Pencil,
  CheckCircle2,
  Folder,
  Grid2X2,
  ImagePlus,
  MousePointerClick,
  Plus,
  Search,
  Upload,
  X,
  Download,
} from 'lucide-react';
import { fitsQuery, noon, photo, type Work } from './welcome';

function FinderSearch({ value, query }: { value: string; query: (s: string) => void }) {
  return (
    <div className="wc-search">
      <Search size={16} />
      <input
        type="text"
        aria-label="搜索画布"
        placeholder="搜索画布…"
        maxLength={48}
        value={value}
        onChange={(e) => query(e.target.value)}
      />
      {value && (
        <button aria-label="清空搜索" onClick={() => query('')}>
          <X size={16} />
        </button>
      )}
    </div>
  );
}
function Finder({ title, folder = false, onOpen }: { title?: string; folder?: boolean; onOpen: () => void }) {
  const [q, search] = useState('');
  const [inside, enter] = useState(false);
  const [message, say] = useState('');
  const atRoot = folder && !inside;
  const file = folder ? '晚霞团购封面' : title;
  const folderName = '门店项目';
  const found = file && fitsQuery(atRoot ? folderName : file, q);
  const query = (value: string) => {
    search(value);
    say('');
  };
  return (
    <div className="wc-space">
      <div className="wc-bar">
        <small>设计空间</small>
        <FinderSearch value={q} query={query} />
      </div>
      <div className="wc-shelf">
        <div className="rv-row">
          <h2>
            {inside ? (
              <>
                <button
                  onClick={() => {
                    enter(false);
                    say('');
                  }}
                >
                  我的空间
                </button>{' '}
                / {folderName}
              </>
            ) : (
              '我的空间'
            )}
          </h2>
          <small>全部画布　·　最近修改</small>
        </div>
        {found ? (
          atRoot ? (
            <button
              className="wc-folder"
              onClick={() => {
                enter(true);
                say(q.trim() ? '进入文件夹后，上方的搜索词仍然有效。' : '');
              }}
            >
              <Folder size={26} />
              {folderName}
              <small>1 张</small>
            </button>
          ) : (
            <div className="wc-file">
              <button aria-label={'打开画布 ' + file} onClick={onOpen}>
                <img src={photo} alt="" />
              </button>
              <strong title={file}>{file}</strong>
              <small>刚刚修改</small>
            </div>
          )
        ) : q.trim() ? (
          <p className="wc-empty">没有匹配的画布，换个关键词试试。</p>
        ) : (
          <button className="wc-new" onClick={onOpen}>
            <Plus size={32} strokeWidth={1.5} />
            新建画布
          </button>
        )}
      </div>
      <div className="wc-message" role="status">
        {message ||
          (!found && q.trim()
            ? atRoot
              ? '这里只能找当前层级的名称。试着搜「门店」，找到文件夹再进去。'
              : file
                ? '只搜标题，试着输入「' + file.slice(0, 2) + '」，或清空关键词。'
                : '清空搜索就能看到「新建画布」。'
            : file
              ? folder
                ? '练习目标　找到「门店项目」里的「晚霞团购封面」。'
                : '练习目标　搜「' + file.slice(0, 4) + '」，再点封面缩略图。'
              : '电脑端演练 · 只在本课堂内新建')}
      </div>
    </div>
  );
}
export function FolderTask() {
  const [opened, open] = useState(false);
  return opened ? (
    <div className="wc-board">
      <div className="wc-bar">
        <button onClick={() => open(false)}>
          <ArrowLeft size={16} />
          返回
        </button>
        晚霞团购封面
      </div>
      <img className="wc-node" src={photo} alt="窗边的橘猫" />
      <div className="wc-message">已找到作品。回到列表时留意文件夹和搜索词。</div>
    </div>
  ) : (
    <Finder folder onOpen={() => open(true)} />
  );
}
function Title({ title, rename }: { title: string; rename: (s: string) => void }) {
  const [editing, edit] = useState(false);
  const cancel = useRef(false);
  return editing ? (
    <input
      className="wc-title"
      aria-label="画布名称"
      autoFocus
      defaultValue={title || '未命名画布'}
      maxLength={48}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter' || e.key === 'Escape') {
          cancel.current = e.key === 'Escape';
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        edit(false);
        if (!cancel.current) rename(e.currentTarget.value.trim());
        cancel.current = false;
      }}
    />
  ) : (
    <button className="wc-title" onClick={() => edit(true)}>
      {title || '未命名画布'}
    </button>
  );
}
export function WelcomeDesk({ work, set }: { work: Work; set: (w: Work) => void }) {
  const { stage, title } = work;
  const [message, say] = useState('');
  const [connection, change] = useState<'online' | 'offline' | 'verify'>('online');
  const blank = ['empty', 'named', 'menu', 'choose'].includes(stage);
  const menu = stage === 'menu' || stage === 'choose';
  const saved = stage === 'ready' || stage === 'done';
  const go = (next: Work['stage']) => {
    say('');
    set({ ...work, stage: next });
  };
  useEffect(() => {
    if (stage !== 'saving') return;
    const timer = setTimeout(() => go('ready'), 1750);
    return () => clearTimeout(timer);
  }, [stage]);
  if (stage === 'home' || stage === 'list')
    return <Finder title={title || undefined} onOpen={() => go(stage === 'home' ? 'empty' : 'done')} />;
  const add = () => {
    if (!title) {
      say('这次练习先点左上角「未命名画布」起个名字，放图并保存后就能按名字找了。');
      return;
    }
    go('menu');
  };
  const back = () => {
    if (blank) {
      say('课堂提醒　只起名字就离开，列表里可能没有这张空画布。请先放一张图。');
      return;
    }
    if (!saved) {
      say('课堂提醒　还在同步，留在这里等它完成。');
      return;
    }
    if (connection !== 'online') {
      say('课堂提醒　先等连接恢复，再核对名称和刚才放的图。');
      return;
    }
    go('list');
  };
  const hint =
    stage === 'empty'
      ? '点上方画布名，试着输入「木窗猫咖」，按回车或点空白确认。'
      : stage === 'named'
        ? '只改名的空画布也可能显示「已自动保存」。先放一张图。'
        : stage === 'menu'
          ? '在「添加资源」中选择「上传文件」。'
          : stage === 'choose'
            ? '选择橘猫照片。这一步用课堂图代替系统文件选择框。'
            : stage === 'saving'
              ? '课堂正在模拟同步。现在先别离开。'
              : stage === 'done'
                ? '找到了！标题、照片都在，第一张画布练习完成。'
                : '已放图。确认右上角状态，再点「返回」。';
  return (
    <div className="wc-board">
      <div className="wc-bar">
        <button aria-label="返回设计空间" onClick={back}>
          <ArrowLeft size={14} />
          返回
        </button>
        {blank && !menu ? (
          <Title
            title={title}
            rename={(next) => {
              if (!next || next === '未命名画布') {
                say('请输入好记的名字，原名已保留。');
                return;
              }
              say('');
              set({ stage: 'named', title: next });
            }}
          />
        ) : (
          <b className="wc-title">{title}</b>
        )}
        <small role="status">
          {stage === 'saving' ? '同步中…' : '已自动保存'}
          {connection === 'offline' ? ' · 重连中…' : ''}
        </small>
      </div>
      <div
        className="wc-stage"
        onDoubleClick={() => {
          if (blank && !menu) add();
        }}
      >
        {blank ? (
          menu ? (
            <div className="wc-pop">
              <div className="rv-row">
                <strong>{stage === 'menu' ? '添加资源' : '随课图片'}</strong>
                <button aria-label="关闭选择" onClick={() => go(stage === 'menu' ? 'named' : 'menu')}>
                  <X size={15} />
                </button>
              </div>
              {stage === 'menu' ? (
                <button onClick={() => go('choose')}>
                  <Upload size={17} />
                  上传文件
                </button>
              ) : (
                <button onClick={() => go('saving')}>
                  <img src={photo} alt="" />
                  木窗橘猫.jpg
                </button>
              )}
            </div>
          ) : (
            <button className="wc-hit" onClick={add}>
              <MousePointerClick size={23} />
              双击空白处添加节点<small>也可点这里打开</small>
            </button>
          )
        ) : (
          <img className="wc-node" src={photo} alt="画布上的橘猫照片" />
        )}
      </div>
      {saved && (
        <div className="wc-connection">
          {connection === 'online' ? (
            <button
              onClick={() => {
                change('offline');
                say('');
              }}
            >
              模拟断线
            </button>
          ) : connection === 'offline' ? (
            <button
              onClick={() => {
                change('verify');
                say('');
              }}
            >
              模拟恢复连接
            </button>
          ) : (
            <button
              onClick={() => {
                change('online');
                say('已核对，点左上角返回。');
              }}
            >
              已核对标题和图片
            </button>
          )}
        </div>
      )}
      <div className="wc-message" role="status">
        {message ||
          (connection === 'offline'
            ? '「已自动保存」可能和「重连中…」同时出现，先停手，等待连接恢复。'
            : connection === 'verify'
              ? '再看一眼标题和橘猫照片，核对最近的修改。'
              : hint)}
      </div>
    </div>
  );
}
async function downloadPair() {
  const zip = new JSZip();
  for (const [i, url] of [noon, photo].entries()) {
    const res = await fetch(url);
    if (!res.ok || !res.headers.get('Content-Type')?.startsWith('image/jpeg')) throw new Error();
    zip.file('图片' + (i + 1) + '.jpg', await res.blob());
  }
  const a = document.createElement('a');
  const href = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
  a.href = href;
  a.download = '木窗猫咖-双时段-选中节点.zip';
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
export function PairTask() {
  const [stage, step] = useState<'stack' | 'tidy' | 'selected' | 'packing' | 'failed' | 'ready'>('stack');
  const selected = !['stack', 'tidy'].includes(stage);
  const message = {
    stack: '拖入两张图，看起来只有一张？留意左上露出的边角，点「一键整理」。',
    tidy: '两张图都在。试试「恢复」看区别，或选中两张并下载。',
    selected: '看清选中了两张再下载。',
    packing: '打包中…',
    failed: '没有取到两张原图，请重新下载。',
    ready: '已发起下载。解压后检查「图片1.jpg」和「图片2.jpg」。',
  }[stage];
  return (
    <div
      className="wc-board"
      onKeyDown={(e) => {
        if (stage === 'tidy' && e.key.toLowerCase() === 'a' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          step('selected');
        }
      }}
    >
      <div className="wc-bar">
        <ImagePlus size={18} />
        木窗猫咖 · 双时段<small>2 张图片</small>
      </div>
      <div
        className={'wc-pair ' + (stage === 'stack' ? 'wc-stacked' : '') + (selected ? ' wc-selected' : '')}
      >
        <img src={noon} alt="午后" />
        <img src={photo} alt="傍晚" />
      </div>
      <div className="wc-connection">
        {stage === 'stack' ? (
          <button onClick={() => step('tidy')}>
            <Grid2X2 size={16} />
            一键整理
          </button>
        ) : stage === 'tidy' ? (
          <>
            <button onClick={() => step('stack')}>恢复</button>
            <button onClick={() => step('selected')}>
              <CheckCircle2 size={16} />
              全选两张
            </button>
          </>
        ) : (
          <>
            <button disabled={stage === 'packing'} onClick={() => step('tidy')}>
              取消选择
            </button>
            <button
              disabled={stage === 'packing'}
              onClick={async () => {
                step('packing');
                try {
                  await downloadPair();
                  step('ready');
                } catch {
                  step('failed');
                }
              }}
            >
              <Download size={16} />
              批量下载（2）
            </button>
          </>
        )}
      </div>
      <div className="wc-message" role="status">
        {message}
      </div>
    </div>
  );
}
const samples = [
  { src: '/learn/media/latte-before.jpg', alt: '牛奶正在倒进杯中', when: '昨天 17:20' },
  { src: '/learn/kits/toolbar-latte.png', alt: '完整的爱心拉花', when: '昨天 15:20' },
  { src: '', alt: '拉花脚本', when: '昨天 13:20' },
];
const same = '未命名画布';
export function TwinsTask() {
  const [q, search] = useState('未命名');
  const [name, rename] = useState(same);
  const [open, show] = useState<number>();
  const [seen, mark] = useState(false);
  const [editing, edit] = useState(false);
  const [message, say] = useState('');
  const [confirmed, finish] = useState(false);
  const named = name !== same;
  const title = (i: number) => (i === 1 ? name : same);
  const list = samples.map((item, i) => ({ ...item, i })).filter(({ i }) => fitsQuery(title(i), q));
  const go = (i: number) => {
    show(i);
    say('');
    edit(false);
    if (i === 1) {
      mark(true);
      if (named && q.trim() && list.length === 1) finish(true);
    }
  };
  const begin = (i: number) => {
    if (!seen || i !== 1) {
      say(i === 1 ? '先打开缩略图，确认这是要改名的画布。' : '先核对预览。这个版本不是完整的爱心。');
      return;
    }
    edit(true);
    say('');
  };
  const commit = (input: string) => {
    edit(false);
    const next = input.trim();
    if (!next.includes('爱心拉花')) {
      say('请保留「爱心拉花」四个字，方便检索。名称未变。');
      return;
    }
    rename(next);
    finish(false);
    say('改好了。换个词搜「爱心拉花」，再点预览确认。');
  };
  if (open !== undefined)
    return (
      <div className="wc-board">
        <div className="wc-bar">
          <button
            onClick={() => {
              show(undefined);
              search('');
            }}
          >
            <ArrowLeft size={16} />
            返回
          </button>
          {title(open)}
        </div>
        {samples[open].src ? (
          <img className="wc-node" src={samples[open].src} alt={samples[open].alt} />
        ) : (
          <p className="wc-script">拉花脚本 · 收尾时让奶泡聚成一颗心。</p>
        )}
        <div className="wc-message" role="status">
          {open !== 1
            ? '这张还没完成。点「返回」，继续看下一张。'
            : confirmed
              ? '找对了！新标题和完整的爱心都对上了。'
              : named
                ? '画面对了。再试试搜「爱心拉花」单独找到它。'
                : '完整的爱心！记住这张缩略图，返回列表改名。'}
        </div>
      </div>
    );
  return (
    <div className="wc-space">
      <div className="wc-bar">
        <small>我的空间</small>
        <FinderSearch
          value={q}
          query={(s) => {
            search(s);
            say('');
          }}
        />
      </div>
      <div className="wc-list">
        <div>
          <span>预览</span>
          <span>名称</span>
          <span>类型</span>
          <span>最近更新</span>
        </div>
        {list.map(({ src, alt, when, i }) => (
          <div key={i}>
            <button aria-label={'打开预览 ' + (i + 1) + ' · ' + alt} onClick={() => go(i)}>
              {src ? <img src={src} alt="" /> : <small>拉花脚本</small>}
            </button>
            {i === 1 && editing ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commit(e.currentTarget.querySelector('input')!.value);
                }}
              >
                <input
                  autoFocus
                  onFocus={(e) => e.target.select()}
                  aria-label="新的画布名称"
                  maxLength={48}
                  defaultValue={name}
                  onKeyDown={(e) => {
                    if (!e.nativeEvent.isComposing && e.key === 'Escape') edit(false);
                  }}
                />
                <button type="submit" aria-label="确认名称">
                  <Check size={16} />
                </button>
                <button type="button" aria-label="取消改名" onClick={() => edit(false)}>
                  <X size={16} />
                </button>
              </form>
            ) : (
              <div>
                <span onDoubleClick={() => begin(i)}>{title(i)}</span>
                <button aria-label={'重命名第 ' + (i + 1) + ' 张'} onClick={() => begin(i)}>
                  <Pencil size={15} />
                </button>
              </div>
            )}
            <span>{src ? '图片' : '文本'} × 1</span>
            <time title={when}>1 天前</time>
          </div>
        ))}
        {!list.length && <p>没有匹配的画布，换个关键词试试。</p>}
      </div>
      <div className="wc-message" role="status">
        {message ||
          (editing
            ? '名称带上「爱心拉花」，按回车或点勾确认。'
            : named
              ? '搜「爱心拉花」，打开唯一匹配的画布复核。'
              : seen
                ? '双击定稿标题或点旁边的铅笔改名。'
                : '点预览，找出杯中已有完整心形的那张图。')}
      </div>
    </div>
  );
}
