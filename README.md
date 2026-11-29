# gosleeper.github.io

王耀祖 (`gosleeper`) 的个人网站与长期输出空间。

**Live site:** [https://gosleeper.github.io](https://gosleeper.github.io)

## Architecture

本站使用原生 Node.js 静态构建脚本（`Craft Atelier` 四季手作主题）将 `_posts/` 中的 Markdown 文章编译为纯静态 HTML 页面，输出至 `docs/` 并通过 GitHub Pages 部署。

- 文章源码：`_posts/*.md`
- 主题资源：`assets/css/atelier.css`、`assets/js/atelier.js`
- 构建脚本：`scripts/build.mjs`
- 发布目录：`docs/`（Pages Source: `main` / `/docs`）
- 发布规范：`doc/BLOG_PUBLISHING_GUIDE.md`
- Agent 规则：`AGENTS.md`

## Local Build & Preview

```powershell
npm install
npm run build
npm run preview
```

构建产物包含首页、全部文章永久链接、归档页 `/tags.html`、`/404.html`、`/search.json` 与 `/rss.xml`。

## Contact

[kekun4txzs@163.com](mailto:kekun4txzs@163.com)
