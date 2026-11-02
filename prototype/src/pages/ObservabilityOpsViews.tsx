import {
  ArrowRight, BellRing, BookOpenCheck, Check, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, ClipboardCheck, Copy, Info,
  Lightbulb, ListChecks, PlayCircle, Rocket, RotateCcw, Stethoscope, TrendingUp, TriangleAlert, Wrench, XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dev, Drawer, Switch, Tag, useToast } from '../components/ui';
import {
  ALERT_TEMPLATES, DAILY_CHECKLIST, ISSUE_TYPES, KNOWLEDGE_GAPS, QUALITY_METRICS, RELEASES, SEVERITY_META, STATUS_META, TRACE_DIAGNOSES,
  type Issue, type IssueProgress, type IssueStatus, type IssueType, type Release,
} from '../data/issues';

type TrackedIssue = Issue & { doneSteps: number[]; verified: boolean };

export type OpsView = 'inbox' | 'quality' | 'releases' | 'knowledge' | 'alerts';

function TypeTag({ type }: { type: IssueType }) {
  const meta = ISSUE_TYPES[type];
  return <span className="tag" style={{ color: meta.color, borderColor: `${meta.color}33`, background: `${meta.color}0f` }}>{meta.name}</span>;
}

function Spark({ values, tone = 'var(--primary)' }: { values: number[]; tone?: string }) {
  const max = Math.max(1, ...values);
  return <span className="ops-spark">{values.map((value, index) => <i key={index} style={{ height: `${Math.max(8, (value / max) * 100)}%`, background: tone }} />)}</span>;
}

/* ============================== 今日待办 ============================== */

export function InboxView({ issues, setView, onOpen }: { issues: TrackedIssue[]; setView: (view: OpsView) => void; onOpen: (issue: Issue) => void }) {
  const [done, setDone] = useState<string[]>(['d4']);
  const [guide, setGuide] = useState(true);
  const [filter, setFilter] = useState<'open' | IssueStatus>('open');
  const open = issues.filter((item) => item.status !== 'resolved');
  const list = issues
    .filter((item) => (filter === 'open' ? item.status !== 'resolved' : item.status === filter))
    .sort((a, b) => ['high', 'medium', 'low'].indexOf(a.severity) - ['high', 'medium', 'low'].indexOf(b.severity) || b.runs - a.runs);

  return (
    <div className="col" style={{ gap: 16 }}>
      {guide ? (
        <div className="ops-guide">
          <BookOpenCheck size={18} />
          <div className="grow">
            <strong>这一页怎么用</strong>
            <ol><li>每天上班先做右侧的「每日巡检」，4 件事做完打勾。</li><li>下面的问题清单已按影响排好序，从上往下处理。</li><li>点开问题会看到系统的诊断结论和处理步骤，照着点按钮即可；改完点「验证修复」，通过了问题才会关闭。</li></ol>
          </div>
          <button className="btn ghost sm" onClick={() => setGuide(false)}>知道了</button>
        </div>
      ) : null}

      <div className="ops-inbox">
        <div className="col" style={{ gap: 16, minWidth: 0 }}>
        <div className="grid c4" style={{ gap: 12 }}>
          {[
            { label: '待处理问题', value: open.filter((item) => item.status === 'todo').length, meta: `高影响 ${open.filter((item) => item.severity === 'high').length} 个`, tone: 'bad' },
            { label: '处理中 / 待验证', value: open.filter((item) => item.status === 'doing' || item.status === 'verifying').length, meta: '修改后记得点验证', tone: 'warn' },
            { label: '本周已解决', value: 9 + issues.filter((item) => item.status === 'resolved').length, meta: '均通过评测验证', tone: 'ok' },
            { label: '受影响运行（24h）', value: open.reduce((sum, item) => sum + item.runs, 0), meta: '占全部运行 0.8%', tone: 'warn' },
          ].map((item) => <div key={item.label} className="card stat"><div className="label">{item.label}</div><div className="value">{item.value}</div><div className={`observability-meta ${item.tone}`}>{item.meta}</div></div>)}
        </div>
      <section className="card pad">
        <div className="row section-row">
          <div><strong>问题清单</strong><div className="faint">同一原因的异常已合并成一个问题，按影响排序 <Dev s="todo" note="异常聚合与自动诊断" /></div></div>
          <span className="grow" />
          <div className="seg">{([['open', '未解决'], ['todo', '待处理'], ['doing', '处理中'], ['verifying', '待验证'], ['resolved', '已解决']] as const).map(([key, label]) => <button key={key} className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>{label}</button>)}</div>
        </div>
        {list.map((issue) => (
          <button key={issue.id} className={`ops-issue-row sev-${issue.severity}`} onClick={() => onOpen(issue)}>
            <span className="ops-sev"><Tag tone={SEVERITY_META[issue.severity].tone}>{SEVERITY_META[issue.severity].name}</Tag></span>
            <span className="grow" style={{ minWidth: 0 }}>
              <span className="row" style={{ gap: 6 }}><strong className="ellipsis">{issue.title}</strong><TypeTag type={issue.type} /></span>
              <small>{issue.app} · 影响 {issue.runs} 次运行{issue.users ? ` / ${issue.users} 位用户` : ''} · 从 {issue.since} 开始</small>
            </span>
            <Spark values={issue.trend} tone={ISSUE_TYPES[issue.type].color} />
            <Tag tone={STATUS_META[issue.status].tone}>{STATUS_META[issue.status].name}</Tag>
            <span className="ops-next">{issue.status === 'verifying' ? '去验证' : issue.status === 'resolved' ? '查看' : '开始处理'}<ArrowRight size={13} /></span>
          </button>
        ))}
        {!list.length ? <div className="empty"><CheckCircle2 size={26} color="#12b76a" /><strong>没有该状态的问题</strong></div> : null}
      </section>

        </div>
        <aside className="col" style={{ gap: 16 }}>
        <section className="card pad ops-checklist">
          <div className="row"><ListChecks size={16} color="var(--primary)" /><strong className="grow">每日巡检</strong><span className="faint">{done.length} / {DAILY_CHECKLIST.length}</span></div>
          {DAILY_CHECKLIST.map((item) => {
            const checked = done.includes(item.id);
            return <div key={item.id} className={`ops-check ${checked ? 'done' : ''}`}>
              <button className="ops-checkbox" aria-label={checked ? '取消完成' : '标记完成'} onClick={() => setDone(checked ? done.filter((id) => id !== item.id) : [...done, item.id])}>{checked ? <Check size={12} /> : null}</button>
              <button className="grow ops-check-text" onClick={() => setView(item.view as OpsView)}><strong>{item.title}</strong><small>{item.desc}</small></button>
              <ChevronRight size={14} className="faint" />
            </div>;
          })}
        </section>
          <section className="card pad">
            <div style={{ marginBottom: 8 }}><strong>问题类型速查</strong><div className="faint">系统按这 8 类自动归类，点开看怎么判断、怎么处理</div></div>
            {(Object.keys(ISSUE_TYPES) as IssueType[]).map((key) => (
              <details key={key} className="ops-type-item">
                <summary><TypeTag type={key} /><span className="faint">{ISSUE_TYPES[key].fix}</span></summary>
                <p>{ISSUE_TYPES[key].what}</p>
                <small><b>怎么判断：</b>{ISSUE_TYPES[key].rule}</small>
              </details>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}

/* ---------------- 处理剧本 ---------------- */

type VerifyState = 'idle' | 'running' | 'passed';

export function IssueDrawer({ issue, onClose, onUpdate, onTrace }: { issue: TrackedIssue | null; onClose: () => void; onUpdate: (id: string, patch: Partial<IssueProgress>) => void; onTrace: (traceId: string) => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [running, setRunning] = useState(false);
  const [learnOpen, setLearnOpen] = useState(false);
  if (!issue) return null;
  const meta = ISSUE_TYPES[issue.type];
  const doneSteps = issue.doneSteps;
  const verify: VerifyState = running ? 'running' : issue.verified ? 'passed' : 'idle';
  const required = issue.steps.map((step, index) => (step.optional ? -1 : index)).filter((index) => index >= 0);
  const allDone = required.every((index) => doneSteps.includes(index));
  const passedChecks = issue.checks.filter((check) => check.ok).length;

  const act = (index: number) => {
    const step = issue.steps[index];
    onUpdate(issue.id, { doneSteps: doneSteps.includes(index) ? doneSteps : [...doneSteps, index], status: issue.status === 'todo' ? 'doing' : issue.status });
    if (step.action.kind === 'goto' && step.action.to) { onClose(); navigate(step.action.to); return; }
    toast(step.action.label.includes('复制') ? '已复制问题清单' : '已应用到应用草稿，线上不受影响');
  };
  const runVerify = () => {
    setRunning(true);
    onUpdate(issue.id, { status: 'verifying' });
    window.setTimeout(() => { setRunning(false); onUpdate(issue.id, { verified: true }); }, 1600);
  };

  return (
    <Drawer open wide title={<div className="row"><Stethoscope size={17} color="var(--primary)" /><span>处理剧本</span><TypeTag type={issue.type} /><Tag tone={STATUS_META[issue.status].tone}>{STATUS_META[issue.status].name}</Tag></div>} onClose={onClose}
      footer={<>
        <span className="faint grow">{issue.status === 'resolved' ? '问题已关闭，相关 Case 会留在评测集里持续回归' : verify === 'passed' ? '验证通过，可以关闭问题' : allDone ? '处理步骤已完成，下一步：验证修复' : `已完成 ${required.filter((index) => doneSteps.includes(index)).length} / ${required.length} 个必做步骤`}</span>
        <button className="btn" onClick={onClose}>稍后处理</button>
        {issue.status === 'resolved' ? null : <button className="btn primary" disabled={verify !== 'passed'} onClick={() => { onUpdate(issue.id, { status: 'resolved' }); toast('问题已关闭'); onClose(); }}><CheckCircle2 size={14} />关闭问题</button>}
      </>}>
      <div className="ops-playbook">
        <div className="ops-pb-head">
          <h2>{issue.title}</h2>
          <div className="row wrap faint" style={{ gap: 10 }}><span>{issue.app}</span><span>影响 {issue.runs} 次运行{issue.users ? ` / ${issue.users} 位用户` : ''}</span><span>从 {issue.since} 开始</span><Tag tone={SEVERITY_META[issue.severity].tone}>影响{SEVERITY_META[issue.severity].name}</Tag></div>
        </div>

        <PbSection n={1} title="现象" hint="真实发生的典型对话">
          <div className="col" style={{ gap: 8 }}>
            {issue.examples.map((example, index) => (
              <div key={index} className="ops-example">
                <div><span className="faint">用户</span><p>{example.input}</p></div>
                <div><span className="faint">应用回答</span><p>{example.output}</p></div>
                <div className="row" style={{ gap: 6 }}>{example.note ? <Tag tone="red">{example.note}</Tag> : null}{example.traceId ? <button className="btn ghost sm" onClick={() => onTrace(example.traceId!)}>看 Trace<ArrowRight size={12} /></button> : null}</div>
              </div>
            ))}
          </div>
        </PbSection>

        <PbSection n={2} title="诊断" hint={`系统已自动检查 ${issue.checks.length} 项，${issue.checks.length - passedChecks} 项异常`}>
          <div className="ops-checks">
            {issue.checks.map((check) => (
              <div key={check.label} className={`ops-diag ${check.ok ? 'ok' : 'bad'}`}>
                {check.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                <div><strong>{check.label}</strong><p>{check.evidence}</p></div>
              </div>
            ))}
          </div>
          <div className="ops-conclusion"><Lightbulb size={16} /><div><strong>结论：{meta.name}</strong><p>{issue.conclusion}</p></div></div>
          <button className="ops-learn" onClick={() => setLearnOpen(!learnOpen)}>{learnOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}为什么会这样？（新手必读）</button>
          {learnOpen ? <div className="ops-learn-body"><Info size={14} /><p>{issue.learn}</p></div> : null}
        </PbSection>

        <PbSection n={3} title="处理" hint="按顺序做，每步都有按钮">
          <div className="col" style={{ gap: 8 }}>
            {issue.steps.map((step, index) => {
              const finished = doneSteps.includes(index) || issue.status === 'resolved';
              return (
                <div key={step.title} className={`ops-step ${finished ? 'done' : ''}`}>
                  <span className="ops-step-no">{finished ? <Check size={13} /> : index + 1}</span>
                  <div className="grow"><strong>{step.title}</strong>{step.optional ? <Tag>可选</Tag> : null}<p>{step.desc}</p></div>
                  <button className={`btn sm ${finished ? '' : 'primary'}`} onClick={() => act(index)}>{step.action.kind === 'apply' ? (step.action.label.includes('复制') ? <Copy size={13} /> : <Wrench size={13} />) : <ArrowRight size={13} />}{step.action.label}</button>
                </div>
              );
            })}
          </div>
          <p className="faint" style={{ marginTop: 8 }}>「应用到草稿」只修改草稿，不影响线上；验证通过后再去发布。<Dev s="todo" note="剧本动作写入草稿" /></p>
        </PbSection>

        <PbSection n={4} title="验证" hint="通过了才算修好">
          {issue.verify.cases ? (
            <div className="ops-verify">
              <div className="row"><ClipboardCheck size={16} color="var(--primary)" /><div className="grow"><strong>已自动生成 {issue.verify.cases} 条评测 Case</strong><p className="faint">来自上面的真实对话，并写好了判定标准，已加入「{issue.verify.setName}」。不需要你自己写评测。</p></div></div>
              {verify === 'idle' && issue.status !== 'resolved' ? <button className="btn primary" disabled={!allDone && issue.status !== 'verifying'} onClick={runVerify}><PlayCircle size={14} />验证修复</button> : null}
              {verify === 'idle' && !allDone && issue.status !== 'verifying' && issue.status !== 'resolved' ? <span className="faint">先完成上面的处理步骤</span> : null}
              {verify === 'running' ? <div className="row faint"><span className="spin" style={{ display: 'inline-flex' }}><RotateCcw size={14} /></span>用当前草稿逐条运行中…</div> : null}
              {verify === 'passed' || issue.status === 'resolved' ? <div className="ops-verify-ok"><CheckCircle2 size={16} /><span><strong>{issue.verify.cases} / {issue.verify.cases} 通过</strong> · 基于当前草稿运行。可以关闭问题，然后去发布新版本。</span></div> : null}
            </div>
          ) : (
            <div className="ops-verify"><div className="row"><CheckCircle2 size={16} color="#12b76a" /><span>{issue.verify.setName}。重试成功后问题自动关闭。</span></div></div>
          )}
        </PbSection>
      </div>
    </Drawer>
  );
}

function PbSection({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return <section className="ops-pb-section"><header><span>{n}</span><strong>{title}</strong><small>{hint}</small></header>{children}</section>;
}

/* ============================== 回答质量 ============================== */

export function QualityView({ onIssue }: { onIssue: (id: string) => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [explain, setExplain] = useState<string | null>('refuse');
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="view-title"><div><h2>回答质量 <Dev s="partial" note="拒答 / 转人工 / 反馈 / 检索分已记录" /></h2><p>运行成功不等于答得好。这里看应用「答得对不对、答不答得上」，每个指标都写了正常范围和异常时该怎么做。</p></div></div>
      <div className="ops-metric-grid">
        {QUALITY_METRICS.map((metric) => (
          <button key={metric.key} className={`card ops-metric ${metric.status} ${explain === metric.key ? 'active' : ''}`} onClick={() => setExplain(explain === metric.key ? null : metric.key)}>
            <div className="row"><span className="faint grow">{metric.name}</span>{metric.status === 'warn' ? <Tag tone="orange">偏离正常</Tag> : <Tag tone="green">正常</Tag>}</div>
            <div className="row" style={{ alignItems: 'flex-end' }}><strong className="grow">{metric.value}</strong><Spark values={metric.trend} tone={metric.status === 'warn' ? 'var(--orange)' : 'var(--primary)'} /></div>
            <small>正常范围 {metric.normal}</small>
          </button>
        ))}
      </div>
      {explain ? (() => {
        const metric = QUALITY_METRICS.find((item) => item.key === explain)!;
        return <div className={`ops-explain ${metric.status}`}>
          <Info size={16} />
          <div className="grow"><strong>{metric.name}：{metric.value}（正常 {metric.normal}）</strong><p><b>它说明什么：</b>{metric.explain}</p><p><b>异常时怎么做：</b>{metric.ifBad}</p></div>
          {metric.issueId ? <button className="btn sm primary" onClick={() => onIssue(metric.issueId!)}>看相关问题<ArrowRight size={13} /></button> : null}
        </div>;
      })() : null}

      <section className="card pad">
        <div className="row section-row"><div><strong>知识缺口</strong><div className="faint">答不上来的问题已按主题归组。「资料缺失」去补资料，「有资料没检索到」去调检索 <Dev s="todo" note="问题语义聚类" /></div></div></div>
        <table className="table">
          <thead><tr><th>主题</th><th>次数</th><th>真实问法（示例）</th><th>原因</th><th>建议知识库</th><th /></tr></thead>
          <tbody>{KNOWLEDGE_GAPS.map((gap) => (
            <tr key={gap.topic}>
              <td><strong>{gap.topic}</strong></td>
              <td><Tag tone="red">{gap.count}</Tag></td>
              <td className="faint" style={{ maxWidth: 320 }}>{gap.samples.join(' / ')}</td>
              <td><Tag tone={gap.kind === '资料缺失' ? 'red' : 'orange'}>{gap.kind}</Tag></td>
              <td><Tag tone="blue">{gap.kb}</Tag></td>
              <td>{gap.issueId ? <button className="btn sm" onClick={() => onIssue(gap.issueId!)}>处理剧本<ArrowRight size={13} /></button> : <button className="btn sm" onClick={() => { toast(`已带入 ${gap.count} 个真实问题`); navigate('/knowledge/kb-aftersale/import'); }}>带着问题去补充<ArrowRight size={13} /></button>}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  );
}

/* ============================== 发布监控 ============================== */

export function ReleasesView({ onIssue }: { onIssue: (id: string) => void }) {
  const toast = useToast();
  const [rolled, setRolled] = useState<string[]>([]);
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="view-title"><div><h2>发布监控 <Dev s="partial" note="运行记录已带版本号" /></h2><p>每次发布后自动对比新旧版本。系统给出结论，变差就回滚，不需要自己判断数据。</p></div></div>
      {RELEASES.map((release) => <ReleaseCard key={release.id} release={release} rolled={rolled.includes(release.id)} onRollback={() => { setRolled([...rolled, release.id]); toast(`${release.app} 已回滚到 ${release.from}`); }} onIssue={onIssue} />)}
    </div>
  );
}

function ReleaseCard({ release, rolled, onRollback, onIssue }: { release: Release; rolled: boolean; onRollback: () => void; onIssue: (id: string) => void }) {
  const tone = rolled ? 'ok' : release.verdict;
  return (
    <section className="card pad">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <Rocket size={18} color="var(--primary)" />
        <div className="grow">
          <div className="row"><strong style={{ fontSize: 15 }}>{release.app}</strong><Tag>{release.from} → {release.to}</Tag><span className="faint">{release.publishedAt} 发布 · 已运行 {release.hours} 小时 · {release.runs.toLocaleString()} 次</span></div>
          <div className="faint" style={{ marginTop: 3 }}>版本说明：{release.notes}</div>
        </div>
      </div>
      <div className={`ops-release-verdict ${tone}`}>
        {tone === 'ok' ? <CheckCircle2 size={17} /> : tone === 'warn' ? <TriangleAlert size={17} /> : <CircleAlert size={17} />}
        <div className="grow"><strong>{rolled ? `已回滚到 ${release.from}` : tone === 'ok' ? '正常，继续观察' : tone === 'warn' ? '有变差，按问题处理' : '建议回滚'}</strong><p>{rolled ? '线上已恢复旧版本。修复草稿并验证后再重新发布。' : release.summary}</p></div>
        {release.issueId && !rolled ? <button className="btn sm" onClick={() => onIssue(release.issueId!)}>处理剧本</button> : null}
        {release.verdict === 'bad' && !rolled ? <button className="btn sm danger" onClick={onRollback}><RotateCcw size={13} />回滚到 {release.from}</button> : null}
      </div>
      <div className="ops-release-metrics">
        {release.metrics.map((metric) => (
          <div key={metric.name} className={metric.worse ? 'worse' : metric.changed ? 'better' : ''}>
            <span>{metric.name}</span>
            <div><s>{metric.before}</s><ArrowRight size={12} /><strong>{metric.after}</strong></div>
            <small>{metric.worse ? '变差' : metric.changed ? '变好' : '持平'}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============================== 告警 ============================== */

export function AlertsView() {
  const toast = useToast();
  const [rules, setRules] = useState(ALERT_TEMPLATES);
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="view-title"><div><h2>告警 <Dev s="todo" note="定时检查 + 通知" /></h2><p>不知道阈值设多少？直接启用推荐配置。告警触发后会自动生成「今日待办」里的问题。</p></div><span className="grow" /><button className="btn" onClick={() => { setRules(rules.map((rule) => (rule.recommended ? { ...rule, enabled: true } : rule))); toast('已启用全部推荐告警'); }}><BellRing size={14} />一键启用推荐配置</button></div>
      <div className="card table-scroll">
        <table className="table">
          <thead><tr><th>告警</th><th>触发条件</th><th>通知方式</th><th>最近触发</th><th>启用</th></tr></thead>
          <tbody>{rules.map((rule) => (
            <tr key={rule.id}>
              <td><strong>{rule.name}</strong>{rule.recommended ? <Tag tone="green">推荐</Tag> : null}</td>
              <td className="faint">{rule.condition}</td>
              <td>{rule.channel}</td>
              <td className="faint">{rule.lastFired}</td>
              <td><Switch on={rule.enabled} label={rule.name} onChange={(value) => setRules(rules.map((item) => (item.id === rule.id ? { ...item, enabled: value } : item)))} /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="ops-guide"><TrendingUp size={18} /><div className="grow"><strong>推荐阈值是怎么来的</strong><ol><li>失败率 5%、P95 8 秒：大多数业务能接受的上限，超过用户会明显感知。</li><li>差评率「比上周高 50%」用相对值，避免不同应用基数不同导致误报。</li><li>新版本质量下降：发布后 24 小时内与旧版本对比，对应「发布监控」的结论。</li></ol></div></div>
    </div>
  );
}

/* ============================== Trace 诊断解读 ============================== */

export function TraceDiagnosisCard({ traceId, onIssue }: { traceId: string; onIssue: (id: string) => void }) {
  const diagnosis = TRACE_DIAGNOSES[traceId];
  if (!diagnosis) return null;
  return (
    <div className={`ops-trace-diag ${diagnosis.tone}`}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <Stethoscope size={17} />
        <div className="grow"><strong>诊断解读</strong><p>{diagnosis.summary}</p></div>
        {diagnosis.issueId ? <button className="btn sm primary" onClick={() => onIssue(diagnosis.issueId!)}>查看处理剧本<ArrowRight size={13} /></button> : null}
      </div>
      {diagnosis.retrieval ? (
        <div className="ops-recall">
          <div className="faint" style={{ marginBottom: 6 }}>检索候选（阈值 {diagnosis.retrieval.threshold}，低于阈值的被过滤，模型看不到）<Dev s="todo" note="记录被过滤的候选" /></div>
          {diagnosis.retrieval.candidates.map((candidate) => (
            <div key={candidate.source} className={`ops-recall-row ${candidate.used ? '' : 'dropped'}`}>
              <span className="grow ellipsis">{candidate.source}</span>
              <span className="ops-score-bar"><i style={{ width: `${candidate.score * 100}%` }} /><b style={{ left: `${diagnosis.retrieval!.threshold * 100}%` }} /></span>
              <span className="ops-score">{candidate.score.toFixed(2)}</span>
              {candidate.used ? <Tag tone="green">已使用</Tag> : <Tag>已过滤</Tag>}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

