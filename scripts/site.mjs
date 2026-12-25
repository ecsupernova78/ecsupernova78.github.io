import { readFile, access, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const output = path.join(root, 'dist');
const assetRoot = path.join(root, 'assets');
const additionalLists = ['conferenceContributions', 'books', 'teaching', 'training', 'service', 'ongoingProjects'];
export const escape = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

export function validUrl(value, allowLocal = true) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  if (value.startsWith('https://')) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch { return false; }
  }
  return allowLocal && /^assets\/[a-zA-Z0-9][a-zA-Z0-9._/ -]*$/.test(value)
    && !value.split('/').includes('..');
}

export async function readProfile({ production = false } = {}) {
  const profile = JSON.parse(await readFile(path.join(root, 'content/profile.json'), 'utf8'));
  for (const key of additionalLists) profile[key] ??= [];
  const errors = [];
  const requireText = (value, label) => {
    if (typeof value !== 'string' || !value.trim()) errors.push(`${label} is required.`);
  };
  requireText(profile.name, 'name');
  requireText(profile.role, 'role');
  requireText(profile.institution?.name, 'institution.name');
  requireText(profile.introduction, 'introduction');
  requireText(profile.site?.description, 'site.description');
  requireText(profile.cv?.field, 'cv.field');
  if (typeof profile.site?.draft !== 'boolean') errors.push('site.draft must be true or false.');
  if (!['en', 'ko'].includes(profile.site?.language)) errors.push('site.language must be en or ko.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.site?.updated || '') || Number.isNaN(Date.parse(profile.site.updated))) {
    errors.push('site.updated must be an ISO date (YYYY-MM-DD).');
  }
  if (profile.email && !/^[^\s@<>"?]+@[^\s@<>"?]+\.[^\s@<>"?]+$/.test(profile.email)) {
    errors.push('email must be a valid public email address.');
  }
  for (const key of ['about', 'research', 'publications', 'talks', 'software', 'education', 'experience', 'awards', ...additionalLists]) {
    if (!Array.isArray(profile[key])) errors.push(`${key} must be an array.`);
  }
  const urls = [
    ['site.url', profile.site?.url, false],
    ['institution.url', profile.institution?.url, false],
    ['cv.url', profile.cv?.url, true],
    ['portrait.src', profile.portrait?.src, true],
    ...Object.entries(profile.profiles || {}).map(([key, value]) => [`profiles.${key}`, value, false])
  ];
  if (profile.portrait?.src && !profile.portrait.alt?.trim()) errors.push('portrait.alt is required for a portrait.');
  for (const key of ['research', 'publications', 'talks', 'software', 'education', 'experience', 'awards', ...additionalLists]) {
    for (const [index, item] of (Array.isArray(profile[key]) ? profile[key] : []).entries()) {
      requireText(item.title, `${key}[${index}].title`);
      if (key === 'ongoingProjects') requireText(item.project, `ongoingProjects[${index}].project`);
      if (['publications', 'talks', 'conferenceContributions'].includes(key)) {
        requireText(item.field, `${key}[${index}].field`);
        requireText(item.authors, `${key}[${index}].authors`);
      }
      if (['talks', 'conferenceContributions'].includes(key)) {
        for (const field of ['date', 'type', 'venue', 'location']) {
          requireText(item[field], `${key}[${index}].${field}`);
        }
      }
      if (item.contributions) {
        if (!Array.isArray(item.contributions)) errors.push(`${key}[${index}].contributions must be an array.`);
        else for (const contribution of item.contributions) {
          requireText(contribution.project, 'contribution.project');
          requireText(contribution.work, 'contribution.work');
        }
      }
      if (item.links && !Array.isArray(item.links)) {
        errors.push(`${key}[${index}].links must be an array.`);
        continue;
      }
      for (const [linkIndex, link] of (item.links || []).entries()) {
        requireText(link.label, `${key}[${index}].links[${linkIndex}].label`);
        requireText(link.url, `${key}[${index}].links[${linkIndex}].url`);
        urls.push([`${key}[${index}].links[${linkIndex}].url`, link.url, true]);
      }
    }
  }
  for (const [label, value, allowLocal] of urls) {
    if (!validUrl(value, allowLocal)) errors.push(`${label}: use an HTTPS URL or a path inside assets/.`);
    if (typeof value === 'string' && value.startsWith('assets/') && validUrl(value, true)) {
      try {
        const resolved = path.resolve(root, value);
        if (!resolved.startsWith(assetRoot + path.sep) || !(await stat(resolved)).isFile()) throw new Error();
        await access(resolved);
      } catch { errors.push(`${label}: local asset does not exist: ${value}`); }
    }
  }
  const talkIds = new Set();
  for (const item of [profile.talks, profile.conferenceContributions].flatMap(items => Array.isArray(items) ? items : [])) {
    if (!item.id) continue;
    if (!/^[a-z][a-z0-9-]*$/.test(item.id) || talkIds.has(item.id)) errors.push(`Invalid or duplicate talk id: ${item.id}`);
    talkIds.add(item.id);
  }
  for (const item of Array.isArray(profile.research) ? profile.research : []) {
    if (item.details && (!Array.isArray(item.details) || item.details.some(value => typeof value !== 'string'))) errors.push(`${item.title}: details must be an array of paragraphs.`);
    if (item.relatedTalks && !Array.isArray(item.relatedTalks)) errors.push(`${item.title}: relatedTalks must be an array.`);
    else for (const id of item.relatedTalks || []) if (!talkIds.has(id)) errors.push(`${item.title}: unknown related talk ${id}.`);
  }
  if (production) {
    if (profile.site.draft) errors.push('Production publishing requires site.draft = false after the content is reviewed.');
    if (!profile.site.url) errors.push('Production publishing requires the final HTTPS address in site.url.');
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return profile;
}

const link = (url, label, className = '') => `<a href="${escape(url)}"${className ? ` class="${className}"` : ''}>${escape(label)}</a>`;
const links = (items = []) => items.length ? `<ul class="text-links">${items.map(item => `<li>${link(item.url, item.label)}</li>`).join('')}</ul>` : '';
const paragraphs = (items = []) => items.map(item => `<p>${escape(item)}</p>`).join('');

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthPattern = new RegExp(`\\b(${months.join('|')})\\b`, 'g');
export function dateMarkup(value = '') {
  // Keep every visible character, including shared months/years in ranges.
  // A year-only record stays a year; no unknown month is invented.
  const label = String(value);
  const sharedYear = label.match(/\b\d{4}\b/g)?.at(-1);
  const sharedMonth = [...label.matchAll(monthPattern)].at(-1)?.[0];
  return label.split('–').map(part => {
    if (!part || part === 'present') return escape(part);
    const year = part.match(/\b\d{4}\b/)?.[0] || sharedYear;
    const month = [...part.matchAll(monthPattern)][0]?.[0] || (part.match(/^\d{1,2}$/) ? sharedMonth : undefined);
    const day = part.match(/^(\d{1,2})(?:\s|$)/)?.[1];
    if (!year) return escape(part);
    const iso = year + (month ? `-${String(months.indexOf(month) + 1).padStart(2, '0')}${day ? `-${day.padStart(2, '0')}` : ''}` : '');
    return `<time datetime="${iso}">${escape(part)}</time>`;
  }).join('–');
}

function academicLinks(profile) {
  const labels = { googleScholar: 'Google Scholar', orcid: 'ORCID', ads: 'NASA ADS', github: 'GitHub' };
  return Object.entries(labels).filter(([key]) => profile.profiles[key]).map(([key, label]) => ({ label, url: profile.profiles[key] }));
}

export function hasCv(profile) {
  return Boolean(profile.site.draft || profile.cv.url || profile.education.length || profile.experience.length || profile.awards.length);
}

export function sitePages(profile) {
  return [
    { key: 'home', label: 'Home', title: '', file: 'index.html', url: './', render: renderHome },
    ...(profile.research.length || profile.ongoingProjects.length || profile.software.length ? [{ key: 'research', label: 'Research', title: 'Research', file: 'research.html', url: 'research.html', render: renderResearch }] : []),
    ...(profile.publications.length || profile.books.length ? [{ key: 'publications', label: 'Publications', title: 'Publications', file: 'publications.html', url: 'publications.html', render: renderPublications }] : []),
    ...(profile.talks.length || profile.conferenceContributions.length ? [{ key: 'talks', label: 'Talks & posters', title: 'Talks & posters', file: 'talks.html', url: 'talks.html', render: renderTalks }] : []),
    ...(hasCv(profile) ? [{ key: 'cv', label: 'CV', title: 'Curriculum vitae', file: 'cv.html', url: 'cv.html', render: renderCv }] : [])
  ];
}

function navigation(profile, page) {
  return sitePages(profile).map(item => `<a href="${item.url}"${page === item.key ? ' aria-current="page"' : ''}>${escape(item.label)}</a>`).join('');
}

function document(profile, page, body) {
  const pageInfo = sitePages(profile).find(item => item.key === page);
  const title = `${pageInfo.title ? `${pageInfo.title} | ` : ''}${profile.name} | ${profile.institution.name}`;
  const siteUrl = profile.site.url ? profile.site.url.replace(/\/?$/, '/') : '';
  const canonical = siteUrl ? new URL(pageInfo.url, siteUrl).href : '';
  const schema = {
    '@context': 'https://schema.org', '@type': 'Person', name: profile.name,
    alternateName: profile.nativeName, jobTitle: profile.role,
    affiliation: { '@type': 'CollegeOrUniversity', name: profile.institution.name, url: profile.institution.url },
    ...(siteUrl ? { url: siteUrl } : {}),
    ...(profile.email ? { email: profile.email } : {}),
    sameAs: academicLinks(profile).map(item => item.url)
  };
  return `<!doctype html>
<html lang="${profile.site.language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(profile.site.description)}">
  <meta name="theme-color" content="${page === 'home' ? '#10151d' : '#ffffff'}">
  ${profile.site.draft ? '<meta name="robots" content="noindex, nofollow">' : ''}
  ${canonical ? `<link rel="canonical" href="${escape(canonical)}">` : ''}
  <meta property="og:type" content="profile">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(profile.site.description)}">
  <meta property="og:image" content="https://ecsupernova78.github.io/assets/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  ${canonical ? `<meta property="og:url" content="${escape(canonical)}">` : ''}
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/styles.css">
  <script src="assets/site.js" defer></script>
  <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>
</head>
<body class="page-${page}">
  <a class="skip-link" href="#main">Skip to content</a>
  ${profile.site.draft ? '<aside class="draft-banner"><span class="container">Working draft <span class="draft-detail">· CV and academic links to follow</span></span></aside>' : ''}
  <header class="site-header">
    <div class="header-inner container">
    <a class="site-name" href="./">${escape(profile.name)}</a>
    <nav class="desktop-nav" aria-label="Main navigation">${navigation(profile, page)}</nav>
    <details class="mobile-nav">
      <summary>Menu <span aria-hidden="true">+</span></summary>
      <nav aria-label="Mobile navigation">${navigation(profile, page)}</nav>
    </details>
    </div>
  </header>
  <main id="main" class="container" tabindex="-1">${body}</main>
  <footer class="site-footer container">
    <p>© ${profile.site.updated.slice(0, 4)} ${escape(profile.name)}<span class="footer-affiliation"> / ${escape(profile.institution.name)}</span></p>
  </footer>
  <p class="screen-reader-only" role="status" id="copy-status"></p>
</body>
</html>
`;
}

function section(id, title, content, subtitle = '', detailsUrl = '') {
  return `<section class="content-section" id="${id}" aria-labelledby="${id}-heading">
    <div class="section-label"><h2 id="${id}-heading">${title}</h2>${subtitle ? `<p>${escape(subtitle)}</p>` : ''}${detailsUrl ? `<p>${link(detailsUrl, 'Details →')}</p>` : ''}</div>
    <div class="section-content">${content}</div>
  </section>`;
}

function presentationMeta(item, context = '') {
  return [dateMarkup(item.date), escape(item.type), item.role && escape(item.role), escape(context)]
    .filter(Boolean).join(' · ');
}

function research(profile) {
  if (!profile.research.length) return '';
  return profile.research.map((item, index) => {
    const related = (item.relatedTalks || []).map(id => [...profile.talks, ...profile.conferenceContributions].find(talk => talk.id === id));
    return section(`research-${index + 1}`, escape(item.title), `
      ${item.focus ? `<h3 class="research-focus">${escape(item.focus)}</h3>` : ''}
      ${paragraphs([item.description, ...(item.details || [])])}
      ${related.length ? `<div class="related-work"><h3>Related presentations</h3><ul>${related.map(talk => `<li>${link(`talks.html#presentation-${talk.id}`, talk.title)}<span>${talk.status ? `${escape(talk.status)} · ` : ''}${presentationMeta(talk, talk.shortVenue || talk.venue)}</span></li>`).join('')}</ul></div>` : ''}
      ${links(item.links)}
    `);
  }).join('');
}

function ongoingProjects(profile) {
  if (!profile.ongoingProjects.length) return '';
  const groups = Map.groupBy(profile.ongoingProjects, item => item.project);
  const items = Array.from(groups, ([project, topics]) =>
    `<li><h3>${escape(project)}</h3><ul>${topics.map(topic => `<li>${escape(topic.title)}</li>`).join('')}</ul></li>`
  ).join('');
  return section('ongoing-projects', 'Ongoing projects', `<ul class="entry-list">${items}</ul>`, 'These projects are at the planning or data analysis stage.');
}

function publications(profile) {
  if (!profile.publications.length) return '';
  const items = profile.publications.map((item, index) => `<li class="publication">
    <p class="entry-meta">${dateMarkup(item.year)} · ${escape(item.field)}${item.language ? ` · ${escape(item.language)}` : ''}${item.status && item.status !== 'Published' ? ` · ${escape(item.status)}` : ''}</p>
    <h3>${escape(item.title)}</h3>
    ${item.originalTitle ? `<p class="original-title" lang="ko">${escape(item.originalTitle)}</p>` : ''}
    <p class="authors">${ownName(item.authors)}</p>
    <p class="venue">${escape(item.venue)}</p>
    ${links(item.links)}
    ${item.bibtex ? `<details class="citation"><summary>BibTeX</summary><pre id="bibtex-${index}">${escape(item.bibtex)}</pre><button type="button" data-copy-target="bibtex-${index}" hidden>Copy BibTeX</button></details>` : ''}
  </li>`).join('');
  return section('publications', 'Journal articles', `<ol class="entry-list publication-list">${items}</ol>`);
}

function presentationList(items, { cv = false, showField = false } = {}) {
  return `<ul class="entry-list${cv ? ' cv-list' : ''}">${items.map(item => {
    const byline = `<p class="authors">${ownName(item.authors)}</p>`;
    const collapseAuthors = !cv && item.role && item.authors.length > 100;
    const meta = presentationMeta(item, showField ? item.field : '');
    return `<li${!cv && item.id ? ` id="presentation-${escape(item.id)}"` : ''}>
      <p class="entry-meta">${item.status ? `<strong class="entry-status">${escape(item.status)}</strong> · ` : ''}${meta}</p>
      <h3>${escape(item.title)}</h3>${collapseAuthors ? '' : byline}
      <p class="venue">${escape(item.venue)} · ${escape(item.location)}</p>
      ${item.presenter ? `<p class="entry-description">Presented by ${escape(item.presenter)}.</p>` : ''}
      ${collapseAuthors ? `<details class="author-details"><summary>Authors</summary>${byline}</details>` : ''}
      ${cv ? '' : links(item.links)}
    </li>`;
  }).join('')}</ul>`;
}

function books(profile) {
  if (!profile.books.length) return '';
  return section('books', 'Books', `<ul class="entry-list">${profile.books.map(item => `<li>
    <p class="entry-meta">${dateMarkup(item.year)}${item.language ? ` · ${escape(item.language)}` : ''}</p><h3>${escape(item.title)}</h3>
    <p class="authors">${ownName(item.authors)}</p><p class="venue">${escape(item.venue)}</p>${links(item.links)}
  </li>`).join('')}</ul>`);
}

function software(profile, { cv = false } = {}) {
  if (!profile.software.length) return '';
  return section('software', 'Research software', profile.software.map(item => `<article class="software-item">
    <h3>${escape(item.title)}${item.subtitle ? ` <span class="native-subtitle" lang="ko">${escape(item.subtitle)}</span>` : ''}</h3>
    <p>${escape((cv && item.cvDescription) || item.description)}</p>${links(item.links)}
  </article>`).join(''));
}

function cvEntries(entries, education = false, compact = false) {
  return `<ul class="entry-list cv-list${compact ? ' compact' : ''}">${entries.map(item => `<li>
    <div class="entry-heading"><h3>${escape(education && item.type !== 'Visiting student' ? item.institution || item.title : item.title)}</h3>
    <p class="entry-meta">${dateMarkup(item.period || item.year || '')}</p></div>
    ${education && item.type !== 'Visiting student' ? `<p class="entry-institution">${escape(item.title)}</p>` : item.institution ? `<p class="entry-institution">${escape(item.institution)}</p>` : ''}
    ${item.description ? `<p class="entry-description">${escape(item.description)}</p>` : ''}
    ${(item.contributions || []).map(part => `<p class="entry-description"><strong>${escape(part.project)}</strong> · ${escape(part.work)}</p>`).join('')}${links(item.links)}
  </li>`).join('')}</ul>`;
}

function ownName(authors) {
  return String(authors).split(/(Eunchan Lee|이은찬)/g).map(value =>
    /^(Eunchan Lee|이은찬)$/.test(value) ? `<strong>${escape(value)}</strong>` : escape(value)
  ).join('');
}

function cvPublications(profile) {
  const articles = profile.publications.filter(item => item.field === profile.cv.field).map(item => `<li>
    <p class="entry-meta">${dateMarkup(item.year)}${item.language ? ` · ${escape(item.language)}` : ''}</p>
    <h3>${escape(item.title)}</h3><p class="authors">${ownName(item.authors)} · ${escape(item.venue)}</p>
  </li>`).join('');
  const bookItems = profile.books.filter(item => item.field === profile.cv.field).map(item => `<li>
    <p class="entry-meta">${dateMarkup(item.year)}</p><h3>${escape(item.title)}</h3>
    <p class="authors">${ownName(item.authors)} · ${escape(item.venue)}</p>
  </li>`).join('');
  if (!articles && !bookItems) return '';
  return section('publications', 'Publications', `${articles ? `<ul class="entry-list cv-list">${articles}</ul>` : ''}${bookItems ? `<p class="entry-meta"><strong>Books</strong></p><ul class="entry-list cv-list">${bookItems}</ul>` : ''}`, '', 'publications.html');
}

function cvPresentations(profile) {
  const main = profile.talks.filter(item => item.field === profile.cv.field);
  const coauthored = profile.conferenceContributions.filter(item => item.field === profile.cv.field);
  if (!main.length && !coauthored.length) return '';
  return section('presentations', 'Presentations', `${main.length ? presentationList(main, { cv: true }) : ''}
    ${coauthored.length ? `<p class="entry-meta"><strong>Co-authored conference contributions</strong></p>${presentationList(coauthored, { cv: true })}` : ''}`, '', 'talks.html');
}

function cvDownload(profile) {
  if (!profile.cv.url) return '';
  return `<div class="cv-download"><p><strong>Research CV</strong><span>PDF</span></p><div class="cv-actions">${link(profile.cv.url, 'View PDF', 'button-link')}<a class="button-link" href="${escape(profile.cv.url)}" download>Download</a></div></div>${profile.cv.note ? `<p class="small-note">${escape(profile.cv.note)}</p>` : ''}`;
}

export function renderHome(profile) {
  const portrait = profile.portrait.src ? `<figure class="portrait"><img src="${escape(profile.portrait.src)}" alt="${escape(profile.portrait.alt)}" width="320" height="360">${profile.portrait.caption ? `<figcaption>${escape(profile.portrait.caption)}</figcaption>` : ''}</figure>` : '';
  const intro = `<section class="introduction container${portrait ? ' with-portrait' : ''}" id="about" aria-labelledby="name-heading">
    <div class="identity">
      <p class="eyebrow">${escape(profile.department)}, ${escape(profile.institution.name)}</p>
      <h1 id="name-heading">${escape(profile.name)}</h1>
      ${profile.nativeName ? `<p class="native-name" lang="ko">${escape(profile.nativeName)}</p>` : ''}
      <p class="position">${escape(profile.role)}</p>
      <div class="hero-actions">${profile.email ? `<a class="button-link email-link" href="mailto:${escape(profile.email)}">${escape(profile.email)}</a>` : ''}${profile.cv.url ? link(profile.cv.url, 'Curriculum vitae', 'button-link') : ''}</div>
      ${links(academicLinks(profile))}
    </div>
    <div class="biography"><p class="lead">${escape(profile.introduction)}</p>${paragraphs(profile.about)}</div>
    ${portrait}
  </section>`;
  return document(profile, 'home', intro);
}

function pageIntro(profile, title, content = '') {
  return `<header class="page-intro"><h1>${escape(title)}</h1>${content}</header>`;
}

export function renderResearch(profile) {
  return document(profile, 'research', pageIntro(profile, 'Research') + research(profile) + ongoingProjects(profile) + software(profile));
}

export function renderPublications(profile) {
  return document(profile, 'publications', pageIntro(profile, 'Publications', links(academicLinks(profile).filter(item => ['Google Scholar', 'ORCID'].includes(item.label)))) + publications(profile) + books(profile));
}

export function renderTalks(profile) {
  const inField = item => item.field === profile.cv.field;
  const main = profile.talks.filter(inField);
  const coauthored = profile.conferenceContributions.filter(inField);
  const other = [...profile.conferenceContributions, ...profile.talks].filter(item => !inField(item));
  return document(profile, 'talks', pageIntro(profile, 'Talks & posters')
    + (main.length ? section('talks', escape(profile.cv.field), presentationList(main)) : '')
    + (coauthored.length ? section('conference-contributions', 'Co-authored conference contributions', presentationList(coauthored)) : '')
    + (other.length ? section('other-fields', 'Other fields', presentationList(other, { showField: true })) : ''));
}

export function renderCv(profile) {
  const current = `<header class="page-intro"><p class="eyebrow">${escape(profile.role)} · ${escape(profile.department)}, ${escape(profile.institution.name)}<br>
    ${link(`mailto:${profile.email}`, profile.email)} · ${link(profile.profiles.orcid, 'ORCID')} · ${link(profile.profiles.googleScholar, 'Google Scholar')}</p><h1>Curriculum vitae</h1>${cvDownload(profile)}${profile.site.draft && !profile.cv.url ? '<p class="small-note">A full CV will be added here.</p>' : ''}</header>`;
  const education = profile.education.length ? section('education', 'Education', cvEntries(profile.education, true)) : '';
  const experience = profile.experience.length ? section('experience', 'Research experience', cvEntries(profile.experience)) : '';
  const awards = profile.awards.length ? section('awards', 'Honors & awards', cvEntries(profile.awards)) : '';
  const teaching = profile.teaching.length ? section('teaching', 'Teaching', cvEntries(profile.teaching)) : '';
  const training = profile.training.length ? section('training', 'Radio astronomy training', cvEntries(profile.training, false, true)) : '';
  const service = profile.service.length ? section('service', 'Academic service', cvEntries(profile.service)) : '';
  return document(profile, 'cv', current + education + experience + software(profile, { cv: true }) + cvPublications(profile) + cvPresentations(profile) + teaching + awards + service + training);
}

export function renderNotFound(profile) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found | ${escape(profile.name)}</title><style>body{max-width:36rem;margin:15vh auto;padding:1.5rem;font:1.1rem/1.7 'Segoe UI',sans-serif;color:#161a20}a{color:#8a6a2f}</style><h1>Page not found</h1><p>This page may have moved.</p><a href="${escape(profile.site.url || './')}">Return to ${escape(profile.name)}’s homepage</a></html>`;
}
