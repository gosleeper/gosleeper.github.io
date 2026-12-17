# 博客发布与维护规范（gosleeper.github.io）

本文档用于规范 `gosleeper.github.io` 仓库的新增文章（支持 `.md` 与原生交互式 `.html`）、图文展示、数据维护、本地构建校验与直接发布流程。

---

## 1. 目录职责与边界

| 路径 | 用途 | 编辑规范 |
| :--- | :--- | :--- |
| `_posts/*.md` / `_posts/*.html` | 博客文章源文件（双格式） | **唯一文章编辑入口** |
| `_data/projects.json` | 首页与全站「正在折腾 / 独立项目」数据 | 按 JSON 结构增删改 |
| `_data/games.json` | 「写作与笔记 / 游戏」Tab 列表与模型/Prompt 元数据 | 按 JSON 结构增删改 |
| `games/<slug>/index.html` | 单文件 HTML 小游戏静态资源目录 | 构建时自动复制至 `docs/games/` |
| `_data/quotes.json` | 「句读」小组件本地语录库（`lit`/`self`/`hidden`/`milestones`） | 按 JSON 结构增删改 |
| `assets/` | 主题样式 `css/atelier.css`、脚本 `js/atelier.js`、Giscus 样式、图片 `img/` | `assets/img/` 下图片会随构建自动递归复制到 `docs/assets/img/` |
| `scripts/build.mjs` | 原生 Node 静态构建脚本 | 编译 `.md`/`.html` 文章、目录、RSS、`search.json` 及 `?v=<hash>` 指纹 |
| `scripts/validate.mjs` | 仓库自校验脚本（`npm run validate`） | 校验双格式文章、外链资源、`search.json` 与镜像一致性 |
| `doc/` | 仓库内部维护与协作文档 | 存放本规范等内部文档，**不要写进 `docs/`** |
| `docs/` | GitHub Pages 发布产物（Source: `main` / `/docs`） | **严禁手工编辑**，始终通过 `npm run build` 全量生成 |
| 根目录镜像 HTML / XML / JSON | `index.html`、`writing.html`、`tags.html`、`404.html`、`search.json`、`rss.xml` | 由 `build.mjs` 的 `writeBoth()` 自动同步，勿手改 |

> [!IMPORTANT]
> 切勿混淆 `doc/` 与 `docs/`：`docs/` 是线上 GitHub Pages 部署目录，任何内部说明文档只能放在 `doc/` 中。

---

## 2. 双格式文章与 Frontmatter 规范（Markdown + 原生 HTML）

### 文件命名

文章必须放在 `_posts/` 目录下，文件名严格匹配构建脚本正则 `/^(\d{4})-(\d+)-(\d+)-(.+)\.(md|html)$/i`：

```text
YYYY-MM-DD-标签-标题slug.md
YYYY-MM-DD-标签-标题slug.html
```

- **`.md` 文章**：适合纯笔记、代码摘录、杂记随想（也支持在正文中直接混写 HTML 与 `<div class="post-demo">`）。
- **`.html` 文章**：适合带有交互演示台、可视化对照、多组件实验页的技术长文或改版手记。

### Frontmatter 模板

```yaml
---
layout: post
title: '文章标题'
titleEn: 'Optional English Title'
date: 2026-11-29
author: 王耀祖
tags: 折腾记录
excerpt: '可选：自定义摘要（HTML 文章强烈建议填写，确保首页卡片、RSS 与搜索摘要干净可读）'
excerptEn: 'Optional English excerpt for cards and command palette'
---
```

- 必须包含 `title`、`date`、`tags`；可读正文长度需在 20 字符以上。
- 站点支持全站一键切换 **中 / 英文（`zh` ↔ `en`）**：
  - 全站 UI 文案、锁屏封面、四季状态、句读语录、项目卡片、命令盘与 Giscus 评论区均已接入双语；
  - 若需为新文章提供完整英文阅读体验，可在 Frontmatter 增加 `titleEn` / `excerptEn`，并在正文中对中英段落及 `<h2>` / `<h3>` 添加 `data-i18n-block="zh"` 与 `data-i18n-block="en"`；嵌入式交互脚本可监听 `window.addEventListener('atelier:langchange', ...)` 同步切换；
  - 若文章仅写了中文，英文模式下会自动显示一句克制的提示 `This post is written in Chinese.`。
- `.html` 文章默认使用 `layout: post`（自动套用 Craft Atelier 阅读框、顶栏目录、伴读「句读」小人与 Giscus 评论区）；若需要极特殊全屏独立实验页，可设置 `layout: raw` 或 `standalone: true` 跳过外壳直接输出。
- **不要再写旧版七牛云/失效外链 `cover:` 字段**。
- 文章默认按 `date` 倒序排列；同一天的文章按标题字符顺序排列。

### 标签与首页分类映射

首页与文章列表页的四大分类由 [scripts/build.mjs](../scripts/build.mjs) 自动归类（`rawTag` 保留在归档索引 `/tags.html` 与卡片标签中）：

| `tags` 关键字匹配（不区分大小写） | 自动归入分类 |
| :--- | :--- |
| 含 `c++` 或 `c语言` | `C / C++` |
| 含 `python` | `Python` |
| 含 `影视` | `影视记录` |
| 其他任意标签（如 `折腾记录`、`随笔`、`我的杂记`） | `生活杂记` |

---

## 3. 图文与交互展示规范（不要只用纯文字干讲）

1. **视觉与交互优先**：撰写界面改版、设计抉择、功能演进、架构/效果对比类文章时，**不要只用纯文本描述效果**——优先配合截图配图，或直接采用 `.html` 文章在 `.post-demo` 容器中嵌入可交互 Demo 展示（参考 [2026-11-29-折腾记录-从不知道怎么选到一点点磨出来.html](../_posts/2026-11-29-%E6%8A%98%E8%85%BE%E8%AE%B0%E5%BD%95-%E4%BB%8E%E4%B8%8D%E7%9F%A5%E9%81%93%E6%80%8E%E4%B9%88%E9%80%89%E5%88%B0%E4%B8%80%E7%82%B9%E7%82%B9%E7%A3%A8%E5%87%BA%E6%9D%A5.html)）。
2. **本地图片规范**：
   - 将配图放在 `assets/img/`（可按文章建子目录，例如 `assets/img/2026-11-redesign/cover.png`），文章里用 `/assets/img/...` 引用；
   - `build.mjs` 会自动递归复制整个 `assets/img/` 到 `docs/assets/img/`；
   - 使用 `<figure><img src="/assets/img/..." alt="..."><figcaption>图注说明</figcaption></figure>` 可自动获得居中、阴影与图注排版；
   - **禁止保留本地临时路径**（如 `C:\Users\...`）或已失效外链图。
3. **嵌入式交互 Demo（`.post-demo`）写法约定**：
   - 使用站点内置容器：`<div class="post-demo"><div class="post-demo-head"><span class="post-demo-label">标题</span><span class="post-demo-badge">角标</span></div><div class="post-demo-body">...</div></div>`（`atelier.js` 已自动豁免 `.post-demo` 内部点击触发背景涟漪）。
   - **样式与脚本作用域隔离**：所有样式必须基于 CSS 变量（`--bg`、`--surface`、`--surface-2`、`--ink`、`--ink-2`、`--ink-3`、`--ring`、`--ring-strong`、`--accent`）书写并加上文章级前缀（如 `.rd-*`），确保浅色/深色主题下都清晰自然；脚本使用 IIFE `(function(){ ... })();` 包装且不劫持页面全局滚轮/快捷键。
   - **保护目录大纲（TOC）干净**：Demo 卡片内部不要使用 `<h2>` / `<h3>` 作为小标题（或显式添加 `data-toc="false"`），以免混入阅读页右上角「目录」大纲。
4. **标题层级与短记**：
   - 构建脚本会自动剥离正文中的第一个 `<h1>`（`layout: raw` 除外），正文从 `<h2>` / `<h3>` 开始，抽出 ≥ 2 个标题即可自动启用阅读「目录」。
   - 纯 Markdown 且正文仅 `1 ~ 149` 字、无代码块时会自动标为「短记」；`.html` 文章不触发「短记」标记。
5. **隐私自查**：严禁在文章、项目描述、Demo 数据或提交记录中写入 API Key、Token、内网地址、未脱敏业务数据或私人聊天记录。

---

## 4. 维护首页项目与句读语录

- **动态项目与热度排序**：首页「正在折腾」与「独立项目与折腾」已接入自动化机制，按最近 GitHub 推送时间、Stars/Forks 与 Release 热度动态排序：
  - 规则配置见 `_data/projects-config.json`（控制 `githubUser`、首页展示上限 `maxBento` / `maxVisible`，默认均为 `4` 及过滤仓库列表 `excludeRepos`）；
  - 手动条目或自定义双语/演示地址保留在 `_data/projects.json`，运行 `npm run sync:projects` 可立即拉取 GitHub 活跃项目更新；
  - 仓库已配置每日定时 GitHub Action（`.github/workflows/sync-projects.yml`）自动同步并重建，同时前端也会按 30 分钟缓存温和拉取 GitHub 最新活跃度做无感热更新。
- **补充「句读」语录**：直接编辑 `_data/quotes.json`（保留 `lit`、`self`、`hidden`、`milestones` 四类字段），每条保持简短自然（10–30 字左右为佳）。

---

## 5. 标准构建、校验与发布流程

本仓库直接在 `main` 分支工作与发布（GitHub Pages 监听 `main` 分支 `/docs` 目录）：

1. **修改源文件**（`_posts/*.md`、`_posts/*.html`、`_data/*.json`、`assets/*` 或 `scripts/build.mjs`）。
2. **运行构建与双格式全量校验**（Windows PowerShell 5.1 请使用 `;` 分隔命令）：
   ```powershell
   node --check scripts/build.mjs; node --check scripts/validate.mjs; node --check assets/js/atelier.js; npm run build; npm run validate; git diff --check
   ```
   确认 `npm run validate` 输出 `errors: []`、`warnings: []`，以及生成的 `docs/` 对应文章 HTML 已就绪且 `search.json` 摘要无污染。
3. **本地直接提交并推送到 `main`**：
   ```powershell
   git add -A; git commit -m "post: <简明描述>"; git push origin main
   ```
4. **线上确认**：推送后等待 GitHub Pages 自动部署完成，由作者本人在浏览器刷新线上站点验收；Agent 无需主动拉取线上域名验收。
