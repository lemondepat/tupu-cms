import { useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  Box,
  Check,
  Clipboard,
  Download,
  FileArchive,
  Film,
  Image,
  PencilLine,
  RotateCcw,
  Save,
  Workflow,
} from 'lucide-react';
import { type Course, readLocal } from './data';
import { kitArchive, kitFor, type Kit, type KitAsset } from './canvas-kit';
import './canvas-kit.css';

const formatIcon = { image: Image, video: Film, audio: AudioLines, model3d: Box };
function Files({ assets, group }: { assets: KitAsset[]; group: string }) {
  return (
    <div className="kit-files" aria-label={group}>
      {assets.map(asset => {
        const Icon = formatIcon[asset.type];
        return (
          <a
            key={asset.url}
            href={asset.url}
            download
            aria-label={'下载' + asset.label}
            title={'下载' + asset.label}
          >
            {asset.type === 'audio' ? (
              <div className="kit-sound">
                <AudioLines size={25} />
              </div>
            ) : (
              <img loading="lazy" alt="" src={asset.poster || asset.url} />
            )}
            <span>
              <Icon size={15} />
              {asset.label}
              <Download size={15} />
            </span>
          </a>
        );
      })}
    </div>
  );
}

type Copy = { prompt: string; narration?: string };
function Workshop({ kit, storageKey }: { kit: Kit; storageKey: string }) {
  const original = { prompt: kit.prompt, narration: kit.narration };
  const [draft, setDraft] = useState<Copy>(() => {
    const stored = readLocal<Copy | null>(storageKey, null);
    return typeof stored?.prompt === 'string' && (!kit.narration || typeof stored.narration === 'string')
      ? { prompt: stored.prompt, ...(kit.narration ? { narration: stored.narration } : {}) }
      : original;
  });
  const [voice, switchVoice] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, markBusy] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const value = voice ? draft.narration || '' : draft.prompt;
  const instruction = kit.mode === 'manual' ? '操作笔记' : kit.mode === 'agent' ? 'Agent 指令' : '提示词';
  const label = voice ? '旁白文案' : instruction;
  const changed = draft.prompt !== kit.prompt || draft.narration !== kit.narration;
  const valid = Boolean(draft.prompt.trim() && (!kit.narration || draft.narration?.trim()));
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(label + '已复制');
    } catch {
      textarea.current?.select();
      setStatus('请手动复制选中的文字');
    }
  }
  function save() {
    try {
      localStorage.setItem('tupu.learn.' + storageKey, JSON.stringify(draft));
      setStatus('副本已保存到本机');
    } catch {
      setStatus('本机未允许保存，可下载练习包');
    }
  }
  async function download() {
    markBusy(true);
    setStatus('正在整理素材…');
    try {
      const file = await kitArchive({ ...kit, ...draft });
      const url = URL.createObjectURL(new Blob([new Uint8Array(file)], { type: 'application/zip' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = kit.title + '-灵感图谱.zip';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setStatus('已请求下载 ZIP，解压后查看 README.txt');
    } catch {
      setStatus('暂时无法打包，请重试或单独下载素材');
    } finally {
      markBusy(false);
    }
  }
  return (
    <section className="canvas-kit" id="example-canvas" aria-label="示例画布">
      <div className="kit-top">
        <div>
          <h2>
            <Workflow size={19} />
            示例画布
          </h2>
          <p>{kit.title}</p>
        </div>
        <button className="button main" onClick={download} disabled={busy || !valid}>
          <FileArchive size={17} />
          {busy ? '打包中…' : '下载练习包'}
        </button>
      </div>
      <div className="kit-board">
        {kit.sources.length > 0 && (
          <>
            <Files assets={kit.sources} group="原始素材" />
            <ArrowRight size={19} aria-hidden="true" />
          </>
        )}
        <div className="kit-editor">
          <div className="kit-editor-head">
            <PencilLine size={16} />
            {kit.narration ? (
              <div className="kit-choices">
                {[instruction, '旁白文案'].map((item, i) => (
                  <button
                    key={item}
                    aria-pressed={voice === Boolean(i)}
                    onClick={() => {
                      switchVoice(Boolean(i));
                      setStatus('');
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            ) : (
              <b>{instruction}</b>
            )}
            <button
              disabled={!changed}
              title="还原示例文字"
              onClick={() => {
                setDraft(original);
                setStatus('已还原示例，保存可更新本机副本');
              }}
            >
              <RotateCcw size={14} />
              还原
            </button>
          </div>
          <textarea
            aria-label={'编辑' + label}
            ref={textarea}
            value={value}
            maxLength={2000}
            placeholder={'写下你的' + label}
            onChange={e => {
              setDraft({ ...draft, [voice ? 'narration' : 'prompt']: e.target.value });
              setStatus('');
            }}
          />
          <div className="kit-editor-bottom">
            <button className="button subtle" disabled={!valid} onClick={save}>
              <Save size={15} />
              保存副本
            </button>
            <button className="button subtle" disabled={!value.trim()} onClick={copy}>
              {status === label + '已复制' ? <Check size={15} /> : <Clipboard size={15} />}复制{label}
            </button>
          </div>
        </div>
        {kit.examples.length > 0 && (
          <>
            <ArrowRight size={19} aria-hidden="true" />
            <Files assets={kit.examples} group="效果参考" />
          </>
        )}
      </div>
      <div role="status" className="kit-status">
        {status}
      </div>
      <p className="kit-tip">{kit.tip}</p>
      <details>
        <summary>如何使用练习包？</summary>
        <p>
          点素材直接下载，或解压练习包，把 assets
          中的素材拖到灵感图谱画布上。将这里编辑的文字复制到相应位置。示例效果仅供对照，修改后需要在主站实际操作。
        </p>
        <p>
          保存副本只在本机保留文字。下载会使用当前文字，无需先保存。主站管理员还可以在头像菜单中选择「导入画布
          ZIP」，载入带节点的练习包。
        </p>
      </details>
    </section>
  );
}

export function CanvasKit({ course }: { course: Course }) {
  if (!course.lesson) return null;
  const kit = kitFor(course.lesson, course.video);
  if (!kit) return null;
  const key = 'kit.' + course.lesson.id + '.' + kit.title;
  return <Workshop kit={kit} key={key} storageKey={key} />;
}
