import { useState, useEffect } from 'react';
import { Download, ArrowUpRight, Check } from 'lucide-react';
import { type Light, type Order, catPractice, compactShop } from './cat-poster';
import { compose, lights, titles, packPair, openCopy, takeProof } from './cat-delivery';
import { saveFile } from './depth-render';

type Pair = { order: Order; photos: Blob[]; urls: string[] };
export function CatPress({
  order,
  update,
  remember,
}: {
  order: Order;
  update: (o: Order) => void;
  remember: () => void;
}) {
  const [proof, show] = useState<Pair>(),
    [problem, warn] = useState(false),
    [attempt, retry] = useState(0),
    [busy, mark] = useState(false),
    [status, notify] = useState('');
  const [light, select] = useState<Light>(() =>
    new URLSearchParams(location.search).get('editor') === 'night' ? 'night' : 'day',
  );
  const [zoom, enlarge] = useState(false);
  const [back] = useState(() => !!new URLSearchParams(location.search).get('editor'));
  const valid = !!compactShop(order.shop) && compactShop(order.shop) === order.shop.trim();
  useEffect(() => {
    if (!valid) return;
    let stop = false;
    warn(false);
    const t = setTimeout(async () => {
      try {
        const a = await compose(order, 'day');
        if (stop) return;
        const b = await compose(order, 'night');
        if (!stop) show({ order, photos: [a, b], urls: [a, b].map((x) => URL.createObjectURL(x)) });
      } catch {
        if (!stop) warn(true);
      }
    }, 180);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [order, attempt, valid]);
  useEffect(() => () => proof?.urls.forEach((url) => URL.revokeObjectURL(url)), [proof]);
  const ready = proof?.order === order && valid;
  const index = light === 'day' ? 0 : 1;
  function patch(part: Partial<Order>) {
    notify('');
    update({ ...order, ...part });
  }
  function pull() {
    try {
      patch(takeProof(light));
      notify('已同步' + titles[index] + '的店名、照片锁定和期号显示。请核对两张图。');
    } catch {
      notify('没有取到这张的校对信息。请在副本中保留店名、照片和期号三层，先保存修改，再回来。');
    }
  }
  function edit() {
    try {
      remember();
      openCopy(order, light);
      location.assign(catPractice + '&time=' + light);
    } catch {
      notify('浏览器未能保存本机副本，请下载画布 ZIP。');
    }
  }
  async function download(kind: 'png' | 'psd' | 'zip') {
    if (!ready || busy) return;
    try {
      mark(true);
      notify(kind === 'zip' ? '正在整理两张图和原件…' : '正在导出…');
      const file =
        kind === 'zip'
          ? await packPair(order, proof.photos)
          : kind === 'psd'
            ? await compose(order, light, true)
            : proof.photos[index];
      const name = kind === 'zip' ? '猫咖橱窗双稿.zip' : titles[index] + '.' + kind;
      saveFile(file, name);
      notify(
        '已请求下载「' +
          name +
          '」。' +
          (kind === 'psd' ? 'PSD 照片只保留画面内的部分。打开后请再锁定，检查字体和裁切。' : ''),
      );
    } catch {
      notify('导出未完成。请检查样片是否能打开，再重试。');
    } finally {
      mark(false);
    }
  }
  return (
    <div className="tp-grid">
      <div className="tp-row tp-sides">
        <strong>把横图排进两扇竖窗</strong>
        <span className="tp-tag">1080 × 1350</span>
      </div>
      <div className="tp-row tp-sides">
        <label className="cat-shop">
          店名
          <input
            value={order.shop}
            maxLength={20}
            onChange={(e) => patch({ shop: e.target.value })}
            placeholder="最多 10 个字"
          />
        </label>
        <div className="tp-seg" role="group" aria-label="选择取景">
          {['完整照片', '放大局部'].map((label, i) => (
            <button key={i} aria-pressed={order.full === !i} onClick={() => patch({ full: !i })}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className={zoom ? 'cat-prints cat-zoom' : 'cat-prints'} aria-busy={!ready && valid && !problem}>
        {proof &&
          lights.map((l, i) => (
            <button
              type="button"
              key={l}
              aria-pressed={light === l}
              className={light === l ? 'chosen' : ''}
              aria-label={'选择' + titles[i]}
              onClick={() => {
                select(l);
                notify('');
              }}
            >
              <img src={proof.urls[i]} alt={titles[i] + '排版预览'} />
            </button>
          ))}
      </div>
      {!valid ? (
        <p role="alert">请填写 1 至 10 个字的店名。预览和导出会等你填好后再更新。</p>
      ) : problem ? (
        <p role="alert">
          没有载入海报。
          <button className="tp-btn" onClick={() => retry(attempt + 1)}>
            重试
          </button>
        </p>
      ) : !ready ? (
        <small role="status">正在用本机图片编辑器排版…</small>
      ) : null}
      <div className="tp-row tp-sides">
        <div className="tp-seg" role="group" aria-label="当前排版稿">
          {lights.map((l, i) => (
            <button
              key={l}
              aria-pressed={light === l}
              onClick={() => {
                select(l);
                notify('');
              }}
            >
              {titles[i]}
            </button>
          ))}
        </div>
        <button className="tp-text" onClick={() => enlarge(!zoom)}>
          {zoom ? '并排看' : '看单张'}
        </button>
      </div>
      <small>
        {order.full
          ? '两侧保留纸边，左下的金属窗闩还在。'
          : '猫离得近了，窗闩却出了画面。客户要看到它时，请选「完整照片」。'}{' '}
        图上的时间是示例文案。
      </small>
      <div className="tp-row cat-options">
        <button
          className="tp-btn"
          aria-pressed={!!order.lockPhoto}
          onClick={() => patch({ lockPhoto: !order.lockPhoto })}
        >
          {order.lockPhoto && <Check size={14} />}锁定照片
        </button>
        <button
          className="tp-btn"
          aria-pressed={!!order.hideIssue}
          onClick={() => patch({ hideIssue: !order.hideIssue })}
        >
          {order.hideIssue && <Check size={14} />}隐藏期号
        </button>
      </div>
      <div className="tp-row">
        <button className="tp-btn tp-main" disabled={!ready || busy} onClick={() => download('zip')}>
          <Download size={15} />
          双稿画布 ZIP
        </button>
        <button className="tp-btn" disabled={!ready || busy} onClick={() => download('png')}>
          当前 PNG
        </button>
        <button className="tp-btn" disabled={!ready || busy} onClick={() => download('psd')}>
          当前 PSD
        </button>
      </div>
      <small>
        双稿包包含两张排版
        PNG、两张木窗样片、底纸、可编辑画布和交接单。你的店名会写入画布，提示词不会打包。下方练习包另供从头接图。
      </small>
      <details className="cat-wide">
        <summary>想继续改图，该拿 PSD 还是画布？</summary>
        <small>
          画布 ZIP 保留整张底片、取景参数和照片锁定。本机导出的 PSD
          有六个文字层，照片只保留画面内的部分，形状已转成像素，打开后请重新锁定照片。
        </small>
      </details>
      <div className="tp-grid tp-pad">
        <strong>{back ? '回到课堂，取回校对' : '试一次客户改稿'}</strong>
        <p>
          店名改为「木窗猫咖」，锁住照片，隐藏右上角的期号。点「保存修改」后，回来把这三项同步到两张图。其他改动请在编辑器里单独下载。
        </p>
        <div className="tp-row">
          <button className="tp-btn" disabled={!ready || busy} onClick={edit}>
            编辑{titles[index]}副本 <ArrowUpRight size={14} />
          </button>
          <button className="tp-btn" disabled={busy} onClick={pull}>
            取回{light === 'day' ? '午后' : '落日'}校对
          </button>
        </div>
        <small>每次打开都会新建一份本机副本。取回只读所选时段最近保存的稿件。</small>
      </div>
      {status && <p role="status">{status}</p>}
    </div>
  );
}
