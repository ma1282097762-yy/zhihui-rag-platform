import {
  ArrowLeft, ArrowRight, Bot, Check, CheckCircle2, ChevronRight, CircleAlert, Cpu, Database, FileText, FlaskConical, Info, Layers3,
  Lightbulb, MessageSquareText, Pencil, Play, RotateCcw, Scale, Sparkles, Trash2, TriangleAlert, Wrench, XCircle, type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Dev, Drawer, Slider, Tag, Tile, useToast } from '../components/ui';
import { EXPERIMENTS, pct } from '../data/experiments';
import {
  ATTRIBUTION_META, fmt, GENERATED_SAMPLE, passes, QUESTION_TYPES, RAG_APPS, RAG_DOCS, RAG_RUNS,
  type Attribution, type QuestionType, type RagFailure, type RagMetric, type RagRun,
} from '../data/ragEval';

/* ============================== 评测中心 ============================== */

const SCHEMES: Array<{ key: string; name: string; icon: LucideIcon; color: string; question: string; prepares: string; phase: string; ready: 'ready' | 'partial' | 'todo'; go: Record<string, string> }> = [
  { key: 'rag', name: 'RAG 评测', icon: Database, color: '#12b76a', question: '知识库答得准不准？没答对是没检索到，还是检索到了答错？', prepares: '从文档自动出题、标准答案分块、检索与生成 8 项指标', phase: '一期 · 推荐先做', ready: 'todo', go: { view: 'rag-new' } },
  { key: 'prompt', name: '提示词评测', icon: MessageSquareText, color: '#7a5af8', question: '改了提示词有没有改坏？', prepares: '回归集 + 同义改写 / 诱导等鲁棒性题、与线上版本对比', phase: '一期', ready: 'todo', go: { view: 'experiments', new: 'prompt' } },
  { key: 'model', name: '模型评测', icon: Cpu, color: '#3370ff', question: '换模型值不值？效果、成本、速度怎么取舍？', prepares: '业务 Case、多次运行消除波动、费用与延迟对比', phase: '一期', ready: 'todo', go: { view: 'experiments', new: 'model' } },
  { key: 'skill', name: 'Skill 评测', icon: Wrench, color: '#0e9384', question: '工具本身正常吗？模型会不会选对、填对参数？', prepares: '接口单测 + 工具选择准确率', phase: '二期', ready: 'partial', go: { view: 'skills' } },
  { key: 'agent', name: 'Agent 评测', icon: Bot, color: '#f79009', question: 'Agent 能不能完成任务、是不是按规矩做事？', prepares: '执行轨迹、模拟执行；多轮模拟用户（三期）', phase: '二期', ready: 'todo', go: { view: 'experiments', new: 'agent' } },
];

const WHEN_TO_RUN = [
  { did: '导入或更新了文档、改了切块方式或检索参数', run: 'RAG 评测', key: 'rag' },
  { did: '改了提示词', run: '提示词评测', key: 'prompt' },
  { did: '想换模型，或模型厂商升级了版本', run: '模型评测', key: 'model' },
  { did: '接入或修改了业务工具（Skill）', run: 'Skill 评测', key: 'skill' },
  { did: '调整了 Agent 的步数、工具组合或转人工策略', run: 'Agent 评测', key: 'agent' },
  { did: '准备发布新版本', run: '发布门禁会自动运行已设为门禁的评测', key: '' },
];

export function EvalCenterView() {
  const [, setParams] = useSearchParams();
  const go = (target: Record<string, string>) => setParams(target);
  const latestRag = RAG_RUNS[0];
  return (
    <div className="lab-view">
      <div className="lab-intro">
        <div className="grow"><h2>评测中心</h2><p>评测在知枢上搭建的应用。告诉平台你想评测什么，它会自动准备评测数据、选好评测器和通过标准，你只需要抽检和看结论。</p></div>
      </div>

      <div className="rag-schemes">
        {SCHEMES.map((scheme) => {
          const Icon = scheme.icon;
          return (
            <button key={scheme.key} className={`rag-scheme ${scheme.key === 'rag' ? 'featured' : ''}`} onClick={() => go(scheme.go)}>
              <div className="row"><span className="rag-scheme-icon" style={{ color: scheme.color, background: `${scheme.color}14` }}><Icon size={18} /></span><strong className="grow">{scheme.name}</strong><Tag tone={scheme.key === 'rag' ? 'green' : ''}>{scheme.phase}</Tag></div>
              <p>{scheme.question}</p>
              <small>自动准备：{scheme.prepares}</small>
              <span className="rag-scheme-go">开始评测<ArrowRight size={13} /><Dev s={scheme.ready} /></span>
            </button>
          );
        })}
      </div>

      <div className="lab-two-col">
        <section className="card pad">
          <div className="row section-row"><div><strong>应用评测状况</strong><div className="faint">每个应用最近一次 RAG 评测的整体通过率与待处理问题</div></div></div>
          <table className="table">
            <thead><tr><th>应用</th><th>知识库</th><th>RAG 评测</th><th>最近实验</th><th /></tr></thead>
            <tbody>{RAG_APPS.map((app) => {
              const run = RAG_RUNS.find((item) => item.appId === app.id);
              const exp = EXPERIMENTS.find((item) => item.app === app.name);
              return (
                <tr key={app.id}>
                  <td><div className="row"><Tile icon={app.icon} color={app.color} size="sm" /><strong>{app.name}</strong></div></td>
                  <td className="faint">{app.kbs.join('、')}</td>
                  <td>{app.lastScore == null ? <span className="faint">未评测</span> : <><Tag tone={app.lastScore >= 85 ? 'green' : 'orange'}>{app.lastScore}%</Tag><div className="faint">{app.lastAt}{run ? ` · ${run.attributionCounts.not_retrieved['v-base'] + run.attributionCounts.filtered['v-base']} 题检索失败` : ''}</div></>}</td>
                  <td className="faint">{exp ? exp.name.split('：')[0] : '—'}</td>
                  <td>{run ? <button className="btn sm" onClick={() => go({ view: 'rag-report', run: run.id })}>查看报告</button> : <button className={`btn sm ${app.lastScore == null ? 'primary' : ''}`} onClick={() => go({ view: 'rag-new', app: app.id })}>{app.lastScore == null ? '去评测' : '再次评测'}</button>}</td>
                </tr>
              );
            })}</tbody>
          </table>
          <div className="rag-latest" onClick={() => go({ view: 'rag-report', run: latestRag.id })}>
            <TriangleAlert size={16} />
            <span className="grow"><strong>{latestRag.app} · {latestRag.verdict.title}</strong><small>{latestRag.verdict.points[1]}</small></span>
            <ChevronRight size={15} />
          </div>
        </section>

        <section className="card pad">
          <div className="row section-row"><div><strong>我该跑哪个评测？</strong><div className="faint">按你刚做的改动选</div></div></div>
          {WHEN_TO_RUN.map((item) => (
            <button key={item.did} className="rag-when" onClick={() => { const scheme = SCHEMES.find((s) => s.key === item.key); if (scheme) go(scheme.go); }} disabled={!item.key}>
              <span className="grow"><small>如果你</small>{item.did}</span>
              <span className="rag-when-run">{item.run}{item.key ? <ArrowRight size={12} /> : null}</span>
            </button>
          ))}
        </section>
      </div>

      <section className="card pad">
        <div className="row section-row"><div><strong>评测分层</strong><div className="faint">上层失败时，往下层找原因：Agent 没完成任务 → 看 RAG 和 Skill 评测是哪一层出了问题</div></div></div>
        <div className="rag-layers">
          {[
            ['线上评测', '抽样真实流量自动打分，结果进入可观测「回答质量」', '三期'],
            ['端到端', 'Agent / 应用：任务完成、执行轨迹、多轮对话', '二期'],
            ['组件', 'RAG 检索与生成、提示词、模型', '一期'],
            ['单元', 'Skill：工具接口本身是否正常', '二期'],
          ].map(([name, desc, phase], index) => <div key={name} className="rag-layer" style={{ marginInline: `${(3 - index) * 4}%` }}><strong>{name}</strong><span className="grow">{desc}</span><Tag>{phase}</Tag></div>).reverse()}
        </div>
      </section>
    </div>
  );
}

/* ============================== RAG 评测向导 ============================== */

type Spot = 'pending' | 'accepted' | 'edited' | 'dropped';

export function RagWizard() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [appId, setAppId] = useState(params.get('app') ?? 'app-service');
  const [source, setSource] = useState<'docs' | 'online' | 'existing'>('docs');
  const [docs, setDocs] = useState<string[]>(RAG_DOCS.map((doc) => doc.name));
  const [count, setCount] = useState(120);
  const [types, setTypes] = useState<QuestionType[]>(['fact', 'number', 'multi', 'outside']);
  const [generated, setGenerated] = useState<'idle' | 'running' | 'done'>('idle');
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const [mode, setMode] = useState<'checkup' | 'compare'>('compare');
  const [variants, setVariants] = useState<string[]>(['v-chunk', 'v-threshold']);
  const [running, setRunning] = useState<number | null>(null);
  const app = RAG_APPS.find((item) => item.id === appId) ?? RAG_APPS[0];
  const checked = Object.values(spots).filter((value) => value !== 'pending').length;
  const configs = mode === 'checkup' ? 1 : 1 + variants.length;

  useEffect(() => {
    if (running == null) return undefined;
    if (running >= 4) { const timer = window.setTimeout(() => setParams({ view: 'rag-report', run: RAG_RUNS[0].id }), 500); return () => window.clearTimeout(timer); }
    const timer = window.setTimeout(() => setRunning(running + 1), 700);
    return () => window.clearTimeout(timer);
  }, [running, setParams]);

  const generate = () => { setGenerated('running'); window.setTimeout(() => setGenerated('done'), 1300); };

  if (running != null) {
    const stages = [
      mode === 'compare' && variants.includes('v-chunk') ? '构建变体 A 的影子索引（2 份文档，不影响线上）' : '准备检索配置',
      `检索 ${count} 道题 × ${configs} 套配置`,
      `生成回答 ${count * configs} 次`,
      '评委判分：忠实度、正确性、引用',
    ];
    return (
      <div className="lab-view">
        <div className="card pad" style={{ maxWidth: 720 }}>
          <div className="row"><Database size={17} color="#12b76a" /><strong className="grow">正在评测 {app.name}</strong></div>
          <div className="col" style={{ gap: 8, margin: '14px 0' }}>
            {stages.map((stage, index) => <div key={stage} className={`rag-stage ${index < running ? 'done' : index === running ? 'active' : ''}`}>{index < running ? <CheckCircle2 size={15} /> : index === running ? <span className="spin" style={{ display: 'inline-flex' }}><RotateCcw size={14} /></span> : <span className="rag-stage-dot" />}{stage}</div>)}
          </div>
          <div className="progress" style={{ height: 8 }}><i style={{ width: `${(running / 4) * 100}%` }} /></div>
          <p className="faint" style={{ marginTop: 6 }}>可以离开页面，完成后在「实验与报告」查看。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="lab-view">
      <button className="back-link" onClick={() => setParams({})}><ArrowLeft size={14} />评测中心</button>
      <div className="row"><h2 style={{ fontSize: 18, fontWeight: 650 }}>RAG 评测</h2><Dev s="todo" note="检索标注数据集 + 检索 / 生成指标" /><span className="grow" />
        <div className="steps">{['选择应用', '准备评测数据', '评测设置'].map((label, index) => <div key={label} className="row" style={{ gap: 8 }}>{index ? <span className="step-line" /> : null}<div className={`step ${step === index + 1 ? 'active' : step > index + 1 ? 'done' : ''}`}><span className="n">{step > index + 1 ? <Check size={13} /> : index + 1}</span>{label}</div></div>)}</div>
      </div>

      {step === 1 ? (
        <section className="card pad">
          <div className="field-label">评测哪个应用<span className="hint">只列出关联了知识库的应用</span></div>
          <div className="grid c3" style={{ gap: 10 }}>
            {RAG_APPS.map((item) => (
              <button key={item.id} type="button" className={`method-card ${appId === item.id ? 'active' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch' }} onClick={() => setAppId(item.id)}>
                <div className="row"><Tile icon={item.icon} color={item.color} size="sm" /><h4 className="grow">{item.name}</h4>{item.lastScore != null ? <Tag tone={item.lastScore >= 85 ? 'green' : 'orange'}>上次 {item.lastScore}%</Tag> : <Tag>未评测</Tag>}</div>
                <p>知识库：{item.kbs.join('、')} · {item.docs} 份文档 · {item.chunks.toLocaleString()} 个分块</p>
                <p>当前检索：{item.retrieval}</p>
              </button>
            ))}
          </div>
          <div className="rag-explain"><Info size={15} /><span><b>RAG 评测测什么：</b>把一次回答拆成「检索」和「生成」两段分别打分。这样答错时能说清楚：是资料没检索到、检索到了被过滤，还是资料给了模型却答错了——三种情况的改法完全不同。</span></div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}><button className="btn primary" onClick={() => setStep(2)}>下一步<ArrowRight size={14} /></button></div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="card pad">
          <div className="field-label">评测题从哪来</div>
          <div className="grid c3" style={{ gap: 10, marginBottom: 16 }}>
            {([
              ['docs', '从文档自动生成', '推荐。每道题由某个分块反向生成，这个分块就是标准答案，人工只需抽检', 'partial'],
              ['online', '线上真实问题', '从最近的拒答、差评问题中挑选，系统推荐候选分块，人工确认标准答案', 'todo'],
              ['existing', '已有数据集', '复用之前评测过的题目，便于前后对比', 'todo'],
            ] as const).map(([key, name, desc, dev]) => (
              <button key={key} type="button" className={`method-card ${source === key ? 'active' : ''}`} style={{ flexDirection: 'column', alignItems: 'flex-start' }} onClick={() => setSource(key)}>
                <h4>{name}{key === 'docs' ? <Tag tone="green">推荐</Tag> : null}</h4><p>{desc}</p><Dev s={dev} note={key === 'docs' ? '复用「生成问答对」能力' : undefined} />
              </button>
            ))}
          </div>

          {source === 'docs' ? <>
            <div className="lab-two-col" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
              <div>
                <div className="field-label">从哪些文档出题<span className="hint">{docs.length} / {RAG_DOCS.length} 份</span></div>
                <div className="col" style={{ gap: 4 }}>
                  {RAG_DOCS.map((doc) => (
                    <label key={doc.name} className="rag-doc-row">
                      <input type="checkbox" checked={docs.includes(doc.name)} onChange={(event) => setDocs(event.target.checked ? [...docs, doc.name] : docs.filter((item) => item !== doc.name))} />
                      <FileText size={14} color="#3370ff" /><span className="grow ellipsis">{doc.name}</span><span className="faint">{doc.kb} · {doc.chunks} 块 · {doc.method}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <div className="field-label">出多少题<span className="hint">100–150 题足够发现主要问题</span></div>
                <Slider value={count} min={30} max={300} step={10} onChange={setCount} suffix="题" />
                <div className="field-label" style={{ marginTop: 12 }}>题型</div>
                <div className="col" style={{ gap: 6 }}>
                  {(Object.keys(QUESTION_TYPES) as QuestionType[]).map((key) => {
                    const on = types.includes(key);
                    return <label key={key} className="rag-type-row"><input type="checkbox" checked={on} onChange={(event) => setTypes(event.target.checked ? [...types, key] : types.filter((item) => item !== key))} /><span className="grow"><strong>{QUESTION_TYPES[key].name}</strong><small>{QUESTION_TYPES[key].desc}</small></span><span className="faint">约 {Math.round((count * QUESTION_TYPES[key].share) / 100)} 题</span></label>;
                  })}
                </div>
              </div>
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn primary" disabled={!docs.length || !types.length || generated === 'running'} onClick={generate}>{generated === 'running' ? <span className="spin" style={{ display: 'inline-flex' }}><RotateCcw size={14} /></span> : <Sparkles size={14} />}{generated === 'done' ? '重新生成' : '生成评测题'}</button>
              <span className="faint">由知识库的文本理解模型出题，约 1 分钟，预计 ¥0.40</span>
            </div>

            {generated === 'done' ? <>
              <div className="rag-spot-head">
                <div className="grow"><strong>已生成 {count} 道题</strong>（下方是 8 道样例，其余在数据集里查看）<div className="faint">抽检这 8 道样例即可：看 ① 问题像不像真实用户会问的 ② 标准答案分块是否真的能回答 ③ 知识库外的题资料里确实没有</div></div>
                <Tag tone={checked >= 8 ? 'green' : 'orange'}>已抽检 {checked} / 8</Tag>
              </div>
              <table className="table">
                <thead><tr><th>题目</th><th>题型</th><th>标准答案分块</th><th>参考答案</th><th style={{ width: 150 }}>抽检</th></tr></thead>
                <tbody>{GENERATED_SAMPLE.map((item) => {
                  const state = spots[item.id] ?? 'pending';
                  return (
                    <tr key={item.id} className={state === 'dropped' ? 'rag-dropped' : undefined}>
                      <td style={{ maxWidth: 260 }}><strong style={{ fontWeight: 500 }}>{item.question}</strong>{item.hint ? <div className="rag-hint"><Lightbulb size={12} />{item.hint}</div> : null}</td>
                      <td><Tag>{QUESTION_TYPES[item.type].name}</Tag></td>
                      <td className="faint" style={{ maxWidth: 220 }}>{item.golden.length ? item.golden.join(' + ') : <Tag tone="orange">无（应拒答）</Tag>}</td>
                      <td className="faint" style={{ maxWidth: 240 }}>{item.reference}</td>
                      <td>
                        {state === 'pending' ? <div className="row" style={{ gap: 2 }}>
                          <button className="btn sm icon" aria-label="采纳" title="采纳" onClick={() => setSpots((current) => ({ ...current, [item.id]: 'accepted' }))}><Check size={14} /></button>
                          <button className="btn sm icon" aria-label="修改" title="修改" onClick={() => { setSpots((current) => ({ ...current, [item.id]: 'edited' })); toast('原型：在此修改题目或标准分块'); }}><Pencil size={13} /></button>
                          <button className="btn sm icon" aria-label="丢弃" title="丢弃" onClick={() => setSpots((current) => ({ ...current, [item.id]: 'dropped' }))}><Trash2 size={13} /></button>
                        </div> : <button className="btn ghost sm" onClick={() => setSpots((current) => ({ ...current, [item.id]: 'pending' }))}>{state === 'accepted' ? <><CheckCircle2 size={13} color="#12b76a" />已采纳</> : state === 'edited' ? <><Pencil size={13} />已修改</> : <><XCircle size={13} color="#f04438" />已丢弃</>}</button>}
                      </td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </> : null}
          </> : null}

          {source === 'online' ? <div className="rag-explain"><Info size={15} /><span>将从最近 7 天的拒答、差评与转人工问题中挑选 40 道题。系统为每道题推荐 3 个候选分块，你选出能回答它的那个（或标记“资料里没有”）。比自动出题更贴近真实，但需要人工确认每一道。</span></div> : null}
          {source === 'existing' ? <div className="rag-explain"><Info size={15} /><span>选择已有的 RAG 数据集，例如「智能客服 · 售后知识 RAG 集 v1（120 题）」。文档有大改动时建议重新生成，避免标准答案分块已经不存在。</span></div> : null}

          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14, gap: 8 }}>
            {source === 'docs' && generated === 'done' && checked < 8 ? <span className="faint">还没抽检完，也可以先继续</span> : null}
            <button className="btn" onClick={() => setStep(1)}>上一步</button>
            <button className="btn primary" disabled={source === 'docs' && generated !== 'done'} onClick={() => setStep(3)}>下一步<ArrowRight size={14} /></button>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="card pad">
          <div className="field-label">这次评测做什么</div>
          <div className="grid c2" style={{ gap: 10, marginBottom: 14 }}>
            <button type="button" className={`method-card ${mode === 'checkup' ? 'active' : ''}`} onClick={() => setMode('checkup')}><Scale size={18} color="var(--primary)" /><div><h4>体检当前配置</h4><p>只评测线上正在用的配置，找出短板</p></div></button>
            <button type="button" className={`method-card ${mode === 'compare' ? 'active' : ''}`} onClick={() => setMode('compare')}><FlaskConical size={18} color="var(--primary)" /><div><h4>体检 + 对比配置<Tag tone="green">推荐</Tag></h4><p>同时试几种改法，直接告诉你哪种更好</p></div></button>
          </div>
          {mode === 'compare' ? <>
            <div className="field-label">对比哪些改法<span className="hint">系统根据知识库现状给出的建议</span></div>
            <div className="col" style={{ gap: 8 }}>
              {RAG_RUNS[0].variants.filter((item) => !item.baseline).map((variant) => {
                const on = variants.includes(variant.id);
                return (
                  <label key={variant.id} className={`rag-variant ${on ? 'on' : ''}`}>
                    <input type="checkbox" checked={on} onChange={(event) => setVariants(event.target.checked ? [...variants, variant.id] : variants.filter((item) => item !== variant.id))} />
                    <div className="grow"><strong>{variant.name}</strong>{variant.note ? <Tag tone="blue">{variant.note}</Tag> : null}<ul>{variant.changes.map((change) => <li key={change}>{change}</li>)}</ul>
                      <small>{variant.id === 'v-chunk' ? '为什么建议：这两份文档的分块平均长度超过 1,200 字、一个分块包含多个主题' : '为什么建议：用来对照——很多人第一反应是调阈值，看看它的副作用'}</small></div>
                  </label>
                );
              })}
              <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => toast('原型：可自定义检索模式、初召回数量、阈值、重排、索引模型、切块方式')}><Layers3 size={13} />自定义改法</button>
            </div>
          </> : null}

          <div className="field-label" style={{ marginTop: 16 }}>评测指标<span className="hint">平台默认阈值，达不到会标黄</span></div>
          <div className="rag-metric-list">
            {RAG_RUNS[0].metrics.map((metric) => <div key={metric.key}><Tag tone={metric.stage === 'retrieval' ? 'blue' : 'purple'}>{metric.stage === 'retrieval' ? '检索' : '生成'}</Tag><strong>{metric.name}</strong><span className="faint grow">{metric.plain}</span><span className="faint">{metric.normal}</span></div>)}
          </div>
          <div className="rag-explain" style={{ marginTop: 12 }}><Info size={15} /><span>检索类指标直接用标准答案分块计算，不需要模型；忠实度、正确性、引用准确率由 LLM 评委判定（评委：Qwen3-Max，与被测模型不同）。</span></div>

          <div className="rag-estimate">
            <span><b>{count}</b> 道题</span><span>×</span><span><b>{configs}</b> 套配置</span><span>=</span><span><b>{count * configs}</b> 次检索与回答</span>
            <span className="grow" /><span>预计 <b>{Math.round((count * configs) / 60)}</b> 分钟 · ¥{((count * configs) * 0.007).toFixed(2)}</span>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14, gap: 8 }}>
            <button className="btn" onClick={() => setStep(2)}>上一步</button>
            <button className="btn primary" onClick={() => setRunning(0)}><Play size={14} />开始评测</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ============================== RAG 评测报告 ============================== */

export function RagReport({ runId }: { runId: string }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [, setParams] = useSearchParams();
  const run = RAG_RUNS.find((item) => item.id === runId) ?? RAG_RUNS[0];
  const [config, setConfig] = useState(run.variants[0].id);
  const [filter, setFilter] = useState<Attribution | 'all'>('all');
  const [open, setOpen] = useState<RagFailure | null>(null);
  const [metricOpen, setMetricOpen] = useState<string | null>(null);
  const variant = run.variants.find((item) => item.id === config)!;
  const base = run.variants[0].id;
  const failures = useMemo(() => run.failures.filter((item) => filter === 'all' || item.attribution === filter), [run, filter]);
  const f = run.funnel;
  // 从漏斗点流失原因：筛选并滚动到失败题列表，否则用户看不到变化
  const showFailures = (key: Attribution) => { setFilter(key); window.setTimeout(() => document.getElementById('rag-failures')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); };
  const failTotal = (id: string) => (Object.keys(run.attributionCounts) as Attribution[]).reduce((sum, key) => sum + run.attributionCounts[key][id], 0);

  return (
    <div className="lab-view">
      <button className="back-link" onClick={() => setParams({ view: 'experiments' })}><ArrowLeft size={14} />实验与报告</button>
      <div className="lab-detail-head">
        <div className="grow">
          <div className="row"><Tag tone="green"><Database size={12} />RAG 评测</Tag><h2>{run.app} · 知识库体检与配置对比</h2></div>
          <div className="row wrap faint" style={{ marginTop: 6, gap: 10 }}>
            <span>数据集：{run.dataset} {run.datasetVersion}</span>
            <span>{run.total} 题（事实 {run.mix.fact} / 数字与条款 {run.mix.number} / 跨段落 {run.mix.multi} / 知识库外 {run.mix.outside}）</span>
            <span>{run.createdAt} · {run.owner}</span>
          </div>
        </div>
        <button className="btn" onClick={() => toast('已按相同数据集重新运行')}><Play size={14} />重新运行</button>
        <button className="btn" onClick={() => toast('已设为发布门禁：召回率 ≥ 85%、回答正确率 ≥ 85%、忠实度 ≥ 95%')}><Scale size={14} />设为发布门禁 <Dev s="partial" note="门禁已有，需支持指标阈值" /></button>
        <button className="btn primary" onClick={() => toast('已为 2 份文档创建重新切块任务；完成后自动重跑本评测验证')}><Check size={14} />采用变体 A</button>
      </div>

      <div className={`lab-verdict ${run.verdict.tone}`}>
        <TriangleAlert size={18} />
        <div><strong>{run.verdict.title}</strong><ul className="rag-verdict-list">{run.verdict.points.map((point) => <li key={point}>{point}</li>)}</ul></div>
      </div>

      <section className="card pad">
        <div className="row section-row">
          <div><strong>从检索到回答：在哪一步丢掉的</strong><div className="faint">点任一环节的流失原因，查看对应的题</div></div>
          <span className="grow" />
          <div className="seg">{run.variants.map((item) => <button key={item.id} className={config === item.id ? 'active' : ''} onClick={() => setConfig(item.id)}>{item.baseline ? '当前配置' : item.name.split('：')[0]}</button>)}</div>
        </div>
        {!variant.baseline ? <div className="rag-variant-note">{variant.name}：{variant.changes.join('；')}</div> : null}
        <div className="rag-funnel">
          <FunnelStep label="可回答的题" value={f.answerable} total={f.answerable} />
          <FunnelDrop count={f.answerable - f.retrieved[config]} label="没检索到" onClick={() => showFailures('not_retrieved')} />
          <FunnelStep label="正确资料被检索到" value={f.retrieved[config]} total={f.answerable} />
          <FunnelDrop count={f.retrieved[config] - f.inContext[config]} label="被过滤或排太后" onClick={() => showFailures('filtered')} />
          <FunnelStep label="进入上下文" value={f.inContext[config]} total={f.answerable} />
          <FunnelDrop count={f.inContext[config] - f.correct[config]} label={`答错 ${f.wrongAnswer[config]} · 误拒 ${f.falseRefusal[config]}`} onClick={() => showFailures('wrong_answer')} />
          <FunnelStep label="回答正确" value={f.correct[config]} total={f.answerable} final />
        </div>
        <div className="rag-funnel-outside">
          <span>知识库外的题 <b>{f.outside}</b></span><ArrowRight size={13} /><span>正确拒答 <b>{f.refused[config]}</b></span>
          <button className="rag-drop-inline" onClick={() => showFailures('should_refuse')}>该拒未拒 {f.outside - f.refused[config]}</button>
          <span className="grow" /><span className="faint">整体通过 {((f.correct[config] + f.refused[config]) / run.total * 100).toFixed(1)}%（{f.correct[config] + f.refused[config]} / {run.total}）</span>
        </div>
      </section>

      <section className="card pad">
        <div className="row section-row"><div><strong>指标</strong><div className="faint">点指标名看它说明什么；绿色为达标，黄色为未达标</div></div></div>
        <div className="table-scroll">
          <table className="table">
            <thead><tr><th>阶段</th><th>指标</th><th>正常范围</th>{run.variants.map((item) => <th key={item.id}>{item.baseline ? '当前配置' : item.name.split('：')[0]}{item.id === run.recommend ? <Tag tone="green">推荐</Tag> : null}</th>)}</tr></thead>
            <tbody>{run.metrics.map((metric) => (
              <MetricRow key={metric.key} metric={metric} run={run} base={base} open={metricOpen === metric.key} onToggle={() => setMetricOpen(metricOpen === metric.key ? null : metric.key)} />
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="card pad">
        <div className="row section-row"><div><strong>按文档</strong><div className="faint">问题集中在哪份文档，就先改哪份</div></div></div>
        <table className="table">
          <thead><tr><th>文档</th><th>当前切块</th><th>题数</th><th>召回率（当前 → 变体 A）</th><th>回答正确（当前 → 变体 A）</th><th>问题</th><th>建议</th></tr></thead>
          <tbody>{run.docs.map((doc) => {
            const recall = doc.inContext[base] / doc.questions;
            const after = doc.inContext[run.recommend] / doc.questions;
            return (
              <tr key={doc.doc} className={recall < 0.7 ? 'lab-cell-drop' : undefined}>
                <td><div className="row"><FileText size={14} color="#3370ff" /><strong style={{ fontWeight: 500 }}>{doc.doc}</strong></div></td>
                <td><Tag>{doc.method}</Tag></td>
                <td>{doc.questions}</td>
                <td><span className={recall < 0.85 ? 'rag-bad' : ''}>{pct(recall)}</span>{after !== recall ? <> → <b className={after >= 0.85 ? 'rag-good' : ''}>{pct(after)}</b></> : null}</td>
                <td>{doc.correct[base]} → {doc.correct[run.recommend]}</td>
                <td className="faint" style={{ maxWidth: 260 }}>{doc.problem}</td>
                <td style={{ maxWidth: 200 }}>{doc.suggestion === '无需调整' ? <span className="faint">无需调整</span> : <span>{doc.suggestion}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </section>

      <section className="card pad" id="rag-failures" style={{ scrollMarginTop: 12 }}>
        <div className="row section-row">
          <div><strong>失败的题</strong><div className="faint">每道题都已归因到一类原因，点开看检索结果与逐句判定（当前配置共 {failTotal(base)} 题失败，原型展示代表性的 {run.failures.length} 题）</div></div>
        </div>
        <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
          <button className={`rag-chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>全部 {failTotal(base)}</button>
          {(Object.keys(ATTRIBUTION_META) as Attribution[]).map((key) => (
            <button key={key} className={`rag-chip ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
              <i className={ATTRIBUTION_META[key].stage} />{ATTRIBUTION_META[key].name} {run.attributionCounts[key][base]}
              {run.attributionCounts[key][run.recommend] < run.attributionCounts[key][base] ? <span className="rag-good"> → {run.attributionCounts[key][run.recommend]}</span> : null}
            </button>
          ))}
        </div>
        {filter !== 'all' ? <div className="rag-explain" style={{ marginBottom: 10 }}><Lightbulb size={15} /><span><b>{ATTRIBUTION_META[filter].name}：</b>{ATTRIBUTION_META[filter].what}。<b>怎么改：</b>{ATTRIBUTION_META[filter].fix}</span></div> : null}
        <table className="table">
          <thead><tr><th>题目</th><th>题型</th><th>来源文档</th><th>原因</th><th>变体 A</th><th /></tr></thead>
          <tbody>{failures.map((item) => (
            <tr key={item.id} className="clickable" onClick={() => setOpen(item)}>
              <td style={{ maxWidth: 300 }}><div className="ellipsis" style={{ fontWeight: 500 }}>{item.question}</div></td>
              <td><Tag>{QUESTION_TYPES[item.type].name}</Tag></td>
              <td className="faint">{item.doc}</td>
              <td><Tag tone={ATTRIBUTION_META[item.attribution].tone}>{ATTRIBUTION_META[item.attribution].name}</Tag>{item.alsoFabricated ? <Tag tone="red">且编造</Tag> : null}</td>
              <td>{item.fixedInVariant ? <Tag tone="green"><CheckCircle2 size={12} />已解决</Tag> : <span className="faint">未解决</span>}</td>
              <td><span className="faint row" style={{ gap: 2 }}>诊断<ChevronRight size={14} /></span></td>
            </tr>
          ))}</tbody>
        </table>
        {!failures.length ? <p className="faint" style={{ marginTop: 8 }}>原型未收录该类别的代表题。</p> : null}
      </section>

      <FailureDrawer item={open} run={run} onClose={() => setOpen(null)} onGo={(to) => { setOpen(null); navigate(to); }} />
    </div>
  );
}

function FunnelStep({ label, value, total, final }: { label: string; value: number; total: number; final?: boolean }) {
  return <div className={`rag-funnel-step ${final ? 'final' : ''}`}><div className="rag-funnel-bar"><i style={{ height: `${(value / total) * 100}%` }} /></div><strong>{value}</strong><span>{label}</span><small>{pct(value / total)}</small></div>;
}

function FunnelDrop({ count, label, onClick }: { count: number; label: string; onClick: () => void }) {
  return <button className="rag-funnel-drop" onClick={onClick} disabled={!count}><span>−{count}</span><small>{label}</small></button>;
}

function MetricRow({ metric, run, base, open, onToggle }: { metric: RagMetric; run: RagRun; base: string; open: boolean; onToggle: () => void }) {
  return <>
    <tr>
      <td><Tag tone={metric.stage === 'retrieval' ? 'blue' : 'purple'}>{metric.stage === 'retrieval' ? '检索' : '生成'}</Tag></td>
      <td><button className="rag-metric-name" onClick={onToggle}>{metric.name}<Info size={12} /></button></td>
      <td className="faint">{metric.normal}</td>
      {run.variants.map((item) => {
        const value = metric.values[item.id];
        const ok = passes(metric, value);
        const diff = value - metric.values[base];
        const better = metric.higherBetter ? diff > 0 : diff < 0;
        return <td key={item.id} className={ok ? 'lab-cell-up' : 'rag-cell-warn'}><b>{fmt(metric, value)}</b>{!item.baseline && Math.abs(diff) > 0.001 ? <span className={`lab-delta ${better ? 'up' : 'down'}`}>{diff > 0 ? '+' : ''}{metric.unit === '%' ? diff.toFixed(1) : diff.toFixed(2)}</span> : null}</td>;
      })}
    </tr>
    {open ? <tr><td /><td colSpan={2 + run.variants.length} className="rag-metric-plain"><Info size={13} />{metric.plain}</td></tr> : null}
  </>;
}

function FailureDrawer({ item, run, onClose, onGo }: { item: RagFailure | null; run: RagRun; onClose: () => void; onGo: (to: string) => void }) {
  if (!item) return null;
  const meta = ATTRIBUTION_META[item.attribution];
  return (
    <Drawer open wide title={<div className="row"><span>逐题诊断</span><Tag tone={meta.tone}>{meta.name}</Tag>{item.alsoFabricated ? <Tag tone="red">且编造</Tag> : null}</div>} onClose={onClose}
      footer={<><span className="faint grow">{item.fixedInVariant ? `${run.variants.find((v) => v.id === item.fixedInVariant)?.name.split('：')[0]} 中这道题已答对` : '各变体中这道题仍未解决'}</span><button className="btn" onClick={onClose}>关闭</button><button className="btn primary" onClick={() => onGo(meta.action.to)}>{meta.action.label}<ArrowRight size={13} /></button></>}>
      <div className="col" style={{ gap: 14 }}>
        <div className="trace-copy"><header><span>题目</span><div><Tag>{QUESTION_TYPES[item.type].name}</Tag></div></header><p>{item.question}</p></div>
        <div className="rag-diag-explain"><CircleAlert size={16} /><div><strong>为什么失败</strong><p>{item.explain}</p></div></div>

        <div>
          <div className="field-label">检索结果<span className="hint">阈值 {run.threshold}；★ 为标准答案分块</span></div>
          <div className="rag-retrieved">
            {item.retrieved.map((row) => (
              <div key={row.source} className={`rag-retrieved-row ${row.state} ${row.golden ? 'golden' : ''}`}>
                <span className="rag-rank">{row.rank ?? '—'}</span>
                <span className="grow ellipsis">{row.golden ? '★ ' : ''}{row.source}</span>
                <span className="ops-score-bar"><i style={{ width: `${row.score * 100}%` }} /><b style={{ left: `${run.threshold * 100}%` }} /></span>
                <span className="ops-score">{row.score.toFixed(2)}</span>
                <Tag tone={row.state === 'used' ? 'green' : row.state === 'filtered' ? 'orange' : ''}>{row.state === 'used' ? '进入上下文' : row.state === 'filtered' ? '被过滤' : '未进候选'}</Tag>
              </div>
            ))}
          </div>
        </div>

        <div className="lab-compare-cols" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="lab-compare-col"><header><strong className="grow">参考答案</strong></header><div className="lab-output">{item.reference}</div></div>
          <div className="lab-compare-col"><header><strong className="grow">应用的回答</strong><Tag tone="red">未通过</Tag></header><div className="lab-output">{item.answer}</div>
            {item.claims.length ? <div className="rag-claims"><div className="faint" style={{ marginBottom: 4 }}>逐句忠实度（评委判定）</div>{item.claims.map((claim) => <div key={claim.text} className={claim.supported ? 'ok' : 'bad'}>{claim.supported ? <CheckCircle2 size={13} /> : <XCircle size={13} />}{claim.text}<small>{claim.supported ? '上下文中有依据' : '上下文中找不到依据'}</small></div>)}</div> : <div className="faint" style={{ fontSize: 12 }}>回答为拒答，不做逐句判定</div>}
          </div>
        </div>

        {item.fixedInVariant ? (() => {
          const fixed = run.variants.find((v) => v.id === item.fixedInVariant)!;
          return <div className="ops-verify-ok" style={{ alignItems: 'flex-start' }}><CheckCircle2 size={16} style={{ flex: 'none', marginTop: 2 }} /><div><strong>已验证的改法：{fixed.name.split('：')[1] ?? fixed.name}</strong><p style={{ marginTop: 2 }}>{fixed.changes.join('；')}。在这套配置下，这道题已经答对。</p></div></div>;
        })() : null}
        <div className="ops-conclusion"><Lightbulb size={16} /><div><strong>{item.fixedInVariant ? '这类问题的通用改法' : '怎么改'}</strong><p>{meta.fix}</p></div></div>
      </div>
    </Drawer>
  );
}
