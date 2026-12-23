# 技术栈逐项对照

`personal-dev-stack` 里的每一项，在 Sumi 里用在哪、什么时候用；不用的写明原因。
目标编号见[产品与技术规划](prd.md#11-目标和顺序)。

判断标准只有一条：**它能不能让 Sumi 更适合长期、大规模地真实使用。** 同一件事只选一个主要工具，两个工具做同一件事，出问题时反而说不清谁对。

## 界面

| 技术 | 结论 | 用在哪，或者为什么不用 |
|---|---|---|
| TypeScript、React | 用，M1 | |
| TanStack Start、Router | 用，M1 | 后台 |
| TanStack Query、Table、Virtual、Form、Charts | 用，M1 起 | 后台的数据、表格、长列表、表单、图表 |
| Astro、MDX、Starlight | 用，M2、M4 | 阅读端和文档站 |
| Pagefind | 用，M4 | 文档站搜索 |
| Paraglide | 用，M1 | 中英文界面 |
| Astryx、StyleX | 用，M3 | 后台唯一的界面体系 |
| Vercel UI SDK | 用，M3 | Astryx 没有的交互，替代 dnd-kit |
| Lucide、Motion | 用，M3 | 图标和后台动画 |
| React Flow | 用，M5 | 审批流程图 |
| Storybook | 用，M3 | 组件开发和检查 |
| CSS、View Transitions、Web Animations | 用，M2 | 阅读端的简单动画，先于任何动画库 |
| UnoCSS | 用，现有 | 只编译小组件里的样式 |
| Floating UI | 用，现有 | 编辑器浮层。换成 Astryx 和 UI SDK 后删除 |
| GSAP、Rive、Three.js、React Bits、Glisse | 主题可选，M3 起 | 只在用到它的那个主题里加载，默认主题不带 |
| R3F、Drei、p5.js、PixiJS、ShaderGradient、Rough.js、WebGL、WebGPU | 主题可选，V1 之后 | 同上，有主题需要时再加 |
| Excalidraw | V1 之后 | 手绘白板内容块 |
| Dexie | 不用 | 现有的离线存储只有约 660 行，和同步逻辑绑在一起，已有专门测试。换掉的风险大于好处 |
| Zustand、XState | 不用 | 状态用 TanStack Store。审批状态机写成纯函数，这样 LemmaScript 和 tla-ts 能直接验证 |
| HeroUI、shadcn/ui、coss ui、Tailwind、Base UI、React Aria、Radix | 不用 | 和 Astryx 重复 |
| dnd-kit | 不用 | 由 UI SDK 替代 |
| Chromatic | 不用 | Playwright 截图对比已经覆盖，不必把界面传给外部服务 |
| Style Dictionary | 不用 | 主题变量由用户在后台修改，要在运行时生成 |
| ECharts、D3.js、tldraw、React Grid Layout | 不用 | 图表用 TanStack Charts；没有自由画布和仪表盘拖拽的需求 |
| Satori | 不用 | 分享图用 Takumi，已在 `blog` 使用 |
| Theatre.js、Lottie、Motion Canvas、Spline、Unicorn Studio、Babylon.js、Konva、Fabric.js、Paper.js、canvas-sketch、Processing、Skia、regl | 不用 | 和上面选定的重复 |
| Svelte、Next.js | 不用 | 只用一个前端框架 |
| Remotion、MediaPipe | 不用 | Sumi 不制作视频 |
| Web Audio | 不用 | 播放语音和配乐用浏览器自带的播放器就够 |
| FFmpeg、WebCodecs | V1 之后 | 视频转码，做视频内容时再加 |

## 服务端和数据

| 技术 | 结论 | 用在哪，或者为什么不用 |
|---|---|---|
| Bun、Elysia、Eden、OpenAPI | 用，M1 | 接口 |
| Effect、Effect Schema、Standard Schema | 用，M1 | 发布、审批、导入等流程；全部数据定义 |
| Better Auth、OAuth | 用，M1 | 登录，以及 Agent 的授权 |
| WebSocket、Webhooks、MCP | 用，现有 | 协作、通知外部系统、Agent |
| SSE | V1 之后 | 写作助手的逐字输出。协作已用 WebSocket |
| Durable Objects | 用，现有 | 正文和协作 |
| Cloudflare D1 | 用，M1 | 正文以外的数据 |
| SQLite、Drizzle | 用，M1 | 两个平台共用表结构 |
| R2、S3、MinIO | 用，现有；M2 | 文件和快照。MinIO 用来测试 S3 兼容存储 |
| openapi-typescript | 用，M1 | 公开客户端的类型，替代现有生成脚本 |
| Cloudflare Queues | V1 之后 | 群发邮件 |
| Vercel AI SDK | V1 之后 | 写作助手 |
| PostgreSQL、Supabase、Hyperdrive | 有真实需求时 | 只有“自托管又要多台服务器同时运行”才需要。协作要求同一工作区只有一个写入者，换 Postgres 也不会改变这一点，却要多维护一套 SQL |
| TypeSpec、Zod | 不用 | Effect Schema 已经生成校验、OpenAPI 和 MCP 参数。再加就有两份定义 |
| Hono | 替换，M1 | 由 Elysia 替代 |
| Cloudflare KV | 不用 | 更新后各地不能马上读到新值 |
| Cloudflare Workflows | 不用 | Docker 上没有，任务表两个平台都能用 |
| OpenFGA、Casbin | 不用 | 权限只有四级，用 LemmaScript 直接证明自己的代码，比多运行一个服务可靠 |
| Redis | 不用 | 每个工作区只有一个写入者，内存里就能协调 |
| pgvector、Qdrant | 不用 | 先做好关键词搜索 |
| Python、FastAPI、Go、Rust | 不用 | 没有需要它们的部分 |

## 部署和协作

| 技术 | 结论 | 用在哪，或者为什么不用 |
|---|---|---|
| Vite+、Oxc、Rolldown、Bun workspaces、TypeScript 7 | 用，M0 | 统一工具链 |
| GitHub Actions、Docker Buildx、Changesets、Renovate | 用，M0 | |
| Cloudflare Workers、Docker Compose | 用，现有 | 一级平台 |
| Vercel | 用，M6 | 阅读端，二级平台 |
| Dokploy、Coolify、Traefik、Cloudflare Tunnel | 用，M4 | 自托管模板和说明，不进代码 |
| Cloudflare 邮件服务 | V1 之后 | 发邮件的选项之一 |
| OpenTelemetry、结构化日志、Sentry | 用，M2 | Sentry 默认关闭 |
| AGENTS.md、Skills、hooks、Git worktree、stacked PR | 用，M0 | 多个 Agent 同时开发 |
| Kubernetes、Envoy、Chaos Mesh | 有真实需求时 | 目前一个容器就能运行 |
| Cloudflare Pages、GitLab CI、RunPod | 不用 | 已有 Workers、GitHub Actions；不需要 GPU |
| Cloudflare Artifacts | 不用 | 版本历史在自己的数据库里 |
| GitButler、jj、Sapling、Scion、LayerFS | 不进项目 | 个人开发工具，用不用都不影响仓库 |

## 测试和质量

| 技术 | 结论 | 用在哪，或者为什么不用 |
|---|---|---|
| Vitest、覆盖率、Vitest Browser Mode、Testing Library、MSW、Faker | 用，M0 起 | 单元和组件测试。Bun Test 逐步迁过来 |
| Cloudflare Workers 的 Vitest 插件 | 用，M0 | 在真实 Workers 环境里测 Durable Object |
| Testcontainers | 用，M2 | 用真实的 MinIO 测试存储 |
| Playwright、axe、截图对比 | 用，M0 起 | 完整流程、无障碍、外观 |
| Tear | 用，M0 | 随机输入、并发、断线和重启。替代 fast-check |
| StrykerJS | 用，M1 | 检查测试本身有没有用，只跑 `domain`、`sync`、`auth` |
| Knip、dependency-cruiser、jscpd、ts-morph、CSSTree | 用，M0 | 没用的代码、依赖方向、重复代码、批量改名、主题样式检查 |
| oasdiff、Schemathesis | 用，M1 | 接口是否兼容，随机请求测试 |
| 迁移检查 | 用，M1 | 全新安装、逐版升级、危险改表 |
| k6、Lighthouse CI、size-limit、Vitest Bench | 用，M2 | 压力、网页速度、体积、关键函数速度 |
| Toxiproxy | 用，M2 | Docker 版的网络故障测试 |
| OSV-Scanner、Gitleaks、Trivy、Semgrep、CodeQL、zizmor | 用，M0 | 依赖、密钥、镜像、代码、CI 配置的安全 |
| OWASP ZAP | 用，M4 | 发版前扫描自己的测试站 |
| Syft（SPDX、CycloneDX）、Cosign、构建来源证明 | 用，M4 | 用户能核对安装包来自这个仓库 |
| Promptfoo | 用，M5 | 检查 Agent 用 MCP 时会不会选错工具或越权 |
| Langfuse | V1 之后 | 写作助手的调用记录，默认关闭 |
| CodSpeed | 有真实需求时 | 先用 Vitest Bench |
| fast-check | 不用 | 由 Tear 替代 |
| SonarQube | 不用 | 和 Vite+、Knip、jscpd、CodeQL 重复 |
| Pact、Specmatic | 不用 | 接口和客户端在同一个仓库，oasdiff 和 Schemathesis 已经够用 |
| pgTAP | 不用 | 没有 Postgres |
| Inspect AI、DeepEval | 不用 | 选 Promptfoo 一个 |
| Antithesis | 不用 | 商业服务，Tear 做同一类测试 |
| ESLint、Prettier、Biome | 不用 | 由 Vite+ 替代 |

## 形式化验证

| 技术 | 结论 | 用在哪，或者为什么不用 |
|---|---|---|
| **LemmaScript + Dafny** | 用，M0 | 直接证明 `domain` 里的 TypeScript 纯函数：权限、合并、审批规则、路径检查 |
| **tla-ts、TLA+** | 用，M0 | 先后顺序和并发的规则 |
| **Tear** | 用，M0 | 真实代码是否照规则运行 |
| F\* | 用，M3 | LemmaScript 不擅长的解析和转义。做法沿用 `davloom` |
| Z3 | 间接使用 | Dafny 和 F\* 靠它求解 |
| Bend 2、Lean 4 | 备用 | LemmaScript 用 Dafny 证不出来时。LemmaScript 自己就支持 Lean 4 |
| Apalache | 备用 | 状态太多，tla-ts 走不完时 |
| Quint | 备用 | 和 tla-ts 重复。它和 LemmaScript 有现成的连接工具，如果 tla-ts 不够用就换它 |
| Alloy | 不用 | 权限关系由 LemmaScript 证明 |
| Tamarin | 不用 | 登录使用标准协议。以后如果自己设计加密协议，必须用它 |
| Verus | 不用 | 没有 Rust 代码 |

### 已经试过的

2026-12-23，用 LemmaScript 0.6.24 和 Dafny 4.11.0 验证了 `packages/core/src/shared/may.ts` 的副本：

- **证明了**：任何授权都能读；被去掉的权限一定不能用；只读授权不能做别的；“可以直接做”和“有权限”永远一致；没列入“可以先问”的事一定被拒绝。
- **会失败**：故意漏查“管理”权限，或者跳过“被去掉的权限”，两次都被拦下。
- **还没证完**：`withLeave`（临时放行一项权限）。Dafny 处理其中的匿名函数时需要更多证明。
- **代价**：要把两个权限类型合并成一个。运行一次约 15 秒。
- **限制**：它还是技术预览版。不支持含 `await` 的函数和 `Object.hasOwn`，也不检查小数误差。所以规则写成纯函数，等待和读写放在外面，由 tla-ts 和 Tear 检查。

## Agent 和客户端

| 技术 | 结论 | 用在哪，或者为什么不用 |
|---|---|---|
| Pi、Eino、DSH、LangChain、LangGraph、DeepAgents、Dify、OpenClaw、Hermes Agent、Paperclip、Multica、Eve、Vercel Workflow SDK | 不用 | 这些是用来做 Agent 的。Sumi 是给 Agent 使用的，通过 MCP 和它们都能连接 |
| OpenViking、Tencent Agent Memory | 不用 | Sumi 不保存 Agent 的记忆 |
| ACP | V1 之后 | 在编辑器里直接连接用户自己的 Agent 时再加 |
| Capacitor | V1 之后 | 手机 App。不在清单里，但能沿用同一套界面 |
| React Native、HeroUI Native、Lynx | 不用 | 编辑器是网页技术，换原生界面也只能嵌网页 |
| Electrobun、Electron、Tauri、Lynxtron、GPUI、MyGo、Nitro、Native UI、Native Shell | 不用 | 网页版已经能安装和离线使用 |
