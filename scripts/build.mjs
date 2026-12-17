import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const { marked } = createRequire(import.meta.url)('marked');
const root = path.resolve('.');
const out = path.join(root, 'docs');
const fileHash = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex').slice(0, 8);
const cssVer = fileHash('assets/css/atelier.css');
const jsVer = fileHash('assets/js/atelier.js');
const siteUrl = 'https://gosleeper.github.io';
const email = 'kekun4txzs@163.com';
const GISCUS_CONFIG = {
  repo: 'gosleeper/gosleeper.github.io',
  repoId: 'R_kgDOIsX2Mg',
  category: 'Announcements',
  categoryId: 'DIC_kwDOIsX2Ms4DMMN4',
  mapping: 'pathname',
  strict: '1',
  reactionsEnabled: '1',
  emitMetadata: '0',
  inputPosition: 'top',
  lang: 'zh-CN'
};

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const unesc = value => String(value ?? '').replace(/&(?:amp|lt|gt|quot|#39|#x27);/gi, m => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'" }[m.toLowerCase()] || m));
const xml = value => String(value ?? '').replace(/[<>&"']/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char]));

const writeBoth = (relative, content) => {
  const normalized = relative.endsWith('.html')
    ? content.replace(/[ \t]+$/gm, '')
    : content;
  const docFile = path.join(out, relative);
  fs.mkdirSync(path.dirname(docFile), { recursive: true });
  fs.writeFileSync(docFile, normalized, 'utf8');
  if (!relative.includes('/')) {
    fs.writeFileSync(path.join(root, relative), normalized, 'utf8');
  }
};

const frontmatter = source => {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const data = {};
  if (match) {
    for (const line of match[1].split(/\r?\n/)) {
      const field = line.match(/^([\w-]+):\s*(.*)$/);
      if (field) data[field[1]] = field[2].trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return { data, body: match ? source.slice(match[0].length) : source };
};

const posts = fs.readdirSync(path.join(root, '_posts')).filter(file => /\.(md|html)$/i.test(file)).map(file => {
  const filename = file.match(/^(\d{4})-(\d+)-(\d+)-(.+)\.(md|html)$/i);
  const { data, body } = frontmatter(fs.readFileSync(path.join(root, '_posts', file), 'utf8').replace(/^\uFEFF/, ''));
  const year = filename[1];
  const month = filename[2].padStart(2, '0');
  const day = filename[3].padStart(2, '0');
  const date = `${year}-${month}-${day}`;
  const slug = filename[4];
  const format = filename[5].toLowerCase();
  const isRawLayout = format === 'html' && (data.layout === 'raw' || data.standalone === 'true');

  const cleanBody = body
    .replace(/\u200b/g, '')
    .replace(/^\\--javascripttypescript.*$/gm, '');

  let html = format === 'html' ? cleanBody.trim() : marked.parse(cleanBody);

  const toc = [];
  let hIdx = 0;
  let firstH1Removed = false;
  html = html.replace(/<h([1-3])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi, (full, level, attrs = '', inner) => {
    const plain = unesc(inner.replace(/<[^>]+>/g, '')).trim();
    if (!firstH1Removed && level === '1' && !isRawLayout) {
      firstH1Removed = true;
      return '';
    }
    if (/data-toc\s*=\s*["']false["']/i.test(attrs)) return full;
    const idMatch = attrs.match(/\sid\s*=\s*["']([^"']+)["']/i);
    const id = idMatch ? idMatch[1] : `sec-${++hIdx}`;
    const langMatch = attrs.match(/data-i18n-block\s*=\s*["'](zh|en)["']/i);
    const lang = langMatch ? langMatch[1].toLowerCase() : '';
    if (plain) toc.push({ level: Number(level), text: plain, id, lang });
    return idMatch ? full : `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });

  html = html.replace(/<p>(https?:\/\/[^\s<]+\.(?:png|jpg|jpeg|gif|webp))<\/p>/gi, (_, url) => {
    return `<p class="ext-media"><a href="${esc(url)}" target="_blank" rel="noopener">查看原文配图 ↗</a></p>`;
  });

  const textSourceHtml = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
  const plainText = textSourceHtml.replace(/<pre[\s\S]*?<\/pre>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const allText = textSourceHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const codeBlocks = (html.match(/<pre>/g) || []).length;
  const charCount = plainText.length || allText.length;
  const readMin = Math.max(1, Math.round((plainText.length + codeBlocks * 140) / 320));
  const rawTag = (data.tags || '随笔').trim();
  const category = /c\+\+|c语言/i.test(rawTag)
    ? 'C / C++'
    : /python/i.test(rawTag)
      ? 'Python'
      : /影视/.test(rawTag)
        ? '影视记录'
        : '生活杂记';
  const categoryEn = category === 'C / C++'
    ? 'C / C++'
    : category === 'Python'
      ? 'Python'
      : category === '影视记录'
        ? 'Film Notes'
        : 'Life & Notes';
  const isShort = plainText.length > 0 && plainText.length < 150 && codeBlocks === 0 && format === 'md';
  const customExcerpt = (data.excerpt || data.summary || '').trim();
  const excerptSource = customExcerpt || plainText || `代码示例笔记（含 ${codeBlocks} 段完整源码）：${allText}`;
  const titleEn = (data.titleEn || '').trim();
  const excerptEn = (data.excerptEn || data.summaryEn || '').trim();
  const isBilingual = /data-i18n-block\s*=\s*["']en["']/i.test(html);

  return {
    id: `${date}-${slug}`,
    title: data.title || slug,
    titleEn,
    author: data.author === 'Jekyll' ? '王耀祖' : (data.author || '王耀祖'),
    rawTag,
    category,
    categoryEn,
    date,
    year,
    slug,
    format,
    isRawLayout,
    isBilingual,
    url: `/${year}/${month}/${day}/${slug}.html`,
    charCount,
    readMin,
    isShort,
    plainText: plainText || allText,
    excerpt: excerptSource.slice(0, 128),
    excerptEn: excerptEn.slice(0, 160),
    toc,
    html
  };
}).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'zh-CN'));

const projectsConfigPath = path.join(root, '_data/projects-config.json');
const projectsConfig = fs.existsSync(projectsConfigPath)
  ? JSON.parse(fs.readFileSync(projectsConfigPath, 'utf8'))
  : { githubUser: 'gosleeper', maxBento: 4, maxVisible: 4, excludeRepos: ['gosleeper', 'gosleeper.github.io'] };
const safeProjectsConfigJson = JSON.stringify(projectsConfig).replace(/</g, '\\u003c');

const projectsOverridesPath = path.join(root, '_data/projects-overrides.json');
const projectsOverrides = fs.existsSync(projectsOverridesPath)
  ? JSON.parse(fs.readFileSync(projectsOverridesPath, 'utf8'))
  : {};
const safeProjectsOverridesJson = JSON.stringify(projectsOverrides).replace(/</g, '\\u003c');

const computeHeatScore = (p, nowMs = Date.now()) => {
  const ref = p.pushedAt || (p.year ? `${p.year}-01-01T00:00:00Z` : '');
  const ts = ref ? Date.parse(ref) : NaN;
  const daysAgo = Number.isFinite(ts) ? Math.max(0, (nowMs - ts) / 86400000) : 365;
  const recency = 100 * Math.exp(-daysAgo / 35);
  const community = Math.min(35, (Number(p.stars) || 0) * 8 + (Number(p.forks) || 0) * 5);
  const releaseBonus = p.latestRelease ? 12 : 0;
  const boost = Number(p.heatBoost) || 0;
  return Math.round((recency + community + releaseBonus + boost) * 10) / 10;
};

const formatActivity = (pushedAt, year) => {
  const ts = pushedAt ? Date.parse(pushedAt) : NaN;
  if (!Number.isFinite(ts)) return { zh: year || '', en: year || '' };
  const days = Math.max(0, Math.floor((Date.now() - ts) / 86400000));
  if (days <= 1) return { zh: '今日活跃', en: 'Active today' };
  if (days < 30) return { zh: `${days} 天前`, en: `${days}d ago` };
  const months = Math.floor(days / 30);
  if (months < 12) return { zh: `${months} 个月前`, en: `${months}mo ago` };
  return { zh: year || `${Math.floor(months / 12)}y ago`, en: year || `${Math.floor(months / 12)}y ago` };
};

const rawProjects = JSON.parse(fs.readFileSync(path.join(root, '_data/projects.json'), 'utf8'));
const buildNowMs = Date.now();
const maxVisibleProjects = Math.max(1, Number(projectsConfig.maxVisible) || 4);
const maxBentoProjects = Math.max(1, Number(projectsConfig.maxBento) || 4);
const projects = rawProjects
  .map(p => ({ ...p, heatScore: computeHeatScore(p, buildNowMs) }))
  .sort((a, b) => (b.heatScore - a.heatScore) || String(b.pushedAt || '').localeCompare(String(a.pushedAt || '')))
  .slice(0, maxVisibleProjects);
const totalProjectStars = projects.reduce((sum, p) => sum + (Number(p.stars) || 0), 0);
const safeProjectsJson = JSON.stringify(projects).replace(/</g, '\\u003c');

const sitePulsePath = path.join(root, '_data/site-pulse.json');
const sitePulse = fs.existsSync(sitePulsePath)
  ? JSON.parse(fs.readFileSync(sitePulsePath, 'utf8'))
  : {
      syncedAt: new Date(buildNowMs).toISOString(),
      githubUser: projectsConfig.githubUser || 'gosleeper',
      publicRepos: projects.length,
      totalStars: totalProjectStars,
      activeProject: projects[0] ? {
        name: projects[0].name,
        nameEn: projects[0].nameEn || projects[0].name,
        shortName: String(projects[0].name || '').split(/\s*[·—-]\s*/)[0].trim() || projects[0].name,
        shortNameEn: String(projects[0].nameEn || projects[0].name || '').split(/\s*[·—-]\s*/)[0].trim() || projects[0].nameEn || projects[0].name,
        repo: projects[0].repo || '',
        url: projects[0].url,
        pushedAt: projects[0].pushedAt || '',
        latestRelease: projects[0].latestRelease || ''
      } : null
    };
const safeSitePulseJson = JSON.stringify(sitePulse).replace(/</g, '\\u003c');
const games = JSON.parse(fs.readFileSync(path.join(root, '_data/games.json'), 'utf8'));
const quotesData = JSON.parse(fs.readFileSync(path.join(root, '_data/quotes.json'), 'utf8'));
const safeQuotesJson = JSON.stringify(quotesData).replace(/</g, '\\u003c');
const shortNotesData = posts.map(({ id, title, titleEn, rawTag, category, categoryEn, date, excerpt, excerptEn, url }) => ({
  id, title, titleEn, rawTag, category, categoryEn, date, plainText: excerpt, excerptEn, url
}));
const safeShortJson = JSON.stringify(shortNotesData).replace(/</g, '\\u003c');

const ICONS = {
  arrowUpRight: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>',
  arrowLeft: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>',
  list: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></svg>',
  spark: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
  message: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  layers: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 9 4.5-9 4.5-9-4.5L12 2z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 17.5 9 4.5 9-4.5"/></svg>'
};

const renderMascotSvg = (extraClass = '', w = 86, h = 66) => `<svg class="mascot-svg ${extraClass}" width="${w}" height="${h}" viewBox="0 0 100 72" aria-hidden="true">
  <g class="m-body-group">
    <g class="m-antenna" style="transform-origin:63px 20px">
      <path d="M63 20 L74 4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M74 4 C68 0 65 8 72 10 C79 12 83 5 77 1 C71 -2 67 6 75 7 C81 8 83 3 79 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
      <path class="m-wave w1" d="M84 -1 C89 2 89 9 84 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      <path class="m-wave w2" d="M89 -4 C96 1 96 10 89 15" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
    </g>
    <path d="M18 45 C18 25 32 16 50 16 C68 16 82 25 82 45 C82 60 68 67 50 67 C32 67 18 60 18 45 Z" fill="var(--surface)" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
    <g class="m-face"><g class="m-eyes"><circle cx="38" cy="40" r="2.3" fill="currentColor"/><circle cx="62" cy="40" r="2.3" fill="currentColor"/></g><path d="M41 51 Q50 56 59 51" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></g>
  </g>
  <text class="m-sleep-z z1" x="80" y="20">z</text>
  <text class="m-sleep-z z2" x="87" y="13">z</text>
</svg>`;

const renderTopHeader = () => `<header>
  <div class="hero-head">
    <a class="identity" href="/">
      <div class="avatar-ring"><img src="/assets/img/wang-yaozu-id.png?v=3" alt="王耀祖"></div>
      <div>
        <div class="name-line"><h1 data-zh="王耀祖" data-en="Wang Yaozu">王耀祖</h1><span class="handle">@gosleeper</span></div>
        <div class="live-pill"><span class="pulse-dot"></span><span id="liveStatusText">北京 · 仍在构建与写作</span></div>
      </div>
    </a>
    <div class="header-actions">
      <button type="button" class="season-pill" id="seasonPill" title="点击切到下一季并重画枝丫 (R)" aria-label="切换季节">
        <svg class="season-ring" viewBox="0 0 18 18" aria-hidden="true">
          <circle cx="9" cy="9" r="6.5" fill="none" stroke="var(--ring-strong)" stroke-width="1.6"/>
          <circle id="seasonRingFill" cx="9" cy="9" r="6.5" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="40.84" stroke-dashoffset="36"/>
        </svg>
        <span id="seasonLabel">春 · 早樱</span>
      </button>
      <button type="button" class="cmd-trigger" id="openCmdTop"><span data-zh="搜索" data-en="Search">搜索</span><kbd id="cmdKbdHint">⌘K</kbd></button>
    </div>
  </div>
  <p class="hero-bio" data-zh-html="专注<strong>后端、Agent 与 AI 学习</strong>，也随手做一些自己想长期用的小工具。这里没有宏大叙事，只留真实踩过的坑、半夜的糊涂想法，和看完一部好片后的大呼小叫。" data-en-html="Focusing on <strong>backend engineering, AI Agents, and AI learning</strong>, alongside small tools I actually want to keep using. No grand manifestos here — just real bugs debugged, midnight half-thoughts, and loud reactions after a great film.">专注<strong>后端、Agent 与 AI 学习</strong>，也随手做一些自己想长期用的小工具。这里没有宏大叙事，只留真实踩过的坑、半夜的糊涂想法，和看完一部好片后的大呼小叫。</p>
</header>`;

const renderDock = active => `<div class="dock-wrap"><nav class="dock" id="dock" aria-label="站点导航">
  <a class="dock-item ${active === 'home' ? 'is-current' : ''}" href="/" aria-label="首页">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.5"/></svg>
    <span class="dock-tooltip" data-zh="首页" data-en="Home">首页</span>
  </a>
  <a class="dock-item ${active === 'writing' || active === 'post' ? 'is-current' : ''}" href="/writing.html" aria-label="文章">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
    <span class="dock-tooltip" data-zh="文章" data-en="Writing">文章</span>
  </a>
  <a class="dock-item" href="/#projects" aria-label="项目">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
    <span class="dock-tooltip" data-zh="项目" data-en="Projects">项目</span>
  </a>
  <a class="dock-item ${active === 'tags' ? 'is-current' : ''}" href="/tags.html" aria-label="归档索引">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16"/><path d="M4 15h16"/><path d="M10 3 8 21"/><path d="M16 3l-2 18"/></svg>
    <span class="dock-tooltip" data-zh="归档索引" data-en="Archive">归档索引</span>
  </a>
  <div class="dock-sep" aria-hidden="true"></div>
  <button type="button" class="dock-item" id="dockCmd" aria-label="命令盘">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></svg>
    <span class="dock-tooltip">命令盘 ⌘K</span>
  </button>
  <button type="button" class="dock-item sound-on" id="dockSound" aria-label="交互音效">
    <svg id="soundIconSvg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
    <span class="dock-tooltip" id="soundTip">音效：开</span>
  </button>
  <button type="button" class="dock-item" id="dockTheme" aria-label="切换明暗">
    <svg id="themeIconSvg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
    <span class="dock-tooltip" id="themeTip">深色模式</span>
  </button>
  <button type="button" class="dock-item" id="dockLock" aria-label="回到锁屏">
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
    <span class="dock-tooltip" data-zh="回到锁屏" data-en="Lock Screen">回到锁屏</span>
  </button>
</nav></div>`;

const renderLockScreen = () => `<section class="lock-screen" id="lockScreen" role="dialog" aria-modal="true" aria-label="王耀祖个人封面锁屏" aria-hidden="false">
  <div class="lock-top">
    <span class="lock-clock" id="lockClock">北京 · 岁时流转</span>
    <div class="lock-top-actions">
      <button type="button" class="lock-lang-btn" data-lang-toggle aria-label="Switch language">EN</button>
      <button type="button" class="lock-theme-btn" id="lockThemeBtn" aria-label="切换明暗主题">
        <svg id="lockThemeIcon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
    </div>
  </div>
  <div class="lock-card">
    <button type="button" class="lock-avatar-btn" id="lockAvatarBtn" aria-label="戳一下头像">
      <span class="lock-avatar-frame"><img src="/assets/img/wang-yaozu-id.png?v=3" alt="王耀祖"></span>
    </button>
    <div class="lock-name" data-zh="王耀祖" data-en="Wang Yaozu">王耀祖</div>
    <div class="lock-meta-line">
      <span class="lock-handle">@gosleeper</span>
      <span class="lock-sep">·</span>
      <span class="lock-status"><span class="pulse-dot"></span><span id="lockStatusText">北京 · 仍在构建与写作</span></span>
    </div>
    <p class="lock-bio" data-zh-html="专注<strong>后端、Agent 与 AI 学习</strong>，也随手做些自己想长期用的小工具。<br>这里没有宏大叙事，只留真实踩过的坑、半夜的糊涂想法，和看完一部好片后的大呼小叫。" data-en-html="Focusing on <strong>backend engineering, AI Agents &amp; AI learning</strong>, plus tiny tools built to last.<br>No grand slogans — just real debugging stories, midnight thoughts, and film notes.">专注<strong>后端、Agent 与 AI 学习</strong>，也随手做些自己想长期用的小工具。<br>这里没有宏大叙事，只留真实踩过的坑、半夜的糊涂想法，和看完一部好片后的大呼小叫。</p>
    <div class="lock-pills">
      <span data-zh="后端 &amp; Agent" data-en="Backend &amp; Agents">后端 &amp; Agent</span>
      <span data-zh="AI 学习 &amp; 小工具" data-en="AI Learning &amp; Tools">AI 学习 &amp; 小工具</span>
      <span id="lockStatsPill" data-zh="${posts.length} 篇笔记 · ${projects.length} 个开源项目${totalProjectStars > 0 ? ` · ★ ${totalProjectStars}` : ''}" data-en="${posts.length} Notes · ${projects.length} Open-Source Repos${totalProjectStars > 0 ? ` · ★ ${totalProjectStars}` : ''}">${posts.length} 篇笔记 · ${projects.length} 个开源项目${totalProjectStars > 0 ? ` · ★ ${totalProjectStars}` : ''}</span>
    </div>
    <button type="button" class="lock-enter" id="lockEnterBtn">
      <span data-zh="进入博客" data-en="Enter Blog">进入博客</span>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="m6 13 6 6 6-6"/></svg>
    </button>
  </div>
  <div class="lock-hint" aria-hidden="true">
    <span data-zh="向上轻滑 · 滚轮向下 · 按 Enter 进入" data-en="Swipe up · Scroll down · Press Enter">向上轻滑 · 滚轮向下 · 按 Enter 进入</span>
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
  </div>
</section>`;

const renderShell = ({ pageType, title, description, canonical = '/', postId = '', body, extraHead = '' }) => `<!doctype html>
<html lang="zh-CN" data-theme="light" data-prose="sans" data-lang="zh">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="王耀祖">
  <meta name="blog-theme" content="craft-atelier-v1">
  <link rel="canonical" href="${siteUrl}${canonical}">
  <link rel="icon" href="/assets/img/wang-yaozu-icon.png?v=2">
  <link rel="alternate" type="application/rss+xml" title="王耀祖 — gosleeper RSS" href="/rss.xml">
  <title>${esc(title)}</title>
  <script>(function(){try{var lp=new URLSearchParams(location.search).get('lang');if(lp==='en'||lp==='zh')localStorage.setItem('craft_lang',lp);var lg=localStorage.getItem('craft_lang')==='en'?'en':'zh';document.documentElement.dataset.lang=lg;document.documentElement.lang=lg==='en'?'en':'zh-CN';if(localStorage.getItem('craft_theme')==='dark')document.documentElement.dataset.theme='dark';${pageType === 'home' ? "var nav=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0];if(new URLSearchParams(location.search).has('lock')||(nav&&nav.type==='reload'))sessionStorage.removeItem('craft_unlocked');if(!location.hash&&sessionStorage.getItem('craft_unlocked')!=='1')document.documentElement.classList.add('has-lock');" : ''}}catch(_){}})();</script>
  <link rel="stylesheet" href="/assets/css/atelier.css?v=${cssVer}">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Person","name":"王耀祖","alternateName":"gosleeper","url":"${siteUrl}","email":"mailto:${email}","sameAs":["https://github.com/gosleeper"]}</script>${extraHead}
</head>
<body data-page="${esc(pageType)}"${postId ? ` data-post-id="${esc(postId)}"` : ''}>
  <canvas id="plumCanvas" aria-hidden="true"></canvas>
  <canvas id="fxCanvas" aria-hidden="true"></canvas>
  ${pageType === 'home' ? renderLockScreen() : ''}
  <div class="container">
    <main>${body}</main>
    <footer class="quiet-footer">
      <span data-zh="© 2022–2026 王耀祖 · gosleeper" data-en="© 2022–2026 Wang Yaozu · gosleeper">© 2022–2026 王耀祖 · gosleeper</span>
      <span style="display:inline-flex;gap:14px;align-items:center;flex-wrap:wrap">
        ${pageType === 'home' ? '<button type="button" id="relockBtn" data-zh="锁屏" data-en="Lock">锁屏</button>' : ''}
        <button type="button" id="seasonFlowBtn">岁时：流转中</button>
        <button type="button" id="regrowBtn" data-zh="重画枝丫" data-en="Regrow">重画枝丫</button>
        <a href="/writing.html" data-zh="文章" data-en="Writing">文章</a>
        <a href="/tags.html" data-zh="归档索引" data-en="Archive">归档索引</a>
        <a href="/rss.xml">RSS</a>
        <a href="https://github.com/gosleeper" target="_blank" rel="noopener">GitHub</a>
        <a href="mailto:${email}" data-zh="邮件" data-en="Email">邮件</a>
      </span>
    </footer>
  </div>
  ${renderDock(pageType)}
  <div class="cmd-backdrop" id="cmdBackdrop" aria-hidden="true">
    <div class="cmd-modal" role="dialog" aria-modal="true" aria-label="命令面板">
      <div class="cmd-input-row">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" style="color:var(--ink-3)"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input class="cmd-input" id="cmdInput" type="text" placeholder="搜索文章、项目，或执行操作…" data-zh-placeholder="搜索文章、项目，或执行操作…" data-en-placeholder="Search posts, projects, or actions…">
        <button type="button" class="cmd-esc" id="cmdCloseBtn">ESC</button>
      </div>
      <div class="cmd-list" id="cmdList"></div>
    </div>
  </div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <script>window.ATELIER_PROJECTS=${safeProjectsJson};window.ATELIER_PROJECTS_CONFIG=${safeProjectsConfigJson};window.ATELIER_PROJECTS_OVERRIDES=${safeProjectsOverridesJson};window.ATELIER_SITE_PULSE=${safeSitePulseJson};window.ATELIER_SHORT_NOTES=${safeShortJson};${pageType === 'home' || pageType === 'post' ? `window.ATELIER_QUOTES=${safeQuotesJson};` : ''}</script>
  <script src="/assets/js/atelier.js?v=${jsVer}" defer></script>
</body>
</html>`;

// Clean stale theme assets
for (const legacy of [
  path.join(root, 'assets/css/web1.css'),
  path.join(root, 'assets/js/web1.js'),
  path.join(root, 'assets/css/nightlog.css'),
  path.join(root, 'assets/js/nightlog.js'),
  path.join(out, 'assets/css/web1.css'),
  path.join(out, 'assets/js/web1.js'),
  path.join(out, 'assets/css/nightlog.css'),
  path.join(out, 'assets/js/nightlog.js')
]) {
  if (fs.existsSync(legacy)) fs.unlinkSync(legacy);
}

// 1. Home page
const categories = [
  { key: '全部', zh: '全部', en: 'All' },
  { key: '生活杂记', zh: '生活杂记', en: 'Life & Notes' },
  { key: 'C / C++', zh: 'C / C++', en: 'C / C++' },
  { key: 'Python', zh: 'Python', en: 'Python' },
  { key: '影视记录', zh: '影视记录', en: 'Film Notes' },
  { key: '游戏', zh: '游戏', en: 'Games' }
];

const renderGamesPanel = () => `<div class="games-panel" id="gamesPanel" hidden>
  <div class="game-cards">
    ${games.map(g => `<article class="game-card">
      <div class="game-card-head">
        <div>
          <h3><span data-zh="${esc(g.name)}" data-en="${esc(g.nameEn || g.name)}">${esc(g.name)}</span></h3>
          <div class="game-sub" data-zh="${esc(g.subtitle)}" data-en="${esc(g.subtitleEn || g.subtitle)}">${esc(g.subtitle)}</div>
        </div>
        <span class="proj-card-year">${esc(g.year)}</span>
      </div>
      <div class="game-meta-box">
        <div class="game-meta-top">
          <span class="game-model-badge" data-zh="${esc(g.modelBadge)}" data-en="${esc(g.modelBadgeEn || g.modelBadge)}">${esc(g.modelBadge)}</span>
          <span class="game-date">${esc(g.date)}</span>
        </div>
        <div class="game-prompt-row">
          <span class="game-prompt-label" data-zh="提示词" data-en="Prompt">提示词</span>
          <code class="game-prompt-code">${esc(g.prompt)}</code>
          <button type="button" class="game-copy-prompt" data-copy-prompt="${esc(g.prompt)}" data-zh="复制" data-en="Copy">复制</button>
        </div>
      </div>
      <p class="game-desc" data-zh="${esc(g.desc)}" data-en="${esc(g.descEn || g.desc)}">${esc(g.desc)}</p>
      <div class="game-specs">
        <code data-zh="${esc(g.tech)}" data-en="${esc(g.techEn || g.tech)}">${esc(g.tech)}</code>
        <div class="game-controls" data-zh="${esc(g.controls)}" data-en="${esc(g.controlsEn || g.controls)}">${esc(g.controls)}</div>
      </div>
      <div class="game-card-foot">
        <a class="game-play-btn" href="${esc(g.url)}" target="_blank" rel="noopener"><span data-zh="开始游玩" data-en="Play Now">开始游玩</span> ${ICONS.arrowUpRight}</a>
      </div>
    </article>`).join('')}
  </div>
</div>`;

const homeBody = `
  ${renderTopHeader()}
  <section class="bento" aria-label="交互工作台">
    <div class="tile">
      <div class="tile-head">
        <span class="tile-label">${ICONS.layers} <span data-zh="最近文章" data-en="Recent Writing">最近文章</span></span>
        <span class="tile-hint" id="stackCounter">1 / ${shortNotesData.length}</span>
      </div>
      <div class="stack-stage" id="stackStage"></div>
    </div>
    <div class="tile">
      <div class="tile-head">
        <span class="tile-label">${ICONS.spark} <span data-zh="正在折腾" data-en="Building">正在折腾</span></span>
        <span class="tile-hint" id="bentoProjHint" data-zh="${projects.length} 个项目 · 按热度" data-en="${projects.length} · by activity">${projects.length} 个项目 · 按热度</span>
      </div>
      <div class="mini-proj-list" id="miniProjList">
        ${projects.slice(0, maxBentoProjects).map((p, idx) => {
          const act = formatActivity(p.pushedAt, p.year);
          const rightLabelZh = p.latestRelease || act.zh;
          const rightLabelEn = p.latestRelease || act.en;
          return `<a class="mini-proj-item ${idx === 0 ? 'is-hot' : ''}" href="${esc(p.url)}" target="_blank" rel="noopener"><span class="mini-proj-name">${idx === 0 ? '<span class="pulse-dot" aria-hidden="true"></span>' : ''}<span data-zh="${esc(p.name)}" data-en="${esc(p.nameEn || p.name)}">${esc(p.name)}</span></span><span class="mini-proj-right">${idx === 0 ? `<span class="mini-proj-badge" data-zh="${esc(rightLabelZh)}" data-en="${esc(rightLabelEn)}">${esc(rightLabelZh)}</span>` : `<span data-zh="${esc(rightLabelZh)}" data-en="${esc(rightLabelEn)}">${esc(rightLabelZh)}</span>`}<span class="mini-proj-arrow">${ICONS.arrowUpRight}</span></span></a>`;
        }).join('')}
      </div>
    </div>
    <div class="tile mascot-tile" id="mascotTile">
      <div class="tile-head">
        <span class="tile-label"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/></svg> <span data-zh="句读" data-en="Lines">句读</span></span>
        <span class="tile-hint" id="mascotCount">0</span>
      </div>
      <div class="mascot-stage">
        <button type="button" class="slip-window" id="mascotSlip" title="点击复制这句话">
          <div class="slip-viewport"><p class="slip-text" id="mascotQuoteText">世间所有的相遇，都是久别重逢。</p></div>
          <div class="slip-foot">
            <span class="slip-src" id="mascotQuoteSrc">—— 《一代宗师》</span>
            <span class="slip-seal" id="mascotSeal">句</span>
          </div>
        </button>
        <button type="button" class="mascot-btn" id="mascotBtn" aria-label="戳一下天线小人换一句">
          ${renderMascotSvg('home-mascot-svg')}
        </button>
      </div>
    </div>
  </section>

  <section id="writing" aria-label="写作与笔记">
    <div class="section-top">
      <h2 class="section-title"><span data-zh="写作与笔记" data-en="Writing &amp; Notes">写作与笔记</span> <span class="section-count" id="writingCount">${posts.length}</span></h2>
      <div class="cat-tabs" id="catTabs">
        <div class="cat-glider" id="catGlider"></div>
        ${categories.map(c => `<button type="button" class="cat-tab ${c.key === '全部' ? 'active' : ''}" data-cat="${esc(c.key)}" data-zh="${esc(c.zh)}" data-en="${esc(c.en)}">${esc(c.zh)}</button>`).join('')}
      </div>
    </div>
    <div class="writing-list" id="writingList">
      <div class="writing-highlight" id="writingHighlight"></div>
      ${posts.map(post => `<a class="writing-row" href="${post.url}" data-category="${esc(post.category)}">
        <div class="row-main">
          <span class="row-title" data-zh="${esc(post.title)}" data-en="${esc(post.titleEn || post.title)}">${esc(post.title)}</span>
          <span class="row-tag ${post.isShort ? 'short-dot' : ''}" data-zh="${post.isShort ? '短记' : esc(post.category)}" data-en="${post.isShort ? 'Short' : esc(post.categoryEn)}">${post.isShort ? '短记' : esc(post.category)}</span>
        </div>
        <div class="row-meta">
          <span class="row-min" data-zh="${post.isShort ? `${post.charCount} 字` : `${post.readMin} min`}" data-en="${post.isShort ? `${post.charCount} chars` : `${post.readMin} min`}">${post.isShort ? `${post.charCount} 字` : `${post.readMin} min`}</span>
          <time datetime="${post.date}">${post.date}</time>
        </div>
      </a>`).join('')}
    </div>
    ${renderGamesPanel()}
  </section>

  <section class="projects-section" id="projects" aria-label="独立项目">
    <div class="section-top">
      <h2 class="section-title"><span data-zh="独立项目与折腾" data-en="Indie Projects &amp; Experiments">独立项目与折腾</span> <span class="section-count" id="projectsCount">${projects.length}</span></h2>
      <a class="section-more" href="https://github.com/${esc(projectsConfig.githubUser || 'gosleeper')}?tab=repositories" target="_blank" rel="noopener"><span data-zh="全部仓库" data-en="All repos">全部仓库</span> ${ICONS.arrowUpRight}</a>
    </div>
    <div class="proj-cards" id="projCards">
      ${projects.map((p, idx) => {
        if (idx === 0) {
          const act = formatActivity(p.pushedAt, p.year);
          const starsHtml = Number(p.stars) > 0 ? `<span class="proj-stat-text">★ ${Number(p.stars)}</span>` : '';
          return `<article class="proj-card proj-card-featured">
        <div class="proj-featured-kicker">
          <span class="proj-hot-pill"><span class="pulse-dot" aria-hidden="true"></span><span data-zh="主力迭代" data-en="Active Build">主力迭代</span></span>
          ${p.latestRelease ? `<span class="proj-ver-pill">${esc(p.latestRelease)}</span>` : ''}
          <span class="proj-stat-text" data-zh="${esc(act.zh)}" data-en="${esc(act.en)}">${esc(act.zh)}</span>
          ${starsHtml}
        </div>
        <div class="proj-card-top"><h3><a class="proj-featured-title-link" href="${esc(p.url)}" target="_blank" rel="noopener" data-zh="${esc(p.name)}" data-en="${esc(p.nameEn || p.name)}">${esc(p.name)}</a></h3><span class="proj-card-year">${esc(p.year)}</span></div>
        <p data-zh="${esc(p.desc)}" data-en="${esc(p.descEn || p.desc)}">${esc(p.desc)}</p>
        <div class="proj-featured-foot">
          <code data-zh="${esc(p.tech)}" data-en="${esc(p.techEn || p.tech)}">${esc(p.tech)}</code>
          <div class="proj-featured-actions">
            ${p.releaseUrl ? `<a class="proj-cta-primary" href="${esc(p.releaseUrl)}" target="_blank" rel="noopener"><span data-zh="下载 ${esc(p.latestRelease || '最新版')}" data-en="Download ${esc(p.latestRelease || 'Latest')}">下载 ${esc(p.latestRelease || '最新版')}</span> ${ICONS.arrowUpRight}</a>` : ''}
            <a class="proj-cta-ghost" href="${esc(p.url)}" target="_blank" rel="noopener"><span>GitHub</span> ${ICONS.arrowUpRight}</a>
          </div>
        </div>
      </article>`;
        }
        const act = formatActivity(p.pushedAt, p.year);
        const metaParts = [
          p.latestRelease ? esc(p.latestRelease) : '',
          Number(p.stars) > 0 ? `★ ${Number(p.stars)}` : ''
        ].filter(Boolean);
        return `<a class="proj-card" href="${esc(p.url)}" target="_blank" rel="noopener">
        <div class="proj-card-top"><h3 data-zh="${esc(p.name)}" data-en="${esc(p.nameEn || p.name)}">${esc(p.name)}</h3><span class="proj-card-year"><span data-zh="${esc(act.zh)}" data-en="${esc(act.en)}">${esc(act.zh)}</span> ${ICONS.arrowUpRight}</span></div>
        <p data-zh="${esc(p.desc)}" data-en="${esc(p.descEn || p.desc)}">${esc(p.desc)}</p>
        <div class="proj-card-foot"><code data-zh="${esc(p.tech)}" data-en="${esc(p.techEn || p.tech)}">${esc(p.tech)}</code>${metaParts.length ? `<span class="proj-card-meta">${metaParts.join(' · ')}</span>` : ''}</div>
      </a>`;
      }).join('')}
    </div>
  </section>
`;

writeBoth('index.html', renderShell({
  pageType: 'home',
  title: '王耀祖 — gosleeper',
  description: '王耀祖 (gosleeper) 的个人空间：技术笔记、独立工具与真实日常。',
  canonical: '/',
  body: homeBody
}));

// 1B. Standalone Writing Page
const totalChars = posts.reduce((sum, p) => sum + p.charCount, 0);
const writingBody = `
  ${renderTopHeader()}
  <div class="page-header">
    <h2 data-zh="文章" data-en="Writing">文章</h2>
    <p data-zh="${posts.length} 篇 · ${totalChars.toLocaleString('zh-CN')} 字" data-en="${posts.length} posts · ${totalChars.toLocaleString('en-US')} chars">${posts.length} 篇 · ${totalChars.toLocaleString('zh-CN')} 字</p>
  </div>
  <section id="writing" aria-label="全部文章列表">
    <div class="section-top">
      <h3 class="section-title"><span data-zh="时间线" data-en="Timeline">时间线</span> <span class="section-count" id="writingCount">${posts.length}</span></h3>
      <div class="cat-tabs" id="catTabs">
        <div class="cat-glider" id="catGlider"></div>
        ${categories.map(c => `<button type="button" class="cat-tab ${c.key === '全部' ? 'active' : ''}" data-cat="${esc(c.key)}" data-zh="${esc(c.zh)}" data-en="${esc(c.en)}">${esc(c.zh)}</button>`).join('')}
      </div>
    </div>
    <div class="writing-list" id="writingList">
      <div class="writing-highlight" id="writingHighlight"></div>
      ${posts.map(post => `<a class="writing-row writing-row-rich" href="${post.url}" data-category="${esc(post.category)}">
        <div class="row-col">
          <div class="row-main">
            <span class="row-title" data-zh="${esc(post.title)}" data-en="${esc(post.titleEn || post.title)}">${esc(post.title)}</span>
            <span class="row-tag ${post.isShort ? 'short-dot' : ''}" data-zh="${post.isShort ? '短记' : esc(post.category)}" data-en="${post.isShort ? 'Short' : esc(post.categoryEn)}">${post.isShort ? '短记' : esc(post.category)}</span>
          </div>
          <p class="row-excerpt" data-zh="${esc(post.excerpt)}" data-en="${esc(post.excerptEn || post.excerpt)}">${esc(post.excerpt)}</p>
        </div>
        <div class="row-meta">
          <span class="row-min" data-zh="${post.isShort ? `${post.charCount} 字` : `${post.readMin} min`}" data-en="${post.isShort ? `${post.charCount} chars` : `${post.readMin} min`}">${post.isShort ? `${post.charCount} 字` : `${post.readMin} min`}</span>
          <time datetime="${post.date}">${post.date}</time>
        </div>
      </a>`).join('')}
    </div>
    ${renderGamesPanel()}
  </section>
`;
writeBoth('writing.html', renderShell({
  pageType: 'writing',
  title: '全部文章 — 王耀祖',
  description: '王耀祖的全部技术笔记、代码片段与生活随想',
  canonical: '/writing.html',
  body: writingBody
}));

// 2. Individual Post Pages
posts.forEach((post, index) => {
  const prev = posts[index + 1];
  const next = posts[index - 1];
  const circ = (2 * Math.PI * 8).toFixed(2);
  const postBody = `
    <div class="reader-sticky" id="readerSticky">
      <a class="reader-back" href="/">${ICONS.arrowLeft} <span data-zh="返回" data-en="Back">返回</span></a>
      <span class="reader-crumb-title" id="readerCrumbTitle" data-zh="${esc(post.title)}" data-en="${esc(post.titleEn || post.title)}">${esc(post.title)}</span>
      <div class="reader-tools">
        ${post.toc.length >= 2 ? `<button type="button" class="mini-tool" id="outlineBtn">${ICONS.list} <span data-zh="目录" data-en="Outline">目录</span></button>` : ''}
        <button type="button" class="mini-tool" id="proseFontBtn">无衬线</button>
        <div class="ring-wrap" title="阅读进度">
          <svg class="ring-svg" width="20" height="20" viewBox="0 0 20 20">
            <circle class="ring-track" cx="10" cy="10" r="8" stroke-width="2"/>
            <circle class="ring-fill" id="progressRing" cx="10" cy="10" r="8" stroke-width="2" stroke-dasharray="${circ}" stroke-dashoffset="${circ}"/>
          </svg>
        </div>
        ${post.toc.length >= 2 ? `<div class="outline-popover" id="outlinePopover" hidden>${post.toc.map(t => `<a href="#${esc(t.id)}" class="outline-item lvl-${t.level}"${t.lang ? ` data-i18n-block="${t.lang}"` : ''}>${esc(t.text)}</a>`).join('')}</div>` : ''}
      </div>
    </div>
    <article class="article-shell">
      <header class="article-head">
        <div class="article-kicker">
          <span>${post.date}</span><span>·</span><span data-zh="${esc(post.category)}" data-en="${esc(post.categoryEn)}">${esc(post.category)}</span><span>·</span><span data-zh="${post.charCount} 字 / 约 ${post.readMin} 分钟" data-en="${post.charCount} chars · ~${post.readMin} min read">${post.charCount} 字 / 约 ${post.readMin} 分钟</span>
        </div>
        <h1 class="article-h1" id="articleH1" data-zh="${esc(post.title)}" data-en="${esc(post.titleEn || post.title)}">${esc(post.title)}</h1>
        ${!post.isBilingual ? '<p class="lang-fallback-note" data-i18n-block="en">This post is written in Chinese.</p>' : ''}
      </header>
      <div class="prose" id="readerProse">${post.html}</div>
      <aside class="post-mascot" id="postMascot" aria-label="天线小人伴读">
        <button type="button" class="post-mascot-bubble" id="postMascotBubble" title="点击复制这句话" hidden>
          <p class="pm-text" id="postMascotText"></p>
          <div class="pm-foot"><span class="pm-src" id="postMascotSrc"></span><span class="slip-seal" id="postMascotSeal">句</span></div>
        </button>
        <button type="button" class="post-mascot-btn" id="postMascotBtn" aria-label="戳一下天线小人抽一句">${renderMascotSvg('post-mascot-svg', 58, 46)}</button>
      </aside>
      <section class="discussion-section" id="comments" aria-label="点赞与评论">
        <div class="discussion-head">
          <h2 class="discussion-title">${ICONS.message}<span data-zh="点赞与评论" data-en="Likes &amp; Comments">点赞与评论</span></h2>
        </div>
        <div
          class="giscus-mount"
          id="giscusMount"
          data-repo="${esc(GISCUS_CONFIG.repo)}"
          data-repo-id="${esc(GISCUS_CONFIG.repoId)}"
          data-category="${esc(GISCUS_CONFIG.category)}"
          data-category-id="${esc(GISCUS_CONFIG.categoryId)}"
          data-mapping="${esc(GISCUS_CONFIG.mapping)}"
          data-strict="${esc(GISCUS_CONFIG.strict)}"
          data-reactions-enabled="${esc(GISCUS_CONFIG.reactionsEnabled)}"
          data-emit-metadata="${esc(GISCUS_CONFIG.emitMetadata)}"
          data-input-position="${esc(GISCUS_CONFIG.inputPosition)}"
          data-lang="${esc(GISCUS_CONFIG.lang)}">
          <div class="giscus-loading" aria-hidden="true"><span></span><span></span></div>
          <noscript><p class="discussion-fallback">需要启用 JavaScript 才能加载评论与表情点赞，也可以前往 <a href="https://github.com/gosleeper/gosleeper.github.io/discussions" target="_blank" rel="noopener">GitHub Discussions</a> 参与讨论。</p></noscript>
        </div>
      </section>
      <nav class="post-neighbors" aria-label="相邻文章">
        ${prev ? `<a class="nb-card" href="${prev.url}"><small data-zh="← 更早 · ${prev.date}" data-en="← Older · ${prev.date}">← 更早 · ${prev.date}</small><strong data-zh="${esc(prev.title)}" data-en="${esc(prev.titleEn || prev.title)}">${esc(prev.title)}</strong></a>` : '<div></div>'}
        ${next ? `<a class="nb-card next" href="${next.url}"><small data-zh="更新 · ${next.date} →" data-en="Newer · ${next.date} →">更新 · ${next.date} →</small><strong data-zh="${esc(next.title)}" data-en="${esc(next.titleEn || next.title)}">${esc(next.title)}</strong></a>` : '<div></div>'}
      </nav>
    </article>
  `;
  const postFile = path.join(out, post.url.slice(1));
  fs.mkdirSync(path.dirname(postFile), { recursive: true });
  const finalPostHtml = post.isRawLayout
    ? post.html.replace(/[ \t]+$/gm, '')
    : renderShell({
        pageType: 'post',
        title: `${post.title} — 王耀祖`,
        description: post.excerpt,
        canonical: post.url,
        postId: post.id,
        body: postBody,
        extraHead: '\n  <link rel="preconnect" href="https://giscus.app" crossorigin>\n  <link rel="dns-prefetch" href="https://api.github.com">'
      }).replace(/[ \t]+$/gm, '');
  fs.writeFileSync(postFile, finalPostHtml, 'utf8');
});

// 3. Tags / Archive Page
const groups = posts.reduce((acc, post) => { (acc[post.rawTag] ??= []).push(post); return acc; }, {});
const tagsBody = `
  ${renderTopHeader()}
  <div class="page-header">
    <h2 data-zh="归档" data-en="Archive">归档</h2>
    <p data-zh="${Object.keys(groups).length} 个标签 · ${posts.length} 篇" data-en="${Object.keys(groups).length} tags · ${posts.length} posts">${Object.keys(groups).length} 个标签 · ${posts.length} 篇</p>
  </div>
  ${Object.entries(groups).map(([tag, list]) => `
    <section class="archive-group">
      <h3 class="archive-group-title">${esc(tag)} <span class="section-count">${list.length}</span></h3>
      <div class="archive-list">
        ${list.map(post => `<a class="archive-row" href="${post.url}"><strong data-zh="${esc(post.title)}" data-en="${esc(post.titleEn || post.title)}">${esc(post.title)}</strong><time datetime="${post.date}">${post.date}</time></a>`).join('')}
      </div>
    </section>
  `).join('')}
`;
writeBoth('tags.html', renderShell({
  pageType: 'tags',
  title: '文章归档 — 王耀祖',
  description: '按标签浏览王耀祖的技术笔记和生活记录',
  canonical: '/tags.html',
  body: tagsBody
}));

// 4. 404 Page
const lostBody = `
  ${renderTopHeader()}
  <section class="lost-card">
    <span class="lost-code">404 / NOT FOUND</span>
    <h1 data-zh="这页纸好像被风吹走了" data-en="This page drifted away in the wind">这页纸好像被风吹走了</h1>
    <p data-zh="可能是旧文章换了地方，或者输入了一个不存在的地址。你可以回到首页，或按 Ctrl K / ⌘K 搜一搜。" data-en="An older note may have moved, or the link doesn't exist. Return home or press Ctrl K / ⌘K to search.">可能是旧文章换了地方，或者输入了一个不存在的地址。你可以回到首页，或按 ⌘K 搜一搜。</p>
    <a class="pill-btn" href="/" data-zh="← 回到首页" data-en="← Back Home">← 回到首页</a>
  </section>
`;
writeBoth('404.html', renderShell({
  pageType: '404',
  title: '404 — 页面走丢了',
  description: '请求的页面不存在',
  canonical: '/404.html',
  body: lostBody
}));

// 5. Copy static assets (plus all assets/img recursively), search.json, rss.xml, .nojekyll
const copyDirRecursive = (srcDir, destDir) => {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyDirRecursive(src, dest);
    else if (entry.isFile()) fs.copyFileSync(src, dest);
  }
};
copyDirRecursive(path.join(root, 'assets/img'), path.join(out, 'assets/img'));
copyDirRecursive(path.join(root, 'games'), path.join(out, 'games'));
for (const asset of ['assets/css/atelier.css', 'assets/css/giscus-light.css', 'assets/css/giscus-dark.css', 'assets/js/atelier.js', 'favicon.ico']) {
  const dest = path.join(out, asset);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, asset), dest);
}
fs.writeFileSync(path.join(out, '.nojekyll'), '', 'utf8');

const searchJson = JSON.stringify(posts.map(({ title, titleEn, url, date, rawTag, category, categoryEn, excerpt, excerptEn, charCount, readMin, isShort, format }) => ({
  title, titleEn, url, date, tag: rawTag, category, categoryEn, excerpt, excerptEn, charCount, readMin, isShort, format
})), null, 2);
writeBoth('search.json', searchJson);

const rssXml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>王耀祖 — gosleeper</title><link>${siteUrl}</link><description>王耀祖的个人空间：技术笔记、独立工具与真实日常</description><language>zh-CN</language>${posts.map(post => `<item><title>${xml(post.title)}</title><link>${siteUrl}${post.url}</link><guid>${siteUrl}${post.url}</guid><pubDate>${new Date(`${post.date}T00:00:00+08:00`).toUTCString()}</pubDate><description>${xml(post.excerpt)}</description></item>`).join('')}</channel></rss>`;
writeBoth('rss.xml', rssXml);

console.log(`Built Craft Atelier site with ${posts.length} posts.`);
