# AGENTS.md — `gosleeper.github.io` 仓库协作规范

本文件为所有进入 `e:\AgentsDoAny\gosleeper.github.io` 工作的 AI Agent 设定强制执行边界与工程规范。

---

## 1. 仓库与工作流铁律

1. **独立 Git 仓库边界**：本目录包含独立 `.git/`，所有 Git 操作必须在 `e:\AgentsDoAny\gosleeper.github.io` 内完成，严禁与上级目录混提。
2. **先读发布规范**：发表文章、调整数据（`_data/`）或修改构建脚本/主题前，务必先阅读 [doc/BLOG_PUBLISHING_GUIDE.md](doc/BLOG_PUBLISHING_GUIDE.md)。
3. **直接在 `main` 分支工作与推送（禁止开 PR）**：
   - 作者明确要求：直接在 `main` 分支完成修改、构建、提交并推送至 `origin main`。
   - **不要创建特性分支或发起 Pull Request**（除非用户当场明确要求）。
4. **本地校验即可，不要越权验证线上站点**：
   - 提交前必须在本地运行：
     - `node --check scripts/build.mjs`、`node --check scripts/validate.mjs`、`node --check assets/js/atelier.js`（视修改范围）
     - `npm run build` 与 `npm run validate`（确认 `errors: []`、`warnings: []`）
     - `git diff --check`
   - 推送完成后，**不要主动抓取或打开 `https://gosleeper.github.io/` 做线上验收**；线上效果由作者本人亲自检查确认。
5. **Windows PowerShell 语法约束**：本机默认终端为 PowerShell 5.1，多条命令串联必须使用分号 `;`，严禁使用 `&&`。

---

## 2. 文章双格式与「不止纯文字」准则

- **原生支持 `.md` 与 `.html` 双格式文章**：`_posts/` 下支持 `YYYY-MM-DD-标签-slug.md` 和 `YYYY-MM-DD-标签-slug.html`。写纯随笔/代码笔记用 `.md`；写界面演变、交互机制、效果对比或可视化演示时，**主动使用图片（`assets/img/`）或 `.html` 文章内嵌 `.post-demo` 交互演示台**，不要只用大段纯文字空谈效果。
- **HTML 文章与双语约定**：站点支持全站中/英切换（`craft_lang`）；写 `.html` 文章建议填写 Frontmatter `excerpt:`（双语文章可补 `titleEn:`、`excerptEn:` 与 `data-i18n-block="zh"|"en"`）。嵌入式 `.post-demo` 样式与脚本需加前缀与 IIFE 隔离，兼容浅/深色及中/英文模式，并避免在 Demo 内部放未标记的 `<h2>` / `<h3>` 污染阅读目录；更新 `_data/projects.json` 或 `_data/quotes.json` 时建议同步维护对应的英文条目/字段。

---

## 3. 构建产物与目录红线

- **禁止手工修改 `docs/` 目录及根目录镜像文件**：`docs/` 与根目录 `index.html`、`writing.html`、`tags.html`、`404.html`、`search.json`、`rss.xml` 均由 `scripts/build.mjs` 统一生成，且带有 CSS/JS 的 8 位 SHA-256 内容哈希指纹（`?v=<hash>`）。任何改动都必须重新执行构建，保证指纹与镜像完全同步。
- **内部文档必须放在 `doc/`**：设计文档、发布规范等内部 Markdown 一律归档到 `doc/`，切勿放进 `docs/` 导致被 GitHub Pages 当作公开站点目录发布。
- **图片目录自动同步**：`build.mjs` 会自动递归复制 `assets/img/` 至 `docs/assets/img/`；若新增其他根目录静态资源（如新的根级 CSS/JS），仍需更新 `scripts/build.mjs` 的复制列表。

---

## 4. 设计审美与交互准则（Craft Atelier 主题）

1. **纸感黑白克制**：主视觉与交互控件以黑白灰纸面质感为主，四季主题仅作低饱和边缘水墨枝丫、轻柔光晕与应季落瓣点缀；不要破坏原有手绘黑白线稿头像及「句读」小人的纯黑白线条风格。
2. **拒绝“过度解释”的界面文案**：
   - 不得引入“由 Giscus 提供 / Powered by ...”等第三方归属噪音；
   - 不在页面上堆砌教用户怎么点击/滑动的冗长说明标签（微小的隐藏手势或阻尼彩蛋直接依靠真实手感传达，不需要额外文字提醒）。
3. **低干扰阅读体验**：文章详情页滚动时保持克制，不让全局粒子或枝丫动画抢占正文注意力。
4. **手感优先**：交互（如锁屏上下滚轮/手势阻尼、纸签弹跳、全局 Toast 淡入淡出）应保留自然阻力与冷却防误触保护，不要一触即跳。

---

## 5. 隐私与安全边界

- 严禁将任何凭证、API Token、私人对话日志、内部业务数据或未授权个人信息写入 `_posts/`、`_data/`、`doc/` 或提交历史。
- 发布新文章或维护数据时，确保无本机临时绝对路径或失效外链残留。
