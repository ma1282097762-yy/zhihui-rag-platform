<div align="center">
  <img src="docs/brand/zhihui-mark.svg" width="88" height="88" alt="知汇标志" />
  <h1>知汇 · RAG 应用中台</h1>
  <p>从企业文档到知识问答，覆盖检索、应用调试、评测与运行观测。</p>
</div>

## 项目介绍

知汇面向企业知识问答与 AI 应用交付，将文档整理、检索调试、应用发布和运行分析放在同一个工作台。使用者可以从一份文档开始，调整分块并测试召回，再配置模型与提示词，验证问答效果。

项目的重点是让知识应用的交付过程可检查、可迭代。评测用例可从运行案例中沉淀，运行记录展示引用、耗时和费用估算，帮助定位回答质量问题。

## 核心功能

- **知识库管理**　导入文档，预览与调整分块，测试全文、语义和混合检索。
- **应用工作台**　配置模型、提示词及知识库，调试草稿并管理发布版本。
- **质量评测**　维护评测集，将运行案例回流为用例，使用评测结果辅助发布。
- **运行观测**　查看运行状态、延迟、调用 Trace 和费用估算。费用估算需要配置模型单价。
- **账号设置**　登录后可自行修改邮箱和密码。

## 技术栈

前端使用 React、TypeScript 和 Vite，后端使用 FastAPI、SQLAlchemy。支持本地 SQLite，也提供 Docker Compose 开发环境。

## 本地运行

准备 Node.js、Python 3.11–3.13。复制 `.env.example` 为 `.env`，根据本地环境配置数据库和模型服务。开发环境初始登录信息见示例配置，使用前请修改。

```sh
npm install
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
cd ..
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

另开终端在项目根目录运行 `npm run dev`，访问 http://127.0.0.1:4173 。模型对话、语义检索等功能需要配置相应服务。接口文档位于 http://127.0.0.1:8000/docs 。

## 项目来源与维护

知汇基于已有 RAG 平台源码进行本地适配，保留原始提交历史。项目维护者负责知汇的品牌调整、运行环境配置、账号设置与前后端联调。基础实现的来源记录保留在仓库历史及原始项目资料中。

上游源码的再发布许可需由权利方确认。

## 测试

```sh
npm test
npm run build
cd backend
python -m pytest
```

部分集成测试需要额外的数据库和服务环境。
