import { Timing, Reorder } from './CatReview';
import { useState } from 'react';
import {
  ArrowRight,
  Check,
  GripVertical,
  Plus,
  RotateCcw,
  MousePointer2,
  Unlink2,
  CornerDownRight,
  Copy,
} from 'lucide-react';
import {
  photos,
  zones,
  type Source,
  type Desk,
  reference,
  explain,
  replay,
  catBrief,
  shortPrompt,
  noonPrompt,
} from './cat-model';
export function CatExample({ start }: { start?: () => void }) {
  const [pos, slide] = useState(54),
    [zone, pick] = useState(0);
  const [, x, y, w, h, tip] = zones[zone];
  const crop = {
    width: (1200 / w) * 100 + '%',
    height: 'auto',
    left: (-x / w) * 100 + '%',
    top: (-y / h) * 100 + '%',
  };
  return (
    <section className="tp-box tp-grid cat-box" aria-label="猫咖两张橱窗图">
      <div className="tp-row tp-sides">
        <strong>同一扇窗，从午后到落日</strong>
        <span className="tp-tag">1200 × 896</span>
      </div>
      <div className="tp-photo cat-compare" style={{ aspectRatio: w + '/' + h }}>
        <img src={photos[2].src} style={crop} alt="猫咖木窗落日样片" />
        <img
          src={photos[1].src}
          style={{ ...crop, clipPath: 'inset(0 ' + (100 - (x + (pos * w) / 100) / 12) + '% 0 0)' }}
          alt="猫咖木窗午后样片"
        />
        {pos > 18 && <span className="tp-chip">午后</span>}
        {pos < 82 && <span className="tp-chip tp-end">落日</span>}
        <span className="tp-split" style={{ left: pos + '%' }}>
          <GripVertical />
        </span>
        <input
          type="range"
          min={0}
          max={100}
          aria-label="对比午后与落日"
          value={pos}
          onChange={(e) => slide(+e.target.value)}
        />
      </div>
      <div className="tp-seg" role="group" aria-label="对照橘猫细节">
        {zones.map(([t], i) => (
          <button
            key={t}
            aria-pressed={zone === i}
            onClick={() => {
              pick(i);
              slide(50);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <p>{tip}</p>
      {start && (
        <button className="tp-btn tp-main" onClick={start}>
          从第一张图开始 <ArrowRight size={14} />
        </button>
      )}
      <small>两张都是固定教学样片。想把它们排成一对竖版海报，可以直接去第 17 步。</small>
    </section>
  );
}
export type Plan = { a: string; b: string };
export type Work = { d: Desk; change: (p: Partial<Desk>) => void; move: (i: number) => void };
export function Compose({
  step,
  words,
  write,
  move,
}: {
  step: number;
  words: Plan;
  write: (p: Plan) => void;
  move: (i: number) => void;
}) {
  const second = step >= 8;
  const t = second ? words.b : words.a;
  const [placed, show] = useState(step !== 4);
  const sample = step === 7 || step === 10;
  const [preview, play] = useState<string>();
  const hints = [
    ['主体', /猫|小橘/],
    ['环境', /窗|庭院|树|庭|屋/],
    ['机位', /构图|镜头|机位|横向|俯看|平视|齐平/],
    ['光线', /光|影|午后|晴天|日落/],
  ] as const;
  return (
    <>
      <div className="tp-row tp-sides">
        <strong>
          {step === 4 ? '先放一个图片节点' : second ? '第二次，给猫一个木窗台' : '第一次，先写一句话'}
        </strong>
        <span className="tp-tag">图片输入 0 张</span>
      </div>
      <div className="cat-build">
        <div className="cat-paper">
          {!placed && step === 4 ? (
            <button className="tp-btn" onClick={() => show(true)}>
              <Plus size={14} />
              新建图片节点
            </button>
          ) : (
            <div className="cat-node">
              <small>橘猫时光　·　{second ? '第二稿' : '第一稿'}</small>
              <img src={photos[+second].src} alt={photos[+second].name} />
              <small>
                {photos[+second].name}　{photos[+second].size}
              </small>
            </div>
          )}
        </div>
        <div className="tp-grid">
          <p>
            {step === 6
              ? '普通画布上先看模型、画质、比例和张数。新接的图片节点可能回到自适应，记得重新检查。'
              : second
                ? '保持原节点，不接图片。补足木窗材质、猫的姿势、光线和机位。'
                : '客户希望猫趴在木窗边。先看看短句里还少了什么，找找白窗台和垂下的尾巴。'}
          </p>
          <textarea
            aria-label={second ? '第二稿文案' : '第一稿文案'}
            rows={4}
            disabled={!placed && step === 4}
            maxLength={350}
            value={t}
            onChange={(e) => {
              write({ ...words, [second ? 'b' : 'a']: e.target.value });
              play(undefined);
            }}
          />
          <div className="tp-row cat-hints">
            {hints.map(([name, re]) => (
              <span key={name} className="tp-tag">
                {re.test(t) && <Check size={13} />} {name}
              </span>
            ))}
          </div>
          <small>按关键词提醒，不评价画面或文案好坏。</small>
          <div className="tp-row">
            <button
              className="tp-btn"
              disabled={!t.trim() || (!placed && step === 4)}
              onClick={() => play(t.trim())}
            >
              核对这次输入
            </button>
            <button
              className="tp-text"
              onClick={() => {
                write({ ...words, [second ? 'b' : 'a']: second ? noonPrompt : shortPrompt });
                play(undefined);
              }}
            >
              还原这句
            </button>
          </div>
        </div>
      </div>
      {preview === t.trim() && (
        <div role="status" className="tp-pad tp-grid cat-wide">
          <strong>文生图 · 只发这句</strong>
          <p>{preview}</p>
          <small>
            没有参考图。
            {second
              ? '第一稿留在节点历史里，没有随第二稿传入。'
              : '即使写上“和刚才一样”，也不会自动带上照片。'}
          </small>
        </div>
      )}
      <small>
        {sample ? '主课里试着改成海边的白狗，结果仍是橘猫。' : '这里能练习写指令，图是预先放好的。'}{' '}
        这两次文生图都没有输入图片。
      </small>
      <button
        className="tp-btn tp-main"
        disabled={!t.trim() || (!placed && step === 4)}
        onClick={() => move(second ? 11 : 8)}
      >
        {second ? '对照两份试稿' : '补写第二稿'} <ArrowRight size={14} />
      </button>
    </>
  );
}
export function Choose({ d, change, move, words }: { words: Plan } & Work) {
  const [view, look] = useState<Source>(0),
    [alpha, mix] = useState(0);
  const [overlay, toggle] = useState(false);
  return (
    <>
      <div className="tp-row tp-sides">
        <strong>两张都在历史，哪张带去换光？</strong>
        <span className="tp-tag">当前主图 · {photos[d.main].name}</span>
      </div>
      <div className="tp-duo">
        {([0, 1] as const).map((i) => (
          <button
            key={i}
            className="cat-version"
            onClick={() => {
              look(i);
              toggle(false);
            }}
            aria-pressed={!overlay && view === i}
          >
            <img src={photos[i].src} alt="" />
            <span>
              {photos[i].name}
              {i === d.main && <Check size={15} />}
            </span>
          </button>
        ))}
      </div>
      <div className="tp-row tp-sides">
        <small>点照片只翻看。带勾的才是主图。</small>
        <button
          className="tp-text"
          onClick={() => {
            mix(50);
            toggle(!overlay);
          }}
        >
          {overlay ? '退出叠加' : '差异叠加'}
        </button>
      </div>
      {overlay ? (
        <>
          <div className="tp-photo">
            <img src={photos[0].src} alt="白窗试稿" />
            <img className="tp-top" src={photos[1].src} style={{ opacity: alpha / 100 }} alt="木窗午后" />
          </div>
          <label className="tp-slider">
            白窗
            <input
              type="range"
              aria-label="两次试稿叠加比例"
              min={0}
              max={100}
              value={alpha}
              onChange={(e) => mix(+e.target.value)}
            />
            木窗
          </label>
          <p>头、尾巴和窗框都移了位置。两次都从文字开始，很难保持姿势。</p>
        </>
      ) : (
        <div className="tp-grid tp-pad cat-wide">
          <strong>正在看 · {photos[view].name}</strong>
          <p>{(view ? words.b : words.a).trim() || '你清空了这条练习文案。'}</p>
          <small>
            这里展示你在起稿页写的文字。普通画布里「设为主图」会换图，生成框可能还留着另一稿的词、模型和比例。
          </small>
          <button className="tp-btn" disabled={view === d.main} onClick={() => change({ main: view })}>
            {view === d.main ? '已经是主图' : '将' + photos[view].name + '设为主图'}
          </button>
        </div>
      )}
      <Timing />
      <button
        className="tp-btn tp-main"
        onClick={() => {
          change({ wire: 'none', shown: false, replay: undefined });
          move(13);
        }}
      >
        带{photos[d.main].name}去接图 <ArrowRight size={15} />
      </button>
    </>
  );
}
export function Connect({ d, change, move }: Work) {
  const [selecting, pick] = useState(false);
  const [remind, tell] = useState('');
  const ref = reference(d),
    blocked = explain(d);
  const changeWire = (wire: Desk['wire']) => {
    change({ wire });
    pick(false);
    tell('');
  };
  const copy = d.copy !== undefined;
  const toggleMain = (
    <button
      className="cat-line"
      onClick={() => {
        change({ main: d.main ? 0 : 1 });
        tell('');
      }}
    >
      主图换成{d.main ? '白窗' : '木窗'}
    </button>
  );
  const label = d.wire === 'copy' ? '副本' : '橘猫时光';
  function press() {
    const r = replay(d);
    change(r);
    tell('已回放固定的落日样片。你的改写只保留在这次练习记录里。');
  }
  return (
    <>
      <div className="tp-row tp-sides">
        <strong>下一次用哪张照片？</strong>
        <button
          className="tp-text"
          onClick={() => {
            change({
              main: 1,
              copy: undefined,
              wire: 'none',
              text: catBrief,
              shown: false,
              replay: undefined,
            });
            pick(false);
            tell('');
          }}
        >
          <RotateCcw size={13} /> 重来
        </button>
      </div>
      {d.wire === 'copy' && (
        <div className="tp-row tp-sides tp-pad">
          <div className="cat-chip">
            <img src={photos[d.main].src} alt={'当前主图 · ' + photos[d.main].name} />
            <span>
              原节点<small>未连接</small>
            </span>
          </div>
          {toggleMain}
        </div>
      )}
      <div className="cat-paper cat-nodes">
        <div className="cat-node">
          {d.wire === 'copy' && d.copy !== undefined ? (
            <>
              <small>已连接 · 副本</small>
              <img src={photos[d.copy].src} alt={'副本 · ' + photos[d.copy].name} />
              <small>保留{photos[d.copy].name}</small>
            </>
          ) : (
            <>
              <small>原节点 · 橘猫时光</small>
              <img src={photos[d.main].src} alt={'当前主图 · ' + photos[d.main].name} />
              {toggleMain}
            </>
          )}
        </div>
        <div className={'cat-arrow' + (ref === undefined ? ' off' : '')}>
          <ArrowRight size={20} />
        </div>
        <div className="cat-node">
          <small>{d.shown ? '已回放 · 落日' : '下游 · 图片'}</small>
          {d.shown ? (
            <img src={photos[2].src} alt="已回放的木窗落日" />
          ) : (
            <div className="cat-hole">
              {ref === undefined ? (
                <button className="tp-btn" onClick={() => changeWire('original')}>
                  <Plus size={14} />
                  接出图片
                </button>
              ) : (
                <span>等待换光</span>
              )}
            </div>
          )}
          <small>{ref === undefined ? '还没接图' : d.wire === 'copy' ? '从副本连入' : '从原节点连入'}</small>
        </div>
      </div>
      <div className="tp-row tp-sides">
        <button
          className="tp-text"
          onClick={() => {
            change({ copy: d.main, wire: 'copy' });
            tell('已用副本代替原节点。试试更换原节点的主图，再检查下面的缩略图。');
            pick(false);
          }}
        >
          <Copy size={14} /> 复制{d.main ? '木窗' : '白窗'}并改接副本
        </button>
        {d.shown && <span className="tp-tag">上次用图 · 木窗午后</span>}
      </div>
      <div className="cat-entry tp-grid">
        <div className="tp-row tp-sides">
          {ref !== undefined ? (
            <div className="cat-chip">
              <img src={photos[ref].src} alt={'下次输入 · ' + photos[ref].name} />
              <span>
                {photos[ref].name}
                <small>{label}</small>
              </span>
            </div>
          ) : (
            <b>图片输入 0 张</b>
          )}
          <div className="tp-row">
            {ref !== undefined ? (
              <button className="tp-btn" onClick={() => changeWire('none')}>
                <Unlink2 size={14} />
                断开此输入
              </button>
            ) : (
              <button className="tp-btn" onClick={() => pick(!selecting)}>
                +参考
              </button>
            )}
            {ref !== undefined && (
              <button
                className="tp-btn"
                onClick={() => {
                  if (!d.text.includes('@image1')) change({ text: '@image1 ' + d.text.slice(0, 392) });
                  tell('文字里的编号指向当前连接顺序。试试断开输入，看看这一行还在不在。');
                }}
              >
                插入 @image1
              </button>
            )}
          </div>
        </div>
        {selecting && (
          <div className="tp-grid tp-pad">
            <b>
              <MousePointer2 size={13} /> 在画布上选择
            </b>
            <div className="tp-row">
              <button className="tp-btn" onClick={() => changeWire('original')}>
                连原节点 · {photos[d.main].name}
              </button>
              {copy && d.copy !== undefined && (
                <button className="tp-btn" onClick={() => changeWire('copy')}>
                  连副本 · {photos[d.copy].name}
                </button>
              )}
            </div>
          </div>
        )}
        <textarea
          aria-label="只改光线的指令"
          rows={3}
          maxLength={400}
          value={d.text}
          onChange={(e) => {
            change({ text: e.target.value });
            tell('');
          }}
        />
        <div className="tp-row tp-sides">
          <button
            className="tp-text"
            onClick={() => {
              change({ text: catBrief });
              tell('');
            }}
          >
            还原换光指令
          </button>
          <button className="tp-btn tp-main" onClick={press} disabled={!!blocked}>
            回放落日样片 <CornerDownRight size={15} />
          </button>
        </div>
        <div role="status" className="cat-wide">
          <p>{blocked || remind || '已连入木窗。无需另写 @，直接说明要怎么改。'}</p>
          {d.shown && ref !== 1 && (
            <small>
              已有落日图保持不变。
              {ref === 0 ? '现在看上游对比会看到白窗，下次也会用白窗。' : '下次只剩文字。'}
            </small>
          )}
        </div>
      </div>
      {d.shown && (
        <details className="cat-wide">
          <summary>查看这次练习留下的记录</summary>
          <p>回放用图 · 木窗午后。{d.replay ? '当时填写的指令见下方。' : '这里预放了一张落日样片。'}</p>
          {d.replay && <small>{d.replay}</small>}
          <small>真实生成前，请另存当时的输入图与指令。演练不会按改写的文字出新图。</small>
        </details>
      )}
      <small>
        「复制并改接」在课堂里合成一步。普通画布要先复制节点，断开原输入，再从「+参考」选中副本。这里拦下空输入与错图，主站可能照常提交。
      </small>
      <Reorder />
      {d.shown && (
        <button className="tp-btn" onClick={() => move(16)}>
          用木窗两张做橱窗图 <ArrowRight size={15} />
        </button>
      )}
    </>
  );
}
