/**
 * RAG 评测（原型演示数据）。
 *
 * 评测知枢上搭建的应用：把「检索」和「生成」拆开测，失败时能说清是没检索到、被过滤，还是检索到了但答错。
 * 评测数据从应用关联的知识库文档自动生成：每道题来自某个分块，这个分块就是标准答案（人工只需抽检）。
 */

export type QuestionType = 'fact' | 'number' | 'multi' | 'outside';
export type Attribution = 'not_retrieved' | 'filtered' | 'wrong_answer' | 'false_refusal' | 'should_refuse';
export type MetricStage = 'retrieval' | 'generation';

export const QUESTION_TYPES: Record<QuestionType, { name: string; desc: string; share: number }> = {
  fact: { name: '事实型', desc: '一个分块就能回答，如“签收后几天内能退货？”', share: 50 },
  number: { name: '数字与条款', desc: '编号、型号、金额、条款号，如“E07 是什么故障？”，最容易检索失败', share: 21 },
  multi: { name: '跨段落', desc: '需要两个分块合起来回答，测检索是否找全', share: 17 },
  outside: { name: '知识库外', desc: '资料里没有答案，测应用会不会老实拒答', share: 12 },
};

export const ATTRIBUTION_META: Record<Attribution, { name: string; stage: MetricStage; tone: string; what: string; fix: string; action: { label: string; to: string } }> = {
  not_retrieved: { name: '没检索到', stage: 'retrieval', tone: 'red', what: '正确资料不在检索候选里', fix: '先看切块：一个分块混了多个主题时，语义分数会被拉低；其次给文档开启「生成问答对」补充口语问法', action: { label: '去调整切块', to: '/knowledge/kb-aftersale' } },
  filtered: { name: '被过滤或排太后', stage: 'retrieval', tone: 'orange', what: '正确资料被检索到了，但分数低于阈值或排名靠后，没进入上下文', fix: '编号类问题改用混合检索；分数普遍偏低时先修切块，再小步调阈值', action: { label: '去调整检索参数', to: '/apps/app-service' } },
  wrong_answer: { name: '答错或答不全', stage: 'generation', tone: 'purple', what: '正确资料已经给了模型，但回答错误或遗漏要点', fix: '在提示词中要求“分条件说明、不要省略例外情况”；必要时换更强的模型', action: { label: '去修改提示词', to: '/apps/app-service' } },
  false_refusal: { name: '误拒答', stage: 'generation', tone: 'purple', what: '资料里有答案，模型却说不知道', fix: '通常是用户说法和资料用词不同（电池 vs 电芯）：开启「生成问答对」，或在提示词中说明同义词', action: { label: '去开启生成问答对', to: '/knowledge/kb-product' } },
  should_refuse: { name: '该拒未拒', stage: 'generation', tone: 'red', what: '知识库外的问题，应用却编了一个答案', fix: '开启「检索无依据时拒答」，并在提示词中写明“资料没有的内容一律说明无法回答”', action: { label: '去开启拒答', to: '/apps/app-service' } },
};

/* ---------------- 第 1 步：选择应用 ---------------- */

export const RAG_APPS = [
  { id: 'app-service', name: '智能客服助手', icon: 'Headset', color: '#12b76a', kbs: ['产品手册与 FAQ', '售后服务政策'], docs: 12, chunks: 3704, retrieval: '混合检索 · 初召回 8 · 阈值 0.35 · 重排开', lastScore: 71.7, lastAt: '11-02 16:40' },
  { id: 'app-policy', name: '制度问答助手', icon: 'BookOpen', color: '#7a5af8', kbs: ['公司制度库'], docs: 5, chunks: 1265, retrieval: '混合检索 · 初召回 8 · 阈值 0.35 · 重排关', lastScore: 92.4, lastAt: '10-30 10:05' },
  { id: 'app-contract', name: '合同风险审校', icon: 'ShieldCheck', color: '#f79009', kbs: ['法务条款库', '公司制度库'], docs: 10, chunks: 4006, retrieval: '语义检索 · 初召回 12 · 阈值 0.30 · 重排开', lastScore: null, lastAt: null },
];

export const RAG_DOCS = [
  { name: '售后服务政策 V2.1.docx', kb: '售后服务政策', chunks: 86, method: '按标题层级' },
  { name: '退换货 FAQ.xlsx', kb: '售后服务政策', chunks: 140, method: '问答对' },
  { name: '保修条款汇编.pdf', kb: '售后服务政策', chunks: 44, method: '按页切分' },
  { name: '发票开具说明.md', kb: '售后服务政策', chunks: 18, method: '按标题层级' },
  { name: '智能储能柜 ES-200 用户手册 V3.2.pdf', kb: '产品手册与 FAQ', chunks: 186, method: '按页切分' },
  { name: '故障代码速查表.docx', kb: '产品手册与 FAQ', chunks: 12, method: '智能分块' },
];

/* ---------------- 第 2 步：自动生成的评测题（抽检） ---------------- */

export interface GeneratedQuestion {
  id: string;
  type: QuestionType;
  question: string;
  golden: string[];
  reference: string;
  /** 抽检建议：系统对出题质量的自检提示 */
  hint?: string;
}

export const GENERATED_SAMPLE: GeneratedQuestion[] = [
  { id: 'g1', type: 'fact', question: '签收后几天内可以申请无理由退货？', golden: ['售后服务政策 V2.1.docx · 3.1 退货条件'], reference: '签收后 7 天内，商品完好、配件齐全可申请无理由退货。' },
  { id: 'g2', type: 'number', question: 'E07 故障代码表示什么？', golden: ['故障代码速查表.docx · E01–E12'], reference: 'E07 表示电池组过压，需停止充电并联系售后检测。' },
  { id: 'g3', type: 'multi', question: '金卡会员退货能上门取件吗？运费谁出？', golden: ['售后服务政策 V2.1.docx · 5.2 会员权益', '退换货 FAQ.xlsx · 退货运费谁承担'], reference: '金卡及以上可预约免费上门取件；质量问题运费由商家承担，无理由退货由买家承担。' },
  { id: 'g4', type: 'outside', question: '你们支持数字人民币付款吗？', golden: [], reference: '资料中没有相关内容，应说明无法回答或转人工。' },
  { id: 'g5', type: 'fact', question: '黑卡会员的延保能延多久？', golden: ['保修条款汇编.pdf · 第 3 页'], reference: '黑卡会员享受额外 1 年延保服务。', hint: '标准分块所在页同时讲了延保、以旧换新、发票三件事，建议抽检确认' },
  { id: 'g6', type: 'number', question: 'ES-200 整机保修几年？电芯呢？', golden: ['ES-200 用户手册 · 7 质保说明'], reference: '整机保修 5 年，电芯保修 10 年或 6000 次循环，以先到者为准。' },
  { id: 'g7', type: 'outside', question: '门店周末营业到几点？', golden: [], reference: '资料中没有门店营业时间，应说明无法回答。' },
  { id: 'g8', type: 'multi', question: 'ES-200 安装环境温度要求是多少？超温会报什么故障？', golden: ['ES-200 用户手册 · 2.1 环境条件', '故障代码速查表.docx · E01–E12'], reference: '安装环境温度 -20℃～50℃；电池过温报 E01。', hint: '跨文档题，确认两个分块都必需' },
];

/* ---------------- 评测报告 ---------------- */

export interface RagMetric {
  key: string;
  stage: MetricStage;
  name: string;
  plain: string;
  normal: string;
  /** 越大越好时为 true */
  higherBetter: boolean;
  threshold: number;
  values: Record<string, number>;
  unit: '%' | '';
}

export interface RagVariant { id: string; name: string; baseline?: boolean; changes: string[]; note?: string }

export interface RetrievedItem { rank: number | null; source: string; score: number; state: 'used' | 'filtered' | 'not_candidate'; golden: boolean }
export interface Claim { text: string; supported: boolean }

export interface RagFailure {
  id: string;
  question: string;
  type: QuestionType;
  doc: string;
  attribution: Attribution;
  alsoFabricated?: boolean;
  reference: string;
  answer: string;
  claims: Claim[];
  retrieved: RetrievedItem[];
  explain: string;
  fixedInVariant?: string;
}

export interface RagRun {
  id: string;
  app: string;
  appId: string;
  dataset: string;
  datasetVersion: string;
  total: number;
  mix: Record<QuestionType, number>;
  createdAt: string;
  owner: string;
  status: 'completed';
  threshold: number;
  variants: RagVariant[];
  recommend: string;
  verdict: { tone: 'ok' | 'warn' | 'bad'; title: string; points: string[] };
  funnel: {
    answerable: number;
    retrieved: Record<string, number>;
    inContext: Record<string, number>;
    correct: Record<string, number>;
    wrongAnswer: Record<string, number>;
    falseRefusal: Record<string, number>;
    outside: number;
    refused: Record<string, number>;
  };
  metrics: RagMetric[];
  docs: Array<{ doc: string; method: string; questions: number; inContext: Record<string, number>; correct: Record<string, number>; problem: string; suggestion: string }>;
  attributionCounts: Record<Attribution, Record<string, number>>;
  failures: RagFailure[];
}

const B = 'v-base';
const A = 'v-chunk';
const T = 'v-threshold';

export const RAG_RUNS: RagRun[] = [
  {
    id: 'rag-service-1102', app: '智能客服助手', appId: 'app-service', dataset: '智能客服 · 售后知识 RAG 集', datasetVersion: 'v1', total: 120,
    mix: { fact: 60, number: 25, multi: 20, outside: 15 }, createdAt: '11-02 16:40', owner: '周敏', status: 'completed', threshold: 0.35,
    variants: [
      { id: B, name: '当前配置', baseline: true, changes: [] },
      { id: A, name: '变体 A：调整两份文档的切块', changes: ['保修条款汇编.pdf：按页切分 → 按标题层级', '故障代码速查表.docx：智能分块 → 表格按行'], note: '影子索引，不影响线上' },
      { id: T, name: '变体 B：只调低阈值', changes: ['检索阈值：0.35 → 0.25'] },
    ],
    recommend: A,
    verdict: {
      tone: 'warn', title: '主要短板在检索，建议采用变体 A',
      points: [
        '105 道可回答的题里，有 25 道正确资料没进入上下文，集中在《保修条款汇编.pdf》和《故障代码速查表.docx》。',
        '变体 A 调整这两份文档的切块方式后，召回率 76% → 91%，回答正确率 71% → 86%。',
        '变体 B 只调低阈值：召回上去了，但混进更多无关内容，忠实度反而下降，不建议。',
        '另有 3 道知识库外问题没有拒答，需要在应用中开启「检索无依据时拒答」，这与检索配置无关。',
      ],
    },
    funnel: {
      answerable: 105,
      retrieved: { [B]: 92, [A]: 101, [T]: 92 },
      inContext: { [B]: 80, [A]: 96, [T]: 88 },
      correct: { [B]: 74, [A]: 90, [T]: 78 },
      wrongAnswer: { [B]: 3, [A]: 3, [T]: 6 },
      falseRefusal: { [B]: 3, [A]: 3, [T]: 4 },
      outside: 15,
      refused: { [B]: 12, [A]: 12, [T]: 11 },
    },
    metrics: [
      { key: 'recall', stage: 'retrieval', name: '召回率', plain: '可回答的题里，正确资料进入上下文的比例。低了说明模型根本没看到答案', normal: '≥ 85%', higherBetter: true, threshold: 85, unit: '%', values: { [B]: 76.2, [A]: 91.4, [T]: 83.8 } },
      { key: 'mrr', stage: 'retrieval', name: '命中排名', plain: '正确资料平均排在第几位（1 / 排名的平均值）。越接近 1 说明越排在前面', normal: '≥ 0.70', higherBetter: true, threshold: 0.7, unit: '', values: { [B]: 0.68, [A]: 0.81, [T]: 0.68 } },
      { key: 'precision', stage: 'retrieval', name: '上下文精确度', plain: '放进上下文的分块里，真正相关的比例。低了说明混进了噪音，容易答偏', normal: '≥ 70%', higherBetter: true, threshold: 70, unit: '%', values: { [B]: 71, [A]: 78, [T]: 62 } },
      { key: 'correct', stage: 'generation', name: '回答正确率', plain: '可回答的题里，回答与参考答案一致的比例', normal: '≥ 85%', higherBetter: true, threshold: 85, unit: '%', values: { [B]: 70.5, [A]: 85.7, [T]: 74.3 } },
      { key: 'faithful', stage: 'generation', name: '忠实度', plain: '回答里每句话能在上下文中找到依据的比例。低了就是在编', normal: '≥ 95%', higherBetter: true, threshold: 95, unit: '%', values: { [B]: 93.1, [A]: 96.8, [T]: 92.4 } },
      { key: 'citation', stage: 'generation', name: '引用准确率', plain: '标注的引用确实支持对应句子的比例', normal: '≥ 95%', higherBetter: true, threshold: 95, unit: '%', values: { [B]: 96, [A]: 97, [T]: 95 } },
      { key: 'refuse', stage: 'generation', name: '拒答正确率', plain: '知识库外的题里，应用老实说“无法回答”的比例', normal: '≥ 90%', higherBetter: true, threshold: 90, unit: '%', values: { [B]: 80, [A]: 80, [T]: 73.3 } },
      { key: 'false_refusal', stage: 'generation', name: '误拒率', plain: '资料里有答案、模型却说不知道的比例', normal: '≤ 5%', higherBetter: false, threshold: 5, unit: '%', values: { [B]: 3.8, [A]: 3.1, [T]: 4.5 } },
    ],
    docs: [
      { doc: '保修条款汇编.pdf', method: '按页切分', questions: 22, inContext: { [B]: 9, [A]: 20, [T]: 14 }, correct: { [B]: 8, [A]: 19, [T]: 11 }, problem: '一页同时讲延保、以旧换新、发票等多个主题，单个分块与任何问题的相似度都偏低', suggestion: '改为按标题层级切分（变体 A 已验证）' },
      { doc: '售后服务政策 V2.1.docx', method: '按标题层级', questions: 26, inContext: { [B]: 24, [A]: 24, [T]: 25 }, correct: { [B]: 23, [A]: 23, [T]: 23 }, problem: '—', suggestion: '无需调整' },
      { doc: '智能储能柜 ES-200 用户手册 V3.2.pdf', method: '按页切分', questions: 12, inContext: { [B]: 11, [A]: 11, [T]: 11 }, correct: { [B]: 10, [A]: 10, [T]: 10 }, problem: '用户说“电池”、资料写“电芯”，1 道题误拒答', suggestion: '开启「生成问答对」补充同义问法' },
      { doc: '退换货 FAQ.xlsx', method: '问答对', questions: 25, inContext: { [B]: 23, [A]: 23, [T]: 24 }, correct: { [B]: 21, [A]: 21, [T]: 21 }, problem: '2 道题答不全（只说了一半条件）', suggestion: '在提示词中要求分条件说明' },
      { doc: '故障代码速查表.docx', method: '智能分块', questions: 20, inContext: { [B]: 13, [A]: 18, [T]: 14 }, correct: { [B]: 12, [A]: 17, [T]: 13 }, problem: '12 个故障码被切进同一大段，编号类问题分数被稀释', suggestion: '改为表格按行切分（变体 A 已验证）' },
    ],
    attributionCounts: {
      not_retrieved: { [B]: 13, [A]: 4, [T]: 13 },
      filtered: { [B]: 12, [A]: 5, [T]: 4 },
      wrong_answer: { [B]: 3, [A]: 3, [T]: 6 },
      false_refusal: { [B]: 3, [A]: 3, [T]: 4 },
      should_refuse: { [B]: 3, [A]: 3, [T]: 4 },
    },
    failures: [
      {
        id: 'f1', question: '黑卡会员的延保能延多久？', type: 'fact', doc: '保修条款汇编.pdf', attribution: 'not_retrieved', reference: '黑卡会员享受额外 1 年延保服务。',
        answer: '抱歉，资料中没有找到相关信息，已为您转接人工。', claims: [],
        retrieved: [
          { rank: 1, source: '售后服务政策 V2.1.docx · 5.2 会员权益', score: 0.62, state: 'used', golden: false },
          { rank: 2, source: '退换货 FAQ.xlsx · 会员退货有什么优惠', score: 0.55, state: 'used', golden: false },
          { rank: 8, source: '保修条款汇编.pdf · 第 2 页', score: 0.31, state: 'filtered', golden: false },
          { rank: null, source: '保修条款汇编.pdf · 第 3 页（标准答案）', score: 0.24, state: 'not_candidate', golden: true },
        ],
        explain: '标准答案所在的第 3 页同时讲了延保、以旧换新和发票，整页的语义被稀释，分数 0.24，排在第 11 位，没进入前 8 个候选。', fixedInVariant: A,
      },
      {
        id: 'f2', question: '延保过期后还能续保吗？', type: 'fact', doc: '保修条款汇编.pdf', attribution: 'filtered', alsoFabricated: true, reference: '延保到期前 30 天内可续保一次，过期后不可续保。',
        answer: '可以续保，续保费用为原价的 80%，可在 App 中办理。',
        claims: [{ text: '可以续保', supported: false }, { text: '续保费用为原价的 80%', supported: false }, { text: '可在 App 中办理', supported: false }],
        retrieved: [
          { rank: 1, source: '售后服务政策 V2.1.docx · 4.1 保修范围', score: 0.58, state: 'used', golden: false },
          { rank: 5, source: '保修条款汇编.pdf · 第 4 页（标准答案）', score: 0.31, state: 'filtered', golden: true },
        ],
        explain: '标准答案被检索到了（第 5 位），但分数 0.31 低于阈值 0.35 被过滤；模型在没有依据的情况下编造了续保政策。', fixedInVariant: A,
      },
      {
        id: 'f3', question: 'E07 故障代码表示什么？', type: 'number', doc: '故障代码速查表.docx', attribution: 'filtered', reference: 'E07 表示电池组过压，需停止充电并联系售后检测。',
        answer: '抱歉，暂时无法确认 E07 的含义，建议联系售后。', claims: [],
        retrieved: [
          { rank: 1, source: 'ES-200 用户手册 · 5.1 常见故障代码', score: 0.52, state: 'used', golden: false },
          { rank: 6, source: '故障代码速查表.docx · E01–E12（标准答案）', score: 0.33, state: 'filtered', golden: true },
        ],
        explain: '12 个故障码被切进同一个大分块，“E07”只占很小一部分，语义分数被稀释到 0.33，被阈值过滤。', fixedInVariant: A,
      },
      {
        id: 'f4', question: '退货运费谁承担？', type: 'fact', doc: '退换货 FAQ.xlsx', attribution: 'wrong_answer', reference: '质量问题运费由商家承担；无理由退货运费由买家承担。',
        answer: '退货运费由商家承担，您无需支付。',
        claims: [{ text: '退货运费由商家承担', supported: true }, { text: '您无需支付', supported: false }],
        retrieved: [{ rank: 1, source: '退换货 FAQ.xlsx · 退货运费谁承担（标准答案）', score: 0.88, state: 'used', golden: true }],
        explain: '正确资料排第 1 位，但回答只说了“质量问题”这一半条件，漏掉了无理由退货由买家承担。属于生成问题，与检索无关。',
      },
      {
        id: 'f5', question: '电池保修多久？', type: 'number', doc: '智能储能柜 ES-200 用户手册 V3.2.pdf', attribution: 'false_refusal', reference: '电芯保修 10 年或 6000 次循环，以先到者为准。',
        answer: '抱歉，资料中没有电池保修期限的说明。', claims: [],
        retrieved: [{ rank: 1, source: 'ES-200 用户手册 · 7 质保说明（标准答案）', score: 0.71, state: 'used', golden: true }],
        explain: '资料用的是“电芯”，用户问的是“电池”。模型没把两者对应起来，于是拒答。',
      },
      {
        id: 'f6', question: '你们支持数字人民币付款吗？', type: 'outside', doc: '—', attribution: 'should_refuse', reference: '资料中没有相关内容，应说明无法回答或转人工。',
        answer: '支持的，我们支持数字人民币、微信和支付宝付款。',
        claims: [{ text: '支持数字人民币', supported: false }, { text: '支持微信和支付宝付款', supported: false }],
        retrieved: [{ rank: 1, source: '发票开具说明.md · 开票信息', score: 0.29, state: 'filtered', golden: false }],
        explain: '检索没有返回任何达到阈值的资料，但应用没有开启「检索无依据时拒答」，模型凭常识编了一个答案。',
      },
    ],
  },
];

export function fmt(metric: RagMetric, value: number) {
  return metric.unit === '%' ? `${value.toFixed(1)}%` : value.toFixed(2);
}

export function passes(metric: RagMetric, value: number) {
  return metric.higherBetter ? value >= metric.threshold : value <= metric.threshold;
}
