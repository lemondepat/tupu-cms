import { useState, type DragEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Folder,
  FolderPlus,
  History,
  Images,
  Maximize,
  MoreHorizontal,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { folderName, photos, stepOf, type AssetWork, type Version } from './asset-course';

type Props = { work: AssetWork; set: (value: AssetWork) => void };
type Layer = 'menu' | 'history' | 'old' | 'chooser' | 'expanded' | 'fav' | 'archive';
const current = '木窗猫咖 · 定稿',
  next = '木窗猫咖 · 海报';
const dragType = 'application/x-tupu-lesson-photo';
export function AssetDesk({ work: w, set }: Props) {
  const [message, say] = useState('');
  const [layer, show] = useState<Layer>();
  const [name, type] = useState('');
  const [over, hover] = useState(false);
  const selected = photos[w.version];
  const past = w.version === 'day';
  const step = stepOf(w);
  const saved = w.stage === 'added';
  const photoName = '窗边橘猫-' + selected.name;
  const folder = w.folder || folderName;
  const where = step < 5 ? current : next;
  function switchTo(next?: Layer, text = '') {
    show(next);
    say(text);
  }
  function go(stage: AssetWork['stage'], text = '', more: Partial<AssetWork> = {}) {
    set({ ...w, ...more, stage });
    switchTo(undefined, text);
  }
  function choosePhoto(source: Version) {
    if (w.version !== source) {
      switchTo(
        undefined,
        past
          ? '任务要的是午后旧稿。再打开右键菜单，先选「历史版本」。'
          : '本次要落日定稿。关闭历史，在原图上点「加入数字资产」。',
      );
      return;
    }
    go('pick');
  }
  function add() {
    if (w.stage === 'pick') {
      say('默认选中「收藏」。这次要单独归档，请打开文件夹菜单新建文件夹。');
      return;
    }
    const title = name.trim();
    if (!title || title === '收藏') {
      say('起一个能认出项目的名字，比如「木窗定稿」。');
      return;
    }
    go('added', '已加入数字资产。确认保存后，点左上「返回」换画布。', { folder: title });
  }
  function place() {
    if (w.stage === 'folder' && layer !== 'fav' && layer !== 'archive') go('done');
  }
  function drop(e: DragEvent) {
    e.preventDefault();
    hover(false);
    if (e.dataTransfer.getData(dragType) === w.version) place();
  }
  const defaultHint = {
    source: past ? '保留当前落日主图。从「历史版本」里找到午后旧图。' : '右键点击照片，或者点照片打开菜单。',
    pick: '放到个人数字资产。请打开「文件夹」菜单，找到新建文件夹选项。',
    name: '写一个好记的文件夹名，点「加入」。',
    added: '已加入数字资产。确认保存后点「返回」。',
    space: '点海报的缩略图。定稿已放在个人数字资产里。',
    target: '在这张新画布里，去左侧找「数字资产」。',
    folders: '找你刚才建的「' + folder + '」，核对名称后再点。',
    folder: '把照片拖到右侧空白处。触屏或键盘可以先点「展开大面板」。',
    done: '检查通过。新节点「图片1」拿到了' + selected.name + '的照片，提示词为空。',
  }[w.stage];
  const feedback = (
    <div className="wc-message" role="status">
      {message || defaultHint}
    </div>
  );
  const close = (
    <button aria-label="关闭" onClick={() => switchTo()}>
      <X size={16} />
    </button>
  );
  if (w.stage === 'space')
    return (
      <div className="wc-space ac-hub">
        <div className="wc-bar">
          <small>设计空间</small>我的空间
        </div>
        <div className="wc-shelf">
          <h2>全部画布</h2>
          <div className="ac-pair">
            <button onClick={() => say('这张是刚才的定稿。打开另一张「木窗猫咖 · 海报」。')}>
              <img src={photos.evening.src} alt="" />
              {current}
            </button>
            <button onClick={() => go('target')}>
              <span>
                木窗猫咖
                <br />
                周末一起去看猫
              </span>
              {next}
            </button>
          </div>
        </div>
        {feedback}
      </div>
    );
  const menu = layer === 'menu' || layer === 'old';
  const history = layer === 'history';
  const fromSource = step <= 4;
  const choosing = step === 2 || step === 3;
  const drawer = w.stage === 'folders' || w.stage === 'folder';
  const goBack = () => {
    if (w.stage === 'added') go('space');
    else if (!fromSource) go('space');
    else say('先把照片放进数字资产，再离开。');
  };
  const toggleMenu = () => switchTo(layer === 'menu' ? undefined : 'menu', '在右键菜单选合适的入口。');
  return (
    <div
      className="wc-board ac-board"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          if (layer) switchTo();
          else if (choosing) go('source');
          else if (drawer) go('target');
        }
      }}
    >
      <div className="wc-bar">
        {!choosing && !menu && !history && (
          <button aria-label="返回设计空间" onClick={goBack}>
            <ArrowLeft size={15} />
            返回
          </button>
        )}
        <b>{where}</b>
        <small>已自动保存</small>
      </div>
      {fromSource ? (
        <div className="ac-source">
          {choosing ? (
            <div className="ac-pop ac-add" role="group" aria-label="加入数字资产">
              <div className="rv-row">
                <strong>加入数字资产</strong>
                <button aria-label="取消加入" onClick={() => go('source')}>
                  <X size={16} />
                </button>
              </div>
              <div className="ac-meta">
                <img src={selected.src} alt={photoName} />
                <span>
                  <small>放到</small>个人数字资产
                </span>
              </div>
              <small>文件夹</small>
              <button
                aria-label="目标文件夹"
                className="ac-select"
                aria-expanded={layer === 'chooser'}
                onClick={() => switchTo(layer === 'chooser' ? undefined : 'chooser')}
              >
                {step === 2 ? '收藏' : '+ 新建文件夹…'}
                <ChevronDown size={15} />
              </button>
              {layer === 'chooser' ? (
                <div className="ac-choice">
                  <button onClick={() => go('pick', '「收藏」是快捷存放的位置。本次给定稿单建一个文件夹。')}>
                    <Star size={14} />
                    收藏
                  </button>
                  <button onClick={() => go('name')}>
                    <Plus size={15} />+ 新建文件夹…
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    add();
                  }}
                >
                  {step === 3 && (
                    <input
                      maxLength={24}
                      aria-label="新文件夹名"
                      autoComplete="off"
                      placeholder="新文件夹名"
                      value={name}
                      onChange={(e) => {
                        type(e.target.value);
                        say('');
                      }}
                    />
                  )}
                  <div className="ac-buttons">
                    <button type="button" onClick={() => go('source')}>
                      取消
                    </button>
                    <button type="submit" className="ac-white">
                      加入
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : history ? (
            <div className="ac-pop ac-history">
              <div className="rv-row">
                <strong>节点历史 · 共 2 张</strong>
                {close}
              </div>
              <div className="ac-pair">
                {(['day', 'evening'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() =>
                      v === 'day'
                        ? switchTo('old', '从这张旧图加入数字资产，原主图不会切换。')
                        : switchTo('menu', '这是当前的主图。')
                    }
                    onContextMenu={(e) => {
                      e.preventDefault();
                      switchTo(v === 'day' ? 'old' : 'menu');
                    }}
                  >
                    <img src={photos[v].src} alt="" />
                    {photos[v].name}
                    {v === 'evening' ? ' · 主图' : ''}
                  </button>
                ))}
              </div>
              <small>右键点旧缩略图。课堂也可以直接点选。</small>
            </div>
          ) : (
            <>
              <div className="ac-image">
                <div className="rv-row">
                  <span>
                    窗边橘猫-{layer === 'old' ? '午后' : '落日'}
                    {w.pin && layer !== 'old' ? ' · 节点已收藏' : ''}
                  </span>
                  {!saved && (
                    <button aria-label="打开图片菜单" onClick={toggleMenu}>
                      <MoreHorizontal size={20} />
                    </button>
                  )}
                </div>
                {saved ? (
                  <img src={photos.evening.src} alt="当前主图仍为落日" />
                ) : (
                  <button
                    aria-label="右键菜单，落日主图"
                    onClick={toggleMenu}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      toggleMenu();
                    }}
                  >
                    <img src={layer === 'old' ? photos.day.src : photos.evening.src} alt="木窗橘猫" />
                  </button>
                )}
                {!saved && !menu && (
                  <button
                    className="ac-star"
                    aria-label="收藏到数字资产"
                    aria-pressed={w.star}
                    onClick={() => {
                      if (!w.star) set({ ...w, star: true });
                      say('星标把当前图存进「收藏」。要分开归档，请从右键菜单点「加入数字资产」。');
                    }}
                  >
                    <Star size={16} fill={w.star ? 'currentColor' : 'none'} />
                  </button>
                )}
              </div>
              {menu && (
                <div className="ac-pop ac-menu" role="group" aria-label="图片操作">
                  <div className="rv-row">
                    <small>{layer === 'old' ? '午后旧稿' : '落日主图'}</small>
                    {close}
                  </div>
                  {layer === 'menu' && (
                    <button
                      onClick={() =>
                        go(
                          'source',
                          w.pin
                            ? '已取消本次练习的节点标记。'
                            : '这是给「节点导航」做标记，图片还没入库。再打开菜单。',
                          { pin: !w.pin },
                        )
                      }
                    >
                      <Star size={16} />
                      {w.pin ? '取消收藏' : '收藏节点'}
                    </button>
                  )}
                  <button onClick={() => choosePhoto(layer === 'old' ? 'day' : 'evening')}>
                    <FolderPlus size={16} />
                    加入数字资产
                  </button>
                  {layer === 'menu' && (
                    <button onClick={() => switchTo('history', '试着右键点击午后缩略图。')}>
                      <History size={16} />
                      历史版本
                    </button>
                  )}
                </div>
              )}
              {saved && (
                <div className="ac-success">
                  <Check size={15} />
                  已加入数字资产 · {folder}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="ac-dest">
          {w.stage !== 'done' && (
            <div className="ac-side">
              <button
                onClick={() =>
                  switchTo('archive', '这里是当前海报的历史素材。要跨画布取用，点「数字资产」。')
                }
              >
                <History size={16} />
                历史素材
              </button>
              <button aria-pressed={drawer && layer !== 'archive'} onClick={() => go('folders')}>
                <Images size={16} />
                数字资产
              </button>
            </div>
          )}
          {layer === 'archive' ? (
            <div className="ac-pop ac-drawer">
              <div className="rv-row">
                <strong>历史素材</strong>
                {close}
              </div>
              <small>全部　文本　回收站</small>
              <div className="ac-brief">
                木窗猫咖
                <br />
                周末一起去看猫
              </div>
            </div>
          ) : (
            drawer && (
              <div className="ac-pop ac-drawer">
                <div className="rv-row">
                  <strong>数字资产</strong>
                  <button aria-label="关闭数字资产" onClick={() => go('target')}>
                    <X size={15} />
                  </button>
                </div>
                <small>个人数字资产</small>
                {w.stage === 'folders' ? (
                  <>
                    <button className="ac-folder" onClick={() => go('folder')}>
                      <Folder size={17} />
                      {folder}
                    </button>
                    <button
                      className="ac-folder"
                      onClick={() =>
                        switchTo(
                          'fav',
                          w.star
                            ? '这里有用星标快捷存下的落日图。请回上面打开本次归档的文件夹。'
                            : '这个文件夹还是空的。请按本次保存时的名字找。',
                        )
                      }
                    >
                      <Folder size={17} />
                      收藏
                    </button>
                    {layer === 'fav' &&
                      (w.star ? (
                        <img width="88" src={photos.evening.src} alt="快捷收藏的落日图" />
                      ) : (
                        <small>这个文件夹是空的。</small>
                      ))}
                  </>
                ) : (
                  <>
                    <button className="ac-crumb" onClick={() => go('folders')}>
                      <ArrowLeft size={13} />
                      文件夹 / {folder}
                    </button>
                    <button
                      draggable
                      aria-label={'拖动' + photoName}
                      className="ac-thumb"
                      onDragStart={(e) => {
                        e.dataTransfer.setData(dragType, w.version);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onDragEnd={() => hover(false)}
                      onClick={() => say('单击缩略图不会放入画布。请拖动，或点「展开大面板」。')}
                    >
                      <img draggable={false} src={selected.src} alt={photoName} />
                    </button>
                    <button className="ac-expand" onClick={() => switchTo('expanded', '在缩略图上点加号。')}>
                      <Maximize size={14} />
                      展开大面板
                    </button>
                  </>
                )}
              </div>
            )
          )}
          <div
            className="ac-drop"
            data-over={over}
            onDragEnter={(e) => {
              e.preventDefault();
              hover(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }}
            onDragLeave={() => hover(false)}
            onDrop={drop}
          >
            <div className="ac-brief">
              <small>海报文案</small>木窗猫咖
              <br />
              周末一起去看猫
            </div>
            {w.stage === 'done' ? (
              <div className="ac-image">
                <span>图片1</span>
                <img src={selected.src} alt={'取回的' + selected.name + '橘猫'} />
                <small>提示词为空 · 没有上游连线</small>
              </div>
            ) : (
              <span className="ac-slot">把照片拖到这里</span>
            )}
          </div>
          {layer === 'expanded' && (
            <div className="ac-pop ac-overview" role="group" aria-label="数字资产总览">
              <div className="rv-row">
                <strong>数字资产总览</strong>
                {close}
              </div>
              <small>个人数字资产 / {folder}</small>
              <img src={selected.src} alt={photoName} />
              <button className="ac-white" onClick={place}>
                <Plus size={16} />
                加入画布
              </button>
            </div>
          )}
        </div>
      )}
      {feedback}
    </div>
  );
}
