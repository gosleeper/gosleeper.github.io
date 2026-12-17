import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const configPath = path.join(root, '_data/projects-config.json');
const overridesPath = path.join(root, '_data/projects-overrides.json');
const projectsPath = path.join(root, '_data/projects.json');
const pulsePath = path.join(root, '_data/site-pulse.json');

const config = fs.existsSync(configPath)
  ? JSON.parse(fs.readFileSync(configPath, 'utf8'))
  : { githubUser: 'gosleeper', maxBento: 4, maxVisible: 9, excludeRepos: ['gosleeper', 'gosleeper.github.io'] };

const overrides = fs.existsSync(overridesPath)
  ? JSON.parse(fs.readFileSync(overridesPath, 'utf8'))
  : {};

const existing = fs.existsSync(projectsPath)
  ? JSON.parse(fs.readFileSync(projectsPath, 'utf8'))
  : [];

export function computeHeatScore(p, nowMs = Date.now()) {
  const ref = p.pushedAt || (p.year ? `${p.year}-01-01T00:00:00Z` : '');
  const ts = ref ? Date.parse(ref) : NaN;
  const daysAgo = Number.isFinite(ts) ? Math.max(0, (nowMs - ts) / 86400000) : 365;
  const recency = 100 * Math.exp(-daysAgo / 35);
  const community = Math.min(35, (Number(p.stars) || 0) * 8 + (Number(p.forks) || 0) * 5);
  const releaseBonus = p.latestRelease ? 12 : 0;
  const boost = Number(p.heatBoost) || 0;
  return Math.round((recency + community + releaseBonus + boost) * 10) / 10;
}

const ghHeaders = () => {
  const headers = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'gosleeper-blog-sync'
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
};

async function fetchGitHubJson(apiPath) {
  const url = `https://api.github.com/${apiPath.replace(/^\//, '')}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { headers: ghHeaders(), signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (fetchErr) {
    try {
      const out = execFileSync('gh', ['api', apiPath.replace(/^\//, '')], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 10000,
        windowsHide: true
      });
      return JSON.parse(out);
    } catch (_) {
      throw fetchErr;
    }
  }
}

async function main() {
  const user = config.githubUser || 'gosleeper';
  const excludes = new Set((config.excludeRepos || []).map(r => String(r).toLowerCase()));
  let repos = null;

  try {
    repos = await fetchGitHubJson(`users/${encodeURIComponent(user)}/repos?sort=pushed&direction=desc&per_page=50&type=owner`);
  } catch (err) {
    console.warn(`[sync-projects] Warning: failed to fetch GitHub repos (${err.message}); keeping existing _data/projects.json intact.`);
  }

  const nowMs = Date.now();
  let finalProjects = [];

  if (Array.isArray(repos)) {
    const activeRepos = repos
      .filter(r =>
        r && !r.private && !r.fork && !r.archived &&
        !excludes.has(String(r.name || '').toLowerCase()) &&
        !excludes.has(String(r.full_name || '').toLowerCase())
      )
      .sort((a, b) => String(b.pushed_at || '').localeCompare(String(a.pushed_at || '')));

    const releaseCache = new Map();
    for (const r of activeRepos.slice(0, 5)) {
      try {
        const rel = await fetchGitHubJson(`repos/${r.full_name}/releases/latest`);
        if (rel && rel.tag_name) {
          releaseCache.set(String(r.full_name).toLowerCase(), {
            tag: rel.tag_name,
            url: rel.html_url || `${r.html_url}/releases/latest`
          });
        }
      } catch (_) {}
    }

    finalProjects = activeRepos.map(r => {
      const fullLower = String(r.full_name || '').toLowerCase();
      const ov = overrides[fullLower] || {};
      const relInfo = releaseCache.get(fullLower);
      const pushedYear = r.pushed_at ? String(new Date(r.pushed_at).getUTCFullYear()) : String(new Date().getUTCFullYear());
      const topics = Array.isArray(r.topics) ? r.topics.slice(0, 2) : [];
      const defaultTech = [r.language, ...topics, '开源项目'].filter(Boolean).join(' · ') || 'Open Source';
      const defaultTechEn = [r.language, ...topics, 'Open Source'].filter(Boolean).join(' · ') || 'Open Source';

      const webHome = r.homepage && !/^https?:\/\/github\.com\//i.test(r.homepage) ? r.homepage : '';
      const entry = {
        repo: r.full_name,
        name: ov.name || r.name,
        nameEn: ov.nameEn || ov.name || r.name,
        tech: ov.tech || defaultTech,
        techEn: ov.techEn || ov.tech || defaultTechEn,
        language: r.language || '',
        year: pushedYear,
        pushedAt: r.pushed_at || new Date().toISOString(),
        stars: Number(r.stargazers_count) || 0,
        forks: Number(r.forks_count) || 0,
        ...(relInfo ? { latestRelease: relInfo.tag, releaseUrl: relInfo.url } : {}),
        desc: ov.desc || r.description || `${r.name} 开源项目。`,
        descEn: ov.descEn || r.description || `Open-source project ${r.name}.`,
        url: ov.url || webHome || r.html_url,
        repoUrl: r.html_url,
        ...(ov.heatBoost ? { heatBoost: Number(ov.heatBoost) } : {})
      };
      entry.heatScore = computeHeatScore(entry, nowMs);
      return entry;
    }).sort((a, b) => (b.heatScore - a.heatScore) || String(b.pushedAt || '').localeCompare(String(a.pushedAt || '')));

    fs.writeFileSync(projectsPath, JSON.stringify(finalProjects, null, 2) + '\n', 'utf8');
  } else {
    finalProjects = existing
      .map(p => ({ ...p, heatScore: computeHeatScore(p, nowMs) }))
      .sort((a, b) => (b.heatScore - a.heatScore) || String(b.pushedAt || '').localeCompare(String(a.pushedAt || '')));
  }

  const totalStars = finalProjects.reduce((sum, p) => sum + (Number(p.stars) || 0), 0);
  const recentActiveCount = finalProjects.filter(p => {
    const ts = p.pushedAt ? Date.parse(p.pushedAt) : NaN;
    return Number.isFinite(ts) && (nowMs - ts) <= 14 * 86400000;
  }).length;
  const top = finalProjects[0] || null;
  const pulse = {
    syncedAt: new Date(nowMs).toISOString(),
    githubUser: user,
    publicRepos: finalProjects.length,
    totalStars,
    recentActiveCount,
    activeProject: top ? {
      name: top.name,
      nameEn: top.nameEn || top.name,
      shortName: String(top.name || '').split(/\s*[·—-]\s*/)[0].trim() || top.name,
      shortNameEn: String(top.nameEn || top.name || '').split(/\s*[·—-]\s*/)[0].trim() || top.nameEn || top.name,
      repo: top.repo || '',
      url: top.url,
      pushedAt: top.pushedAt || '',
      latestRelease: top.latestRelease || ''
    } : null
  };
  fs.writeFileSync(pulsePath, JSON.stringify(pulse, null, 2) + '\n', 'utf8');

  console.log(`Synced ${finalProjects.length} GitHub public projects (totalStars=${totalStars}). Top: ${top?.name || 'none'} (heat=${top?.heatScore ?? 0})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  main();
}
