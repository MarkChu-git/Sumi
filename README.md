# Sumi

Sumi 是一个开源 CMS：写作和管理放在一处，网站可以部署到很多地方，人和 Agent 一起写，中文是一等公民。

> **早期阶段，还不能使用。** 目前的代码和界面基本还是 Inkstone，没有发布过版本。想要现在就能用的写作工具，请用 [Inkstone](https://github.com/TuuHub/inkstone)。

*Sumi is an early-stage open source CMS built on [Inkstone](https://github.com/TuuHub/inkstone). It is not ready for use.*

## 从哪里来

Sumi 是 [TuuHub Inkstone](https://github.com/TuuHub/inkstone) 的修改版，于 2026-12-23 分出，已合并到 [`55ce407`](https://github.com/TuuHub/inkstone/commit/55ce4077a07e2a38b2b893338e912c4bdff3db1a)。之后独立开发，只在需要时挑选 Inkstone 的更新。Sumi 由独立的维护者开发，不是 TuuHub 的产品。

为什么选它做底座，见[调研报告](docs/research/README.md)。Sumi 打算做成什么样，见[产品与技术规划](docs/prd.md)和[技术栈逐项对照](docs/stack.md)。

## 运行

需要 [Bun](https://bun.sh) 1.5 或更高版本。

```sh
bun install
bun run dev     # 应用在 :4681，服务器在 :4680
bun run demo    # 同上，带示例内容
```

其余开发说明见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

目前整个仓库沿用 [TuuHub License](LICENSE)：可以自由使用、修改和分享，但未经 TuuHub 许可不能商用。`packages` 里除 `core` 以外都是 MIT。他人的作品列在 [THIRD_PARTY.md](THIRD_PARTY.md)。

计划把核心改为 AGPL-3.0，SDK 和主题工具用 MIT。**改之前，以 LICENSE 文件为准。**
