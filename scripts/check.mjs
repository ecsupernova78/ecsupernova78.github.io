import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { build } from './build.mjs';
import { escape as escapeHtml, output, sitePages } from './site.mjs';

try {
  const profile = await build();
  const failures = [];
  const pages = new Map();
  for (const { file } of sitePages(profile)) pages.set(file, await readFile(path.join(output, file), 'utf8'));
  for (const [name, html] of pages) {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    if (new Set(ids).size !== ids.length) failures.push(`${name}: duplicate HTML IDs.`);
    if ([...html.matchAll(/<h1\b/g)].length !== 1) failures.push(`${name}: must contain one h1.`);
    const canonical = new URL(name === 'index.html' ? './' : name, profile.site.url || 'https://preview.invalid/').href;
    if (profile.site.url && !html.includes(`rel="canonical" href="${canonical}"`)) failures.push(`${name}: incorrect canonical URL.`);
    for (const nav of html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/g)) {
      if (/href="[^\"]*#/.test(nav[1])) failures.push(`${name}: navigation must link to separate pages.`);
      if ([...nav[1].matchAll(/aria-current="page"/g)].length !== 1) failures.push(`${name}: navigation must identify the current page.`);
    }
    for (const match of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) {
      const value = match[1].replace(/&amp;/g, '&');
      if (!value) { failures.push(`${name}: empty link.`); continue; }
      if (/^(?:https:|mailto:)/.test(value)) continue;
      const url = new URL(value, `https://preview.invalid/${name}`);
      const localName = decodeURIComponent(url.pathname).slice(1) || 'index.html';
      const resolved = path.resolve(output, localName);
      if (!resolved.startsWith(output + path.sep)) { failures.push(`${name}: link escapes output: ${value}`); continue; }
      try { if (!(await stat(resolved)).isFile()) throw new Error(); } catch { failures.push(`${name}: missing local target: ${value}`); }
      if (url.hash && pages.has(localName)) {
        const targetId = decodeURIComponent(url.hash.slice(1));
        if (!pages.get(localName).includes(`id="${targetId}"`)) failures.push(`${name}: missing anchor: ${value}`);
      }
    }
    for (const match of html.matchAll(/<img\b[^>]*>/g)) {
      if (!/\balt="[^"]+"/.test(match[0])) failures.push(`${name}: image needs descriptive alt text.`);
    }
    if (profile.site.draft && !html.includes('noindex, nofollow')) failures.push(`${name}: draft must be excluded from search indexing.`);
    if (!profile.site.draft && html.includes('Working draft')) failures.push(`${name}: published page contains draft notice.`);
  }
  if (/<section[^>]*id="(?:research|publications|talks|software)"/.test(pages.get('index.html'))) failures.push('Home should contain only the profile introduction.');
  // Check the rendered selection separately from the full bibliographic record.
  const cv = pages.get('cv.html') || '';
  for (const [section, records] of [
    ['publications', [...profile.publications, ...profile.books]],
    ['presentations', [...profile.talks, ...profile.conferenceContributions]]
  ]) {
    const expected = records.filter(item => item.field === profile.cv.field);
    const fragment = cv.split(`id="${section}"`)[1]?.split('</section>')[0];
    const headings = [...(fragment || '').matchAll(/<h3>(.*?)<\/h3>/gs)].map(match => match[1]);
    if (Boolean(fragment) !== Boolean(expected.length) || headings.length !== expected.length ||
        expected.some((item, index) => headings[index] !== escapeHtml(item.title))) {
      failures.push(`cv.html: ${section} must contain only the ${profile.cv.field} records in profile order.`);
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
  console.log('Passed: content validation, CV selection, generated pages, unique headings/IDs, local links, anchors, assets, and draft metadata.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
