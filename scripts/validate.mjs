import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const postsDir = path.join(root, '_posts');
const outDir = path.join(root, 'docs');
const slash = value => value.split(path.sep).join('/');
const pad = value => String(value).padStart(2, '0');

const errors = [];
const warnings = [];

if (!fs.existsSync(postsDir)) errors.push('Missing _posts directory.');
if (!fs.existsSync(outDir)) errors.push('Missing docs output directory (run npm run build first).');

const parsePost = (filename, raw) => {
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const data = {};
  if (fm) {
    for (const line of fm[1].split(/\r?\n/)) {
      const field = line.match(/^([\w-]+):\s*(.*)$/);
      if (field) data[field[1]] = field[2].trim().replace(/^['"]|['"]$/g, '');
    }
  }
  const body = fm ? raw.slice(fm[0].length).trim() : raw.trim();
  const match = filename.match(/^(\d{4})-(\d{1,2})-(\d{1,2})-(.+)\.(md|html)$/i);
  const format = match ? match[5].toLowerCase() : null;
  const output = match ? `${match[1]}/${pad(match[2])}/${pad(match[3])}/${match[4]}.html` : null;
  return { data, body, format, output };
};

const postFiles = fs.existsSync(postsDir)
  ? fs.readdirSync(postsDir).filter(name => /\.(md|html)$/i.test(name)).sort()
  : [];

let mdPosts = 0;
let htmlPosts = 0;
const seenUrls = new Set();

for (const filename of postFiles) {
  const raw = fs.readFileSync(path.join(postsDir, filename), 'utf8').replace(/^\uFEFF/, '');
  const parsed = parsePost(filename, raw);
  if (parsed.format === 'md') mdPosts += 1;
  else if (parsed.format === 'html') htmlPosts += 1;

  if (!parsed.data.title) errors.push(`${filename}: missing title frontmatter.`);
  const textLen = parsed.body
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim().length;
  if (textLen < 20) errors.push(`${filename}: readable text body is shorter than 20 characters.`);

  if (!parsed.output) {
    warnings.push(`${filename}: filename does not match YYYY-MM-DD-slug.(md|html).`);
    continue;
  }
  if (seenUrls.has(parsed.output)) errors.push(`${filename}: duplicate generated URL ${parsed.output}.`);
  seenUrls.add(parsed.output);

  const generated = path.join(outDir, parsed.output);
  if (!fs.existsSync(generated)) {
    errors.push(`${filename}: missing generated output docs/${parsed.output}.`);
  } else if (fs.statSync(generated).size < 300) {
    errors.push(`${filename}: generated output docs/${parsed.output} is suspiciously small.`);
  }
}

const htmlFiles = [];
const walk = dir => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.html$/i.test(entry.name)) htmlFiles.push(full);
  }
};
walk(outDir);

const assetPattern = /(?:src|href)=["'](\/(?:assets|favicon\.ico)[^"'#?]*)/g;
for (const htmlFile of htmlFiles) {
  const html = fs.readFileSync(htmlFile, 'utf8');
  for (const match of html.matchAll(assetPattern)) {
    const target = path.join(outDir, decodeURIComponent(match[1]).replace(/^[/\\]+/, ''));
    if (!fs.existsSync(target)) {
      errors.push(`${slash(path.relative(outDir, htmlFile))}: missing local asset ${match[1]}.`);
    }
  }
}

const searchPath = path.join(outDir, 'search.json');
if (fs.existsSync(searchPath)) {
  try {
    const list = JSON.parse(fs.readFileSync(searchPath, 'utf8'));
    if (!Array.isArray(list)) {
      errors.push('docs/search.json is not an array.');
    } else {
      if (list.length !== postFiles.length) {
        errors.push(`docs/search.json has ${list.length} entries for ${postFiles.length} posts.`);
      }
      for (const item of list) {
        if (!item.excerpt || /<style|<script|\{\s*display\s*:|function\s*\(/i.test(item.excerpt)) {
          errors.push(`search.json entry "${item.title}" has missing or polluted excerpt.`);
        }
      }
    }
  } catch (err) {
    errors.push(`docs/search.json is invalid JSON: ${err.message}`);
  }
} else {
  errors.push('Missing docs/search.json.');
}

for (const mirror of ['index.html', 'writing.html', 'tags.html', '404.html', 'rss.xml', 'search.json']) {
  const rootFile = path.join(root, mirror);
  const outFile = path.join(outDir, mirror);
  if (!fs.existsSync(rootFile) || !fs.existsSync(outFile)) {
    warnings.push(`Mirror file missing in root or docs: ${mirror}`);
  } else if (!fs.readFileSync(rootFile).equals(fs.readFileSync(outFile))) {
    errors.push(`${mirror} differs between repository root and docs/${mirror}.`);
  }
}

let gamesCount = 0;
const gamesJsonPath = path.join(root, '_data', 'games.json');
if (fs.existsSync(gamesJsonPath)) {
  try {
    const games = JSON.parse(fs.readFileSync(gamesJsonPath, 'utf8'));
    if (Array.isArray(games)) {
      gamesCount = games.length;
      for (const game of games) {
        if (!game?.url) continue;
        const cleanUrl = String(game.url).split('#')[0].split('?')[0];
        if (!cleanUrl.startsWith('/')) continue;
        let rel = cleanUrl.replace(/^\//, '');
        if (rel.endsWith('/') || !rel) rel += 'index.html';
        const targetOut = path.join(outDir, rel);
        if (!fs.existsSync(targetOut)) {
          errors.push(`Game "${game.name || game.id || 'unknown'}" points to missing build artifact: docs/${rel}`);
        }
      }
    }
  } catch (err) {
    errors.push(`Invalid _data/games.json: ${err.message}`);
  }
}

const summary = {
  repo: root,
  posts: postFiles.length,
  mdPosts,
  htmlPosts,
  games: gamesCount,
  htmlPages: htmlFiles.length,
  errors,
  warnings
};
console.log(JSON.stringify(summary, null, 2));
if (errors.length) process.exitCode = 1;
