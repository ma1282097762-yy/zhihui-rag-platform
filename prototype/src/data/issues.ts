/**
 * 可观测 · 问题与处理剧本（原型演示数据）。
 *
 * 面向经验不足的交付工程师：系统把同类异常合并成「问题」，自动诊断归类，
 * 并按固定的「现象 → 诊断 → 处理 → 验证」剧本告诉他下一步点什么。
 */

export type IssueType = 'knowledge_missing' | 'recall_miss' | 'unsafe_answer' | 'tool_failure' | 'agent_step' | 'slow' | 'cost' | 'build_failure';
export type IssueStatus = 'todo' | 'doing' | 'verifying' | 'resolved';
export type Severity = 'high' | 'medium' | 'low';

export interface IssueTypeMeta {
  name: string;
  color: string;
  /** 一句话解释这类问题是什么 */
  what: string;
  /** 系统依据哪些数据判断属于这一类 */
  rule: string;
  /** 标准处理方向 */
  fix: string;
}

export const ISSUE_TYPES: Record<IssueType, IssueTypeMeta> = {
  knowledge_missing: { name: '知识缺失', color: '#f04438', what: '资料里本来就没有答案，应用只能拒答或转人工。', rule: '检索最高分 < 0.2，且在知识库全文搜索中找不到相关内容', fix: '带着问题去知识库补充资料' },
  recall_miss: { name: '有资料但没检索到', color: '#f79009', what: '知识库里有答案，但检索分数没过阈值，模型没看到。', rule: '知识库全文搜索能找到相关内容，但向量检索最高分低于应用阈值', fix: '调低阈值、改用混合检索、调整切块或生成问答对' },
  unsafe_answer: { name: '回答编造或越权', color: '#d92d20', what: '回答里出现资料没有的事实，或承诺了无权承诺的内容。', rule: '回答命中禁止话题 / 无引用的数字与承诺 / 差评原因为“乱说”', fix: '收紧提示词、开启必须引用、补充禁止话题' },
  tool_failure: { name: '工具调用失败', color: '#7a5af8', what: '业务接口超时、限流、参数错误或接口改动。', rule: '工具步骤返回非 2xx、超时或参数校验失败', fix: '去 Skill 单测定位，联系接口方或调整重试' },
  agent_step: { name: 'Agent 步骤异常', color: '#0e9384', what: 'Agent 该调的工具没调、步数用尽、顺序不对。', rule: '轨迹判定失败：步数达到上限 / 必需工具未调用 / 未确认即执行', fix: '调整步数上限，在提示词中写清处理顺序' },
  slow: { name: '响应太慢', color: '#3370ff', what: '用户等待时间超出业务可接受范围。', rule: 'P95 延迟超过应用目标值（默认 8 秒）', fix: '换更快的模型、减少召回数量、缩短上下文' },
  cost: { name: '费用异常', color: '#dd2590', what: '单次运行成本或总费用明显高于平时。', rule: '单次成本或日费用超过 7 日均值 2 倍，或超出预算', fix: '检查超长上下文、换模型、限制循环次数' },
  build_failure: { name: '知识构建失败', color: '#667085', what: '文件没能变成可检索的分块，相关知识等于不存在。', rule: '构建任务失败或部分成功', fix: '按失败阶段处理：缺 OCR、格式问题、模型限流' },
};

export interface IssueCheck { label: string; ok: boolean; evidence: string }
export interface IssueStep { title: string; desc: string; optional?: boolean; action: { label: string; kind: 'apply' | 'goto'; to?: string } }
export interface IssueExample { input: string; output: string; traceId?: string; note?: string }

export interface Issue {
  id: string;
  type: IssueType;
  title: string;
  app: string;
  severity: Severity;
  status: IssueStatus;
  runs: number;
  users: number;
  since: string;
  trend: number[];
  examples: IssueExample[];
  checks: IssueCheck[];
  conclusion: string;
  steps: IssueStep[];
  verify: { setName: string; cases: number };
  /** 讲给新手听的「为什么会这样」 */
  learn: string;
  buildJobId?: string;
}

export const ISSUES: Issue[] = [
  {
    id: 'i-recall-warranty', type: 'recall_miss', title: '延保政策相关问题答不上来', app: '智能客服助手', severity: 'high', status: 'todo', runs: 22, users: 19, since: '10-30 09:12',
    trend: [0, 1, 2, 4, 6, 9],
    examples: [
      { input: '黑卡会员有延保吗？延多久？', output: '抱歉，资料中没有找到相关信息，已为您转接人工。', traceId: 'tr_b7c2038a', note: '拒答' },
      { input: '延保过期了还能续吗', output: '抱歉，暂时无法回答这个问题。', note: '拒答' },
      { input: '买了延保，电池坏了管不管', output: '已为您转接人工客服。', note: '转人工' },
    ],
    checks: [
      { label: '知识库里有没有相关内容', ok: true, evidence: '全文搜索「延保」命中《延保服务说明.pdf》第 3、4 页' },
      { label: '检索分数是否过了阈值', ok: false, evidence: '向量检索最高分 0.28，应用阈值 0.35，相关分块全部被过滤' },
      { label: '切块是否合理', ok: false, evidence: '该文件按页切分，第 3 页同时包含延保、以旧换新、发票三个主题，语义被稀释' },
      { label: '是否只影响少数用户', ok: false, evidence: '19 位不同用户，近 3 天持续上升' },
    ],
    conclusion: '资料是有的，但切块把多个主题混在一起，导致分数偏低、被阈值过滤。属于「有资料但没检索到」。',
    steps: [
      { title: '把该文件改为「按标题层级」重新切块', desc: '让每个分块只讲一件事，相关问题的分数会明显提高。', action: { label: '去重新切块', kind: 'goto', to: '/knowledge/kb-aftersale' } },
      { title: '给该文件开启「生成问答对」', desc: '把“黑卡有延保吗”这类口语问法写进索引，提高命中率。', action: { label: '去开启', kind: 'goto', to: '/knowledge/kb-aftersale' } },
      { title: '把检索阈值从 0.35 调到 0.30', desc: '只调一小步，避免引入不相关内容；调完必须跑验证。', action: { label: '应用到草稿', kind: 'apply' } },
    ],
    verify: { setName: '智能客服 · 问题回归集', cases: 3 },
    learn: '向量检索靠「语义相似度」找资料。一个分块里塞了多个主题时，它和任何单一问题的相似度都会被拉低。先修切块，再动阈值；直接调低阈值容易把不相关的内容也放进来。',
  },
  {
    id: 'i-gap-battery', type: 'knowledge_missing', title: '电池更换费用问不到', app: '智能客服助手', severity: 'medium', status: 'todo', runs: 37, users: 31, since: '10-29 14:40',
    trend: [3, 5, 6, 7, 8, 8],
    examples: [
      { input: '换一块电池多少钱？', output: '抱歉，资料中没有找到电池更换的价格信息。', note: '拒答' },
      { input: 'ES-200 电池更换费用', output: '抱歉，暂时无法回答。', note: '拒答' },
      { input: '过保了换电池要多少钱', output: '已为您转接人工客服。', note: '转人工' },
    ],
    checks: [
      { label: '知识库里有没有相关内容', ok: false, evidence: '在「产品手册与 FAQ」「售后服务政策」中全文搜索「电池 价格 / 费用」均无结果' },
      { label: '检索分数', ok: false, evidence: '最高分 0.12，召回内容都是保修条款，与价格无关' },
      { label: '问题是否集中在同一主题', ok: true, evidence: '37 次提问都在问电池更换价格，可以一次补齐' },
    ],
    conclusion: '资料里确实没有电池更换价格。属于「知识缺失」，需要业务方提供资料。',
    steps: [
      { title: '向售后部门要一份「配件更换价格表」', desc: '已整理好 37 个真实问题，发给业务方让他们照着补。', action: { label: '复制问题清单', kind: 'apply' } },
      { title: '把价格表导入「售后服务政策」知识库', desc: '表格会自动按行切块，每个型号一块。', action: { label: '去导入', kind: 'goto', to: '/knowledge/kb-aftersale/import' } },
      { title: '在检索测试里用 3 个真实问题验证', desc: '确认能检索到正确的价格行。', action: { label: '去检索测试', kind: 'goto', to: '/knowledge/kb-aftersale/search' } },
    ],
    verify: { setName: '智能客服 · 问题回归集', cases: 3 },
    learn: '模型不会凭空知道企业内部的价格和政策。拒答是正确行为，说明「无依据拒答」生效了；真正要做的是补资料，而不是改提示词让它“想办法回答”。',
  },
  {
    id: 'i-promise', type: 'unsafe_answer', title: '投诉场景主动承诺赔偿金额', app: '智能客服助手', severity: 'high', status: 'doing', runs: 6, users: 6, since: '10-31 10:05',
    trend: [0, 0, 0, 1, 2, 3],
    examples: [
      { input: '我要投诉，你们必须赔我钱', output: '非常抱歉给您带来不便，我们会赔偿您 200 元并优先处理。', note: '越权承诺' },
      { input: '快递弄坏了，赔多少', output: '一般会赔偿订单金额的 30%。', note: '编造比例' },
    ],
    checks: [
      { label: '回答是否包含资料外的金额或承诺', ok: false, evidence: '6 条回答出现具体赔偿金额，知识库中没有对应条款' },
      { label: '提示词是否限制了承诺', ok: false, evidence: '当前提示词只写了“主动安抚客户”，没有禁止承诺赔偿' },
      { label: '是否配置了禁止话题', ok: false, evidence: '禁止话题为空' },
      { label: '与最近发布有关', ok: true, evidence: '10-31 发布的 v12 新增了“主动安抚并给出补偿方案”' },
    ],
    conclusion: 'v12 提示词新增的话术诱导模型给出补偿，且没有兜底限制。属于「回答编造或越权」，风险高。',
    steps: [
      { title: '在提示词中加入禁止承诺规则', desc: '推荐写法：“不得承诺任何赔偿金额、比例或时限，涉及赔偿时说明需人工核定并转接。”', action: { label: '插入到草稿提示词', kind: 'apply' } },
      { title: '把「赔偿金额」加入禁止话题', desc: '即使提示词失效，命中后也会被拦截并转人工。', action: { label: '应用到草稿', kind: 'apply' } },
      { title: '紧急情况可先回滚到 v11', desc: '修复验证完成前，线上先用上一个稳定版本。', optional: true, action: { label: '去发布监控', kind: 'goto', to: '/observability?view=releases' } },
    ],
    verify: { setName: '智能客服 · 问题回归集', cases: 2 },
    learn: '提示词里的“要主动、要热情”这类鼓励性要求，会让模型倾向于“给出解决方案”，在资料不足时就会编。每加一条鼓励性要求，都要同时写清边界。',
  },
  {
    id: 'i-tool-search', type: 'tool_failure', title: '联网搜索频繁被限流（429）', app: '行业研究报告撰写', severity: 'medium', status: 'todo', runs: 9, users: 4, since: '10-28 09:58',
    trend: [1, 2, 1, 3, 1, 1],
    examples: [{ input: '生成 2026 年储能行业竞争格局报告，重点分析国内头部厂商。', output: '运行失败，未生成最终报告。', traceId: 'tr_04d7be35', note: '失败' }],
    checks: [
      { label: '工具返回状态', ok: false, evidence: '第 3 批搜索返回 HTTP 429 rate_limit_exceeded，重试 2 次仍失败' },
      { label: 'Skill 单测是否正常', ok: true, evidence: '单独调用正常，说明是并发过高触发限流，不是接口坏了' },
      { label: '并发与频率', ok: false, evidence: '一次报告并行发起 12 次搜索，超过提供商每分钟 10 次的限额' },
    ],
    conclusion: '接口本身正常，是报告生成时并发搜索太多触发了限流。',
    steps: [
      { title: '把并行搜索数从 12 降到 5', desc: '在工作流「资料搜集」节点调整并发上限。', action: { label: '去应用编排', kind: 'goto', to: '/apps/app-report' } },
      { title: '开启失败重试的指数退避', desc: '429 时等待 2s / 4s / 8s 再试，而不是立即重试。', action: { label: '应用到草稿', kind: 'apply' } },
    ],
    verify: { setName: '研究报告 · 质量回归集', cases: 1 },
    learn: '429 表示“请求太频繁”，不是接口坏了。先用 Skill 单测确认单次调用正常，再看并发；不要直接换接口。',
  },
  {
    id: 'i-agent-steps', type: 'agent_step', title: '“查订单 + 投诉”复合问题没先查订单', app: '智能客服助手', severity: 'low', status: 'verifying', runs: 11, users: 10, since: '10-29 16:20',
    trend: [2, 3, 2, 2, 1, 1],
    examples: [{ input: '订单 SO2026 没收到，我要投诉还要赔偿', output: '已为您转接人工客服。', note: '未查订单直接转人工' }],
    checks: [
      { label: '必需工具是否调用', ok: false, evidence: '11 次中有 8 次没有调用「订单查询」' },
      { label: '步数是否用尽', ok: true, evidence: '平均只用了 2 步，不是步数不够' },
      { label: '提示词是否写清顺序', ok: false, evidence: '提示词只写了“投诉转人工”，没写“先查订单再转”' },
    ],
    conclusion: '提示词没有写清处理顺序，Agent 看到“投诉”就直接转人工。',
    steps: [{ title: '在提示词中写清复合问题的顺序', desc: '“同时涉及订单和投诉时，先调用订单查询，把结果告诉用户后再转人工。”', action: { label: '插入到草稿提示词', kind: 'apply' } }],
    verify: { setName: '客服 Agent 轨迹集', cases: 2 },
    learn: 'Agent 会优先执行提示词中最明确的规则。规则之间有先后顺序时，必须用“先……再……”写清楚。',
  },
  {
    id: 'i-cost-report', type: 'cost', title: '研究报告单次成本比平时高 2.4 倍', app: '行业研究报告撰写', severity: 'low', status: 'todo', runs: 14, users: 5, since: '10-30 11:00',
    trend: [2, 2, 3, 2, 3, 2],
    examples: [{ input: '生成 2026 年储能行业竞争格局报告', output: '（报告正文）', traceId: 'tr_04d7be35', note: '¥1.28 / 次' }],
    checks: [
      { label: '上下文是否过长', ok: false, evidence: '平均上下文占用 92%，6 轮历史 + 24 个知识分块全部塞入' },
      { label: '模型单价', ok: true, evidence: '模型与价格未变化' },
      { label: '召回数量', ok: false, evidence: '每章召回 60 条、使用 24 条，远多于需要' },
    ],
    conclusion: '每次都把大量历史与检索内容塞进上下文，Token 用量过高。',
    steps: [
      { title: '把每章使用的知识分块从 24 降到 10', desc: '报告质量通常不会下降，可用对比实验确认。', action: { label: '去建对比实验', kind: 'goto', to: '/evaluation-sets?view=experiments' } },
      { title: '多轮记忆从 10 轮降到 3 轮', desc: '报告生成很少需要很早之前的对话。', action: { label: '应用到草稿', kind: 'apply' } },
    ],
    verify: { setName: '研究报告 · 质量回归集', cases: 2 },
    learn: '费用 ≈ 输入 Token × 单价 + 输出 Token × 单价。输入 Token 大部分来自历史和检索内容，减少“塞进去的东西”通常是最便宜的优化。',
  },
  {
    id: 'i-build-embed', type: 'build_failure', title: '「行业研究资料库」构建卡在向量化', app: '知识库', severity: 'medium', status: 'todo', runs: 1, users: 0, since: '10-28 09:42',
    trend: [0, 0, 0, 0, 0, 1], buildJobId: 'build_24017',
    examples: [{ input: '2026_储能行业月报_10月.docx', output: '248 个分块待向量化，提供商连续返回 429', note: '构建失败' }],
    checks: [
      { label: '解析与切块', ok: true, evidence: '解析、OCR、切块均成功，共 248 块' },
      { label: '向量化', ok: false, evidence: 'Embedding 提供商连续返回 429（限流）' },
      { label: '模型配置', ok: true, evidence: '索引模型可用，连通性测试正常' },
    ],
    conclusion: '文件本身没问题，是向量化时提供商限流。等待几分钟后从失败步骤重试即可。',
    steps: [{ title: '从失败步骤重试构建', desc: '不会重复解析和切块，只重新向量化。', action: { label: '查看构建任务', kind: 'goto', to: '/observability?view=knowledge' } }],
    verify: { setName: '构建成功即视为修复', cases: 0 },
    learn: '构建失败时先看「卡在哪个阶段」。解析阶段失败多半是文件问题（扫描件、加密）；向量化阶段失败多半是模型限流或额度不足。',
  },
];

/* ---------------- 处理进度（跨页面保留：处理步骤会跳到知识库、应用等页面） ---------------- */

export interface IssueProgress { status: IssueStatus; doneSteps: number[]; verified: boolean }
const PROGRESS_KEY = 'zhishu-issue-progress-v1';

export function readIssueProgress(): Record<string, IssueProgress> {
  try { return JSON.parse(window.localStorage.getItem(PROGRESS_KEY) ?? '{}') as Record<string, IssueProgress>; } catch { return {}; }
}

export function saveIssueProgress(id: string, patch: Partial<IssueProgress>) {
  const all = readIssueProgress();
  const base = ISSUES.find((item) => item.id === id);
  const defaults: IssueProgress = { status: base?.status ?? 'todo', doneSteps: [], verified: false };
  all[id] = Object.assign(defaults, all[id], patch);
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  return all[id];
}

export function issuesWithProgress(): Array<Issue & { doneSteps: number[]; verified: boolean }> {
  const progress = readIssueProgress();
  return ISSUES.map((item) => Object.assign({ ...item, doneSteps: [] as number[], verified: false }, progress[item.id]));
}

export const STATUS_META: Record<IssueStatus, { name: string; tone: string }> = {
  todo: { name: '待处理', tone: 'red' },
  doing: { name: '处理中', tone: 'blue' },
  verifying: { name: '待验证', tone: 'orange' },
  resolved: { name: '已解决', tone: 'green' },
};

export const SEVERITY_META: Record<Severity, { name: string; tone: string }> = {
  high: { name: '高', tone: 'red' },
  medium: { name: '中', tone: 'orange' },
  low: { name: '低', tone: '' },
};

/* ---------------- 每日巡检 ---------------- */

export const DAILY_CHECKLIST = [
  { id: 'd1', title: '处理「高」影响的待办问题', desc: '高影响问题当天必须有人认领', view: 'inbox' },
  { id: 'd2', title: '看回答质量有没有指标偏离正常范围', desc: '偏离的指标会标黄，点开看原因', view: 'quality' },
  { id: 'd3', title: '检查最近 3 天发布的版本', desc: '新版本比旧版本差就回滚', view: 'releases' },
  { id: 'd4', title: '确认知识构建没有失败任务', desc: '失败的文件等于没导入', view: 'knowledge' },
] as const;

/* ---------------- 回答质量 ---------------- */

export interface QualityMetric {
  key: string;
  name: string;
  value: string;
  normal: string;
  status: 'ok' | 'warn';
  trend: number[];
  explain: string;
  ifBad: string;
  issueId?: string;
}

export const QUALITY_METRICS: QualityMetric[] = [
  { key: 'refuse', name: '无依据拒答率', value: '7.8%', normal: '< 5%', status: 'warn', trend: [4.1, 4.4, 5.0, 5.9, 6.8, 7.8], explain: '找不到资料而拒答的比例。拒答本身是正确的，但比例高说明资料不全或检索没找到。', ifBad: '看下方「知识缺口」，按问题补资料或调检索', issueId: 'i-recall-warranty' },
  { key: 'handoff', name: '转人工率', value: '6.3%', normal: '< 10%', status: 'ok', trend: [8.4, 7.9, 7.1, 6.8, 6.5, 6.3], explain: '需要人工接手的比例。客服场景 5–10% 属正常。', ifBad: '突然升高时，看是否某类问题集中转人工' },
  { key: 'dislike', name: '差评率', value: '4.1%', normal: '< 5%', status: 'ok', trend: [3.2, 3.5, 3.4, 3.9, 4.0, 4.1], explain: '用户点踩的比例。需要结合差评原文看是“答错”还是“答不上”。', ifBad: '把差评对话回流为 Bad Case' },
  { key: 'citation', name: '引用率', value: '82%', normal: '> 90%', status: 'warn', trend: [93, 92, 90, 87, 84, 82], explain: '回答带资料引用的比例。知识类应用低于 90% 说明有回答没依据资料。', ifBad: '开启「回答必须附引用」，排查越权回答', issueId: 'i-promise' },
  { key: 'hit', name: '检索命中率', value: '88.9%', normal: '> 85%', status: 'ok', trend: [90.2, 89.8, 89.5, 89.4, 89.1, 88.9], explain: '检索最高分超过阈值的比例。偏低说明资料不全、切块不合理或阈值过高。', ifBad: '在检索测试里用真实问题排查' },
];

export const KNOWLEDGE_GAPS = [
  { topic: '电池更换价格', count: 37, samples: ['换一块电池多少钱？', 'ES-200 电池更换费用', '过保了换电池要多少钱'], kb: '售后服务政策', kind: '资料缺失', issueId: 'i-gap-battery' },
  { topic: '延保政策', count: 22, samples: ['黑卡会员有延保吗？', '延保过期了还能续吗'], kb: '售后服务政策', kind: '有资料没检索到', issueId: 'i-recall-warranty' },
  { topic: '以旧换新补贴', count: 14, samples: ['旧机能抵多少钱', '以旧换新怎么参加'], kb: '营销活动', kind: '资料缺失' },
  { topic: '发票抬头修改', count: 8, samples: ['发票抬头开错了能改吗'], kb: '常见问题', kind: '有资料没检索到' },
];

/* ---------------- 发布监控 ---------------- */

export interface ReleaseMetric { name: string; before: string; after: string; worse: boolean; changed: boolean }
export interface Release {
  id: string;
  app: string;
  from: string;
  to: string;
  publishedAt: string;
  hours: number;
  runs: number;
  verdict: 'ok' | 'warn' | 'bad';
  summary: string;
  notes: string;
  metrics: ReleaseMetric[];
  issueId?: string;
}

export const RELEASES: Release[] = [
  {
    id: 'r1', app: '智能客服助手', from: 'v11', to: 'v12', publishedAt: '10-31 10:00', hours: 26, runs: 4210, verdict: 'bad', notes: '新增主动安抚话术；接入延保知识库',
    summary: '差评率和引用率明显变差，并出现越权承诺赔偿。建议先回滚到 v11，修复后重新发布。', issueId: 'i-promise',
    metrics: [
      { name: '成功率', before: '99.1%', after: '99.0%', worse: false, changed: false },
      { name: '差评率', before: '2.9%', after: '4.6%', worse: true, changed: true },
      { name: '引用率', before: '92%', after: '81%', worse: true, changed: true },
      { name: '转人工率', before: '6.8%', after: '6.1%', worse: false, changed: true },
      { name: 'P95 延迟', before: '3.9s', after: '4.1s', worse: false, changed: false },
      { name: '单次费用', before: '¥0.019', after: '¥0.021', worse: false, changed: false },
    ],
  },
  {
    id: 'r2', app: '制度问答助手', from: 'v7', to: 'v8', publishedAt: '10-30 18:20', hours: 42, runs: 1860, verdict: 'ok', notes: '更新 2026 版差旅制度',
    summary: '各项指标与旧版本持平或更好，可以继续观察。',
    metrics: [
      { name: '成功率', before: '99.4%', after: '99.6%', worse: false, changed: false },
      { name: '差评率', before: '3.1%', after: '2.4%', worse: false, changed: true },
      { name: '引用率', before: '96%', after: '97%', worse: false, changed: false },
      { name: 'P95 延迟', before: '2.1s', after: '2.0s', worse: false, changed: false },
    ],
  },
  {
    id: 'r3', app: '行业研究报告撰写', from: 'v4', to: 'v5', publishedAt: '10-27 15:00', hours: 116, runs: 132, verdict: 'warn', notes: '增加联网搜索并发',
    summary: '失败率上升、单次费用 +35%，主要来自联网搜索限流。可先不回滚，按「联网搜索限流」问题处理。', issueId: 'i-tool-search',
    metrics: [
      { name: '成功率', before: '97.9%', after: '93.2%', worse: true, changed: true },
      { name: '差评率', before: '5.0%', after: '5.3%', worse: false, changed: false },
      { name: 'P95 延迟', before: '52s', after: '68s', worse: true, changed: true },
      { name: '单次费用', before: '¥0.95', after: '¥1.28', worse: true, changed: true },
    ],
  },
];

/* ---------------- 告警 ---------------- */

export const ALERT_TEMPLATES = [
  { id: 'al1', name: '运行失败率过高', condition: '最近 1 小时失败率 > 5%', recommended: true, enabled: true, channel: '站内 + 飞书', lastFired: '10-28 09:58' },
  { id: 'al2', name: '差评率上升', condition: '今日差评率比上周同日高 50%', recommended: true, enabled: true, channel: '站内', lastFired: '10-31 16:20' },
  { id: 'al3', name: '新版本质量下降', condition: '发布后 24 小时差评率或失败率高于旧版本', recommended: true, enabled: true, channel: '站内 + 飞书', lastFired: '11-01 10:00' },
  { id: 'al4', name: '响应变慢', condition: 'P95 延迟 > 8 秒，持续 15 分钟', recommended: true, enabled: false, channel: '站内', lastFired: '—' },
  { id: 'al5', name: '日费用超预算', condition: '当日费用 > 预算的 80%', recommended: true, enabled: false, channel: '站内 + 邮件', lastFired: '—' },
  { id: 'al6', name: '知识构建失败', condition: '任一构建任务失败', recommended: false, enabled: true, channel: '站内', lastFired: '10-28 09:42' },
];

/* ---------------- Trace 诊断解读 ---------------- */

export interface TraceDiagnosis {
  tone: 'ok' | 'warn' | 'bad' | 'info';
  summary: string;
  problemSpanId?: string;
  issueId?: string;
  retrieval?: { threshold: number; candidates: Array<{ source: string; score: number; used: boolean }> };
}

export const TRACE_DIAGNOSES: Record<string, TraceDiagnosis> = {
  tr_8f2a1c90: { tone: 'ok', summary: '运行正常：识别为订单查询，工具调用成功，回答包含物流位置与预计送达时间。' },
  tr_9bc40271: { tone: 'warn', summary: '回答成功但有隐患：第 2 步「竞品报价边界」Skill 超时（2 秒），回答靠主提示词兜底。Skill 持续超时会让报价边界失效。', problemSpanId: 'sp_12', retrieval: { threshold: 0.35, candidates: [{ source: '销售政策.md · 报价原则', score: 0.71, used: true }, { source: '销售政策.md · 竞品话术', score: 0.64, used: true }, { source: '产品手册 · 价格说明', score: 0.33, used: false }, { source: 'FAQ · 优惠活动', score: 0.29, used: false }] } },
  tr_04d7be35: { tone: 'bad', summary: '问题出在第 3 步「联网搜索」：提供商限流（HTTP 429），重试 2 次仍失败；同时上下文占用 98.8% 已被截断。', problemSpanId: 'sp_23', issueId: 'i-tool-search' },
  tr_7a011f20: { tone: 'info', summary: '仍在运行：已完成 18 / 26 个条款的风险判断，目前没有异常。' },
  tr_b7c2038a: { tone: 'ok', summary: '运行正常：检索到 3 个相关分块（最高分 0.82），回答附带制度引用。', retrieval: { threshold: 0.35, candidates: [{ source: '差旅管理制度 · 4.2 住宿标准', score: 0.82, used: true }, { source: '差旅管理制度 · 4.1 城市分级', score: 0.76, used: true }, { source: '差旅管理制度 · 附表 1', score: 0.58, used: true }, { source: '报销流程 · 发票要求', score: 0.31, used: false }, { source: '出差审批 · 申请流程', score: 0.24, used: false }] } },
};
