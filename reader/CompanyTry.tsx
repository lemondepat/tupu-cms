import { useState, type ReactNode } from 'react';
import { ArrowRight, BadgeCheck, Building2, CircleAlert, FileImage, RotateCcw } from 'lucide-react';
import './company-try.css';

type TrialProps = {
  title: string;
  task: string;
  action: string;
  error: string;
  success: string;
  controls: ReactNode;
  preview: ReactNode;
};

function Trial({ title, task, action, error, success, controls, preview }: TrialProps) {
  const [checked, check] = useState(false);
  return (
    <div className="ct-task" onChange={() => check(false)}>
      <h2>{title}</h2>
      <p className="ct-brief">{task}</p>
      <div className="ct-board">
        <div className="ct-controls">{controls}</div>
        <div className="ct-preview">{preview}</div>
      </div>
      <div className="ct-controls-foot">
        <button type="button" className="button main" onClick={() => check(true)}>
          {action}<ArrowRight size={16} />
        </button>
        <div role="status" aria-live="polite">
          {checked && <div className="ct-message" data-ok={!error}>
            {error ? <CircleAlert size={18} /> : <BadgeCheck size={18} />}
            <span>{error || success}</span>
          </div>}
        </div>
      </div>
    </div>
  );
}

function Pick({ label, value, options, onPick }: {
  label: string;
  value: string;
  options: string[];
  onPick: (value: string) => void;
}) {
  return (
    <label className="ct-field">
      <span>{label}</span>
      <select value={value} onChange={e => onPick(e.currentTarget.value)}>
        {options.map(v => <option key={v}>{v}</option>)}
      </select>
    </label>
  );
}

function Slider({ label, value, maximum, step, onSlide }: {
  label: string;
  value: number;
  maximum: number;
  step: number;
  onSlide: (value: number) => void;
}) {
  return (
    <label className="ct-field">
      <span>{label}<strong>{value}</strong></span>
      <input type="range" aria-label={label} min={step} max={maximum} step={step} value={value}
        onChange={e => onSlide(e.currentTarget.valueAsNumber)} />
    </label>
  );
}

function Invite() {
  const [role, setRole] = useState('普通员工');
  const [team, setTeam] = useState('不指定团队');
  const [days, setDays] = useState(7);
  const error = role !== '临时设计师' ? '小满受邀参与短期项目，请先核对邀请身份。'
    : team !== '橱窗陈列' ? '还没选对团队。只加入公司，小满可能看不到橱窗里的项目。'
    : days !== 2 ? '按邀请窗口设为 2 天。有效期只控制邀请，不会自动移除成员。' : '';
  return <Trial title="为外援做一张邀请卡"
    task="松果设计有 1 个空席。小满以临时设计师身份参加「橱窗陈列」，今天起两天内可接受邀请。请按约定准备好邀请卡。"
    action="核对邀请卡" error={error}
    success="邀请条件正确。小满接受后还要核对团队名单，项目结束时再按交接安排收回权限。"
    controls={<>
      <Pick label="邀请身份" value={role} options={['普通员工', '临时设计师']} onPick={setRole} />
      <Pick label="加入团队" value={team} options={['不指定团队', '包装设计', '橱窗陈列']} onPick={setTeam} />
      <Slider label="有效期（天）" maximum={14} step={1} value={days} onSlide={setDays} />
    </>}
    preview={<div className="ct-ticket">
      <span><Building2 size={16} /> 松果设计</span>
      <h3>小满，欢迎加入</h3>
      <p>{role} · {team === '不指定团队' ? '仅加入公司' : team}</p>
      <div><b>{days} 天内有效</b><span>样卡 · 无邀请码</span></div>
    </div>}
  />;
}

function Budget() {
  const [person, setPerson] = useState(500);
  const [group, setGroup] = useState(1000);
  const [assigned, assign] = useState(false);
  const people = [{ name: '小林', used: 450 }, { name: '小齐', used: 300 }];
  const left = Math.max(0, group - 750);
  const error = !assigned ? '两位同事都要归入这个计费组，之后的新消费才会一起计算。'
    : person !== 700 ? '每人本月最多 700 金币，选中两人后填写相同的个人上限。'
    : group !== 1200 ? '两人合计的上限是 1,200 金币。请调节第二个滑块。' : '';
  return <Trial title="试排一笔共享预算"
    task="新月份开始前，给小林和小齐各设 700 金币上限，两人合计最多 1,200。试算归组后两人分别消费 450 和 300，还能用多少。"
    action="检查预算" error={error}
    success="每人分别还可用 250 和 400 金币，两人共用的余量只有 450。任何一人先花，另一人能用的组额度也会变。"
    controls={<>
      <Slider label="每人月度上限（金币）" value={person} maximum={1000} step={50} onSlide={setPerson} />
      <Slider label="组月度上限（金币）" value={group} maximum={2000} step={50} onSlide={setGroup} />
      <label className="ct-option">
        <input type="checkbox" checked={assigned} onChange={e => assign(e.target.checked)} />
        两人均归入「橱窗陈列」计费组
      </label>
    </>}
    preview={<>
      <h3>预计本月已用</h3>
      {people.map(p => <div key={p.name} className="ct-meter">
        <div><span>{p.name}</span><strong>{p.used} / {person}</strong></div>
        <progress aria-label={p.name + '个人用量'} value={p.used} max={person} />
      </div>)}
      <div className="ct-meter">
        <div><span>组内合计</span><strong>{assigned ? 750 : 0} / {group}</strong></div>
        <progress aria-label="组内用量" value={assigned ? 750 : 0} max={group} />
      </div>
      <p>{assigned ? '组内剩余 ' + left + ' 金币' : '尚未归组，两笔消费各计个人用量。'}</p>
    </>}
  />;
}

const projects = [
  ['主视觉 · 日景', '小齐'],
  ['提案 · 备选', '小齐'],
  ['主视觉 · 夜景', '小齐'],
  ['主视觉 · 灯箱', '小满'],
];

function Transfer() {
  const [chosen, select] = useState<number[]>([]);
  const [receiver, receive] = useState('选择接手员工');
  const error = !chosen.length ? '还没有选中画布。要局部迁移，先勾选目标稿。'
    : chosen.includes(3) ? '灯箱的作者是小满。不同作者需要分批交接。'
    : chosen.includes(1) || chosen.length !== 2 ? '交接单只写了日景、夜景两张，备选提案留在小齐名下。'
    : receiver === '小齐' ? '接手员工不能是迁出人本人。'
    : receiver !== '小林' ? '请对照交接单选择已加入团队的小林。' : '';
  return <Trial title="先核对清单，再交出两张稿"
    task="小齐要把橱窗团队的日景和夜景稿交给小林。小林已在这个团队，备选提案和其他同事的稿件保持原样。"
    action="模拟迁移所选" error={error}
    success="模拟迁移完成。两张主视觉转给小林，仍在橱窗团队。备选提案和小满的灯箱没有变化。"
    controls={<>
      <div className="ct-list">
        {projects.map(([name, author], i) => <label className="ct-option" key={name}>
          <input type="checkbox" checked={chosen.includes(i)} onChange={e => {
            const on = e.target.checked;
            select(previous => on ? [...previous, i] : previous.filter(id => id !== i));
          }} />
          <span>{name}</span><small>{author}</small>
        </label>)}
      </div>
      <Pick label="接手员工" value={receiver} options={['选择接手员工', '小齐', '小林']} onPick={receive} />
    </>}
    preview={<>
      <h3>交接预览 · {chosen.length} 张</h3>
      {chosen.length === 0 && <p>勾选目标画布后，在这里核对原作者和接手员工。</p>}
      {chosen.map(id => <div key={id} className="ct-document">
        <FileImage size={18} />
        <div><b>{projects[id][0]}</b><p>{projects[id][1]} → {receiver}</p></div>
      </div>)}
    </>}
  />;
}

const ledger = [
  { at:'09:40', name:'小林', kind:'消费', coins:-40 },
  { at:'10:05', name:'小叶', kind:'消费', coins:-90 },
  { at:'10:12', name:'小林', kind:'消费', coins:-80 },
  { at:'10:14', name:'小林', kind:'退款', coins:80 },
  { at:'11:28', name:'小林', kind:'消费', coins:-60 },
];
function Ledger() {
  const [person, setPerson] = useState('全部用户');
  const [kind, setKind] = useState('消费');
  const [amount, setAmount] = useState('');
  const rows = ledger.filter(r => (person === '全部用户' || person === r.name) && (kind === '全部' || kind === r.kind));
  const net = -rows.reduce((total, r) => total + r.coins, 0);
  const error = person !== '小林' ? '先按用户筛出小林，排除同一时段的其他人。'
    : kind !== '全部' ? '只看消费会漏掉退回的金币。请将类型切回「全部」。'
    : !amount.trim() || Number(amount) !== net ? '看每笔变动的正负号。先合计三笔消费，再减去已经退回的一笔。' : '';
  return <Trial title="查一查这笔退款算进去了吗"
    task="项目经理只要小林上午的净消耗。先筛出这位同事在该时段的完整记录，再把退款也算进去，按正数填写消耗。"
    action="核对净消耗" error={error}
    success="核对一致。三次发起共 180 金币，退回 80，实际消耗 100 金币。"
    controls={<>
      <Pick label="按用户筛选" value={person} options={['全部用户','小林','小叶']} onPick={setPerson} />
      <Pick label="按类型筛选" value={kind} options={['全部','充值','消费']} onPick={setKind} />
      <label className="ct-field">
        <span>实际消耗（金币）</span>
        <input type="number" min={0} step={1} inputMode="numeric" value={amount} placeholder="请输入核算结果"
          onChange={e => setAmount(e.target.value)} />
      </label>
    </>}
    preview={<>
      <h3>上午流水 · {rows.length} 笔</h3>
      {rows.map(row => <div className="ct-entry" key={row.at}>
        <span>{row.at}</span><span>{row.name}</span><span>{row.kind}</span>
        <b>{row.coins > 0 && '+'}{row.coins}</b>
      </div>)}
      {!rows.length && <p>这段时间没有符合条件的流水，试试更换类型。</p>}
    </>}
  />;
}

const tasks = new Map([
  ['company-welcome-lab', Invite],
  ['company-budget-lab', Budget],
  ['company-transfer-lab', Transfer],
  ['company-ledger-lab', Ledger],
]);

export function CompanyTry({ slug }: { slug: string }) {
  const [round, restart] = useState(0);
  const Task = tasks.get(slug);
  if (!Task) return null;
  return (
    <section className="company-try" aria-label="公司控制台模拟实操">
      <div className="ct-heading">
        <span>本地模拟 · 虚构数据</span>
        <button type="button" onClick={() => restart(value => value + 1)}>
          <RotateCcw size={14} />重做
        </button>
      </div>
      <Task key={slug + round} />
    </section>
  );
}

