# 博客发布与维护规范（gosleeper.github.io）

本文档用于规范 `gosleeper.github.io` 仓库的新增文章、数据维护、本地构建校验与直接发布流程。

---

## 1. 目录职责与边界

| 路径 | 用途 | 编辑规范 |
| :--- | :--- | :--- |
| `_posts/*.md` | 博客文章 Markdown 源文件 | **唯一文章编辑入口** |
| `_data/projects.json` | 首页与全站「正在折腾 / 独立项目」数据 | 按 JSON 结构增删改 |
| `_data/quotes.json` | 「句读」小组件本地语录库（`lit`/`self`/`hidden`/`milestones`） | 按 JSON 结构增删改 |
| `assets/` | 主题样式 `css/atelier.css`、交互脚本 `js/atelier.js`、Giscus 样式、图片 `img/` | 修改样式/脚本后必须重新构建以刷新 `?v=<hash>` 指纹 |
| `scripts/build.mjs` | 原生 Node 静态构建脚本 | 编译所有页面、目录、RSS、`search.json` 及内容哈希 |
| `doc/` | 仓库内部维护与协作文档 | 存放本规范等内部文档，**不要写进 `docs/`** |
| `docs/` | GitHub Pages 发布产物（Source: `main` / `/docs`） | **严禁手工编辑**，始终通过构建脚本全量生成 |
| 根目录镜像 HTML / XML / JSON | `index.html`、`writing.html`、`tags.html`、`404.html`、`search.json`、`rss.xml` | 由 `build.mjs` 的 `writeBoth()` 自动同步，勿手改 |

> [!IMPORTANT]
> 切勿混淆 `doc/` 与 `docs/`：`docs/` 是线上 GitHub Pages 部署目录，任何内部说明文档只能放在 `doc/` 中。

---

## 2. 新建文章规范

### 文件命名

文章必须放在 `_posts/` 目录下，文件名严格匹配构建脚本正则 `/^(\d{4})-(\d+)-(\d+)-(.+)\.md$/`：

```text
YYYY-MM-DD-标签-标题slug.md
```

示例：`2026-11-29-折腾记录-从不知道怎么选到一点点磨出来.md`

### Frontmatter 模板

```yaml
---
layout: post
title: '文章标题'
date: 2026-11-29
author: 王耀祖
tags: 折腾记录
---
```

- 必须包含 `title`、`date`、`tags`；正文有效长度需在 20 字符以上。
- **不要再写旧版七牛云/失效外链 `cover:` 字段**；当前 `Craft Atelier` 主题正文以纯纸感排版为准。
- 文章默认按 `date` 倒序排列；同一天的文章按标题拼音/字符顺序排列。

### 标签与首页分类映射

首页与文章列表页的四大分类由 [scripts/build.mjs](../scripts/build.mjs) 自动归类（`rawTag` 保留在归档索引 `/tags.html` 与卡片标签中）：

| `tags` 关键字匹配（不区分大小写） | 自动归入分类 |
| :--- | :--- |
| 含 `c++` 或 `c语言` | `C / C++` |
| 含 `python` | `Python` |
| 含 `影视` | `影视记录` |
| 其他任意标签（如 `折腾记录`、`随笔`、`我的杂记`） | `生活杂记` |

---

## 3. Markdown 写作与排版细则

1. **标题层级**：构建脚本会自动剥离正文中的第一个 `# H1`（避免与文章头部的 `.article-h1` 重复）。正文建议直接使用 `##`（二级标题）与 `###`（三级标题）。
2. **自动目录触发条件**：当正文中抽出不少于 **2 个** `##`/`###` 标题时，文章顶部阅读栏会自动出现「目录」按钮并生成锚点大纲。
3. **短记识别**：若正文去除代码块后纯文本长度 `1 ~ 149` 字且无 `<pre>` 代码块，会自动打上「短记」徽标。
4. **图片与静态资源**：
   - 尽量使用本地相对路径 `/assets/img/...` 存放随文配图；
   - 新增图片后，务必同步把文件路径加入 [scripts/build.mjs](../scripts/build.mjs) 末尾的静态资源复制列表，否则构建产物 `docs/assets/...` 会缺图并触发校验报错。
   - 正文中独占一行的图片 URL（`http(s)://...png/jpg/...`）会被自动转换成外链提示按钮，不再直接嵌入脆弱外链图。
5. **内容与隐私自查**：严禁在文章、项目描述或提交记录中写入 API Key、Token、内网地址、未脱敏业务数据或私人聊天内容。

---

## 4. 维护首页项目与句读语录

- **修改「正在折腾 / 独立项目」**：直接编辑 `_data/projects.json`，每条包含 `name`、`tech`、`year`、`desc`、`url`，保存后执行构建即可同时更新首页 Bento 卡片、独立项目区以及 `Ctrl K` / `⌘K` 命令盘索引。
- **补充「句读」语录**：直接编辑 `_data/quotes.json`（保留 `lit`、`self`、`hidden`、`milestones` 四类字段），每条保持简短自然（10–30 字左右为佳，避免撑破纸签视口）。

---

## 5. 标准构建、校验与发布流程

本仓库直接在 `main` 分支工作与发布（GitHub Pages 监听 `main` 分支 `/docs` 目录）：

1. **修改源文件**（`_posts/*.md`、`_data/*.json`、`assets/*` 或 `scripts/build.mjs`）。
2. **运行构建与完整校验**（Windows PowerShell 5.1 请使用 `;` 分隔命令）：
   ```powershell
   node --check assets/js/atelier.js; node --check scripts/build.mjs; npm run build; git diff --check
   ```
   若环境中配置了 `github-blog-manager` 的校验脚本，推荐用一条命令完成构建、外链与产物检查：
   ```powershell
   node e:\AgentsDoAny\github-blog-manager\skill\github-blog-manager\scripts\blogctl.mjs validate --repo e:\AgentsDoAny\gosleeper.github.io --build
   ```
   确认输出 `errors: []`、`warnings: []`，以及生成的 `docs/` 对应文章 HTML 已就绪。
3. **本地直接提交并推送到 `main`**：
   ```powershell
   git add -A; git commit -m "post: <简明描述>"; git push origin main
   ```
4. **线上确认**：推送后等待 GitHub Pages 自动部署完成，由作者本人在浏览器刷新线上站点验收；Agent 无需主动拉取线上域名验收。
