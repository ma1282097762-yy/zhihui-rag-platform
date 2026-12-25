<div align="center">
  <img src="docs/brand/zhihui-mark.svg" width="88" height="88" alt="知汇标志" />
  <h1>知汇 · RAG 应用中台</h1>
  <p>从企业文档到知识问答，覆盖检索、应用调试、评测与运行观测。</p>
</div>

知汇是面向企业知识问答与 AI 应用交付的工作台。导入文档后可以预览分块、测试召回，配置模型和提示词，调试并发布应用。评测与运行记录帮助团队追踪回答质量和调用费用。

## 功能

- **知识库**　导入文档、调整分块，测试全文、语义和混合检索。
- **应用工作台**　配置模型、提示词与知识库，调试草稿并管理发布版本。
- **评测**　维护评测集，将运行案例回流为用例，使用评测结果辅助发布。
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

## 贡献者

[**@ma1282097762-yy**](https://github.com/ma1282097762-yy) · 项目维护与本地适配

项目维护与本地适配由 [@ma1282097762-yy](https://github.com/ma1282097762-yy) 完成，包括知汇品牌调整、运行环境适配、账号设置功能及前后端联调。

## 来源与致谢

知汇基于 [chusimin/zhishu-rag-platform](https://github.com/chusimin/zhishu-rag-platform) 的前后端源码演进。感谢上游作者提供知识库、应用编排、评测和运行观测的基础实现。本仓库保留 Fork 关系与上游提交历史，原项目资料见 [UPSTREAM_README.md](UPSTREAM_README.md)。

上游源码的再发布许可需由权利方确认。各项贡献以 GitHub 提交记录为准。

## 测试

```sh
npm test
npm run build
cd backend
python -m pytest
```

部分集成测试需要额外的数据库和服务环境。
