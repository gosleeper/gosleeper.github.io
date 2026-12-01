# gosleeper.github.io

王耀祖 (`gosleeper`) 的个人网站与长期输出空间。

**Live site:** [https://gosleeper.github.io](https://gosleeper.github.io)

## Architecture

本站使用原生 Node.js 静态构建脚本（`Craft Atelier` 四季手作主题）将 `_posts/` 中的 Markdown（`.md`）与交互式 HTML（`.html`）文章编译为纯静态页面，输出至 `docs/` 并通过 GitHub Pages 部署。

- 文章源码：`_posts/*.md`、`_posts/*.html`
- 游戏源码与数据：`games/*/index.html`、`_data/games.json`
- 主题资源：`assets/css/atelier.css`、`assets/js/atelier.js`
- 构建与校验：`scripts/build.mjs`、`scripts/validate.mjs`
- 发布目录：`docs/`（Pages Source: `main` / `/docs`）
- 发布规范：`doc/BLOG_PUBLISHING_GUIDE.md`
- Agent 规则：`AGENTS.md`

## Local Build, Validate & Preview

```powershell
npm install
npm run build
npm run validate
npm run preview
```

构建产物包含首页、全部文章永久链接（含「游戏」分类 Tab）、归档页 `/tags.html`、`/404.html`、`/search.json` 与 `/rss.xml`。

## Contact

[kekun4txzs@163.com](mailto:kekun4txzs@163.com)
