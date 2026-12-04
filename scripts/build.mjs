import { mkdir, cp, writeFile, rm, realpath } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, output, readProfile, hasCv, renderHome, renderCv, renderNotFound } from './site.mjs';

export async function build({ production = false } = {}) {
  const profile = await readProfile({ production });
  // Rebuild only this project's generated dist. Verify the actual path before
  // deleting it, including refusing a symlink or junction outside the workspace.
  const expected = path.join(await realpath(root), 'dist');
  let existing;
  try { existing = await realpath(output); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (existing && existing.toLowerCase() !== expected.toLowerCase()) throw new Error('Refusing to replace an output directory outside the project.');
  if (path.resolve(output).toLowerCase() !== path.resolve(root, 'dist').toLowerCase()) throw new Error('Unexpected output directory.');
  if (existing) await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(path.join(root, 'assets'), path.join(output, 'assets'), { recursive: true });
  const siteUrl = profile.site.url.replace(/\/?$/, '/');
  const canIndex = !profile.site.draft && Boolean(profile.site.url);
  const robots = canIndex ? `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap.xml', siteUrl).href}\n` : 'User-agent: *\nDisallow: /\n';
  await Promise.all([
    writeFile(path.join(output, 'index.html'), renderHome(profile)),
    ...(hasCv(profile) ? [writeFile(path.join(output, 'cv.html'), renderCv(profile))] : []),
    writeFile(path.join(output, '404.html'), renderNotFound(profile)),
    writeFile(path.join(output, 'robots.txt'), robots),
    writeFile(path.join(output, '.nojekyll'), '')
  ]);
  if (canIndex) {
    const xmlEscape = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const pages = ['./', ...(hasCv(profile) ? ['cv.html'] : [])].map(page => `<url><loc>${xmlEscape(new URL(page, siteUrl).href)}</loc><lastmod>${profile.site.updated}</lastmod></url>`).join('');
    await writeFile(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages}</urlset>`);
  }
  return profile;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const profile = await build({ production: process.argv.includes('--production') });
    console.log(`Built ${profile.name}'s ${profile.site.draft ? 'draft' : 'homepage'} in dist/.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
