// Writes every generated file: templates/*.html, templates/*.svg, guide/index.html, sitemap.xml, 404.html,
// and the marked blocks in index.html.
// Run "npm run build" after editing content. "npm run build -- --check" fails if output is out of date.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { GROUPS, Qr, TEMPLATES } from './content.mjs';
import { GUIDE } from './guide.mjs';
import { PICTURES, placed } from './pictures.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const {
  site: SITE,
  updated: UPDATED,
  googleSiteVerification: GOOGLE,
  connect: CONNECT,
  repository,
} = JSON.parse(readFileSync(join(ROOT, 'site.json'), 'utf8'));
const checking = process.argv.includes('--check');
const NAME = 'QR Studio';
const MARK =
  '<svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><g fill="none" stroke-width="7"><rect x="4.5" y="4.5" width="22" height="22" rx="6" stroke="#e2543a"/><rect x="37.5" y="4.5" width="22" height="22" rx="6" stroke="#2f7fd1"/><rect x="4.5" y="37.5" width="22" height="22" rx="6" stroke="#1f9a7c"/></g><path d="M34 34h12v12H34zM50 34h12v12H50zM34 50h12v12H34zM50 50h12v12H50z" fill="currentColor"/></svg>';
// the corner of a QR code, large, behind page headings
const GIANT =
  '<svg class="giant" viewBox="0 0 70 70" aria-hidden="true"><rect width="70" height="70"/><rect x="10" y="10" width="50" height="50"/><rect x="20" y="20" width="30" height="30"/></svg>';

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const list = (items, render) => items.map(render).join('\n');
const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>`;
const groups = Object.entries(GROUPS).map(([id, name]) => [
  id,
  name,
  TEMPLATES.filter((t) => t.group === id),
]);

/* ---------- shared pieces ---------- */
const seo = ({ title, description, path, base, data }) => `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<meta name="theme-color" content="#0c3a34">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}assets/img/social-card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A branded QR code beside the words QR Studio">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}assets/img/apple-touch-icon.png">
${jsonLd(data)}`;

const browse = (base) => `<div class="browse"><div>
${list(
  groups,
  ([id, name, items]) => `<nav aria-labelledby="browse-${id}"><h2 id="browse-${id}">${esc(name)}</h2><ul>
${list(items, (t) => `<li><a href="${base}templates/${t.slug}.html">${esc(t.name)}</a></li>`)}
</ul></nav>`,
)}
</div></div>`;

// Floating invitation. It stays hidden unless connect.js runs, so it can always be closed.
const connect = (base) =>
  CONNECT
    ? `
<aside class="connect" id="connect" aria-label="Connect with ${esc(CONNECT.name)}" hidden>
<img src="${base}${CONNECT.photo}" alt="${esc(CONNECT.name)}" width="72" height="72">
<div><p><strong>${esc(CONNECT.message)}</strong></p>
<p>${esc(CONNECT.invitation)}</p>
<a href="${esc(CONNECT.url)}" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7M19 8v6M16 11h6"/></svg>${esc(CONNECT.button)}<span class="vh"> with ${esc(CONNECT.name)} on LinkedIn (opens in a new tab)</span></a></div>
<button type="button" id="connect-close"><span class="vh">Close this message</span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg></button>
</aside>
<script src="${base}assets/js/connect.js" defer></script>`
    : '';

const footer = (base, app) => `<footer>${GIANT}
${app ? '' : `<p class="big">Your turn</p>\n<a class="cta" href="${base}">Make a code</a>\n`}${app ? '<p>Your codes stay in this browser. Nothing you enter is sent anywhere. Anyone who scans a code can read what is in it, so leave out client information.</p>\n' : ''}<p>Codes made here never expire and have no tracking.</p>
<p>Updated <time datetime="${UPDATED}">${new Date(UPDATED + 'T12:00:00Z').toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })}</time>. Templates are free to reuse with credit under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
<nav aria-label="Footer"><ul><li><a href="${base || './'}">QR Studio</a></li><li><a href="${repository}">Source code on GitHub</a></li><li><a href="${repository}/issues/new/choose">Report a problem</a></li></ul></nav>
</footer>${connect(base)}`;

const tones = (look) =>
  Object.entries(Qr.tones(look))
    .map(([k, v]) => `--${k}:${v}`)
    .join(';');
function page({
  title,
  description,
  path,
  heading,
  lead,
  cta,
  main,
  crumbs,
  type = 'WebPage',
  extra = {},
  section,
  look = Qr.PRESETS[1].look,
  art = '',
  after = '',
}) {
  const base = '../';
  const trail = [['Home', '', base], ...crumbs];
  const data = {
    '@graph': [
      {
        '@type': type,
        name: heading,
        description,
        url: SITE + path,
        inLanguage: 'en',
        dateModified: UPDATED,
        isPartOf: { '@type': 'WebSite', name: NAME, url: SITE },
        license: 'https://creativecommons.org/licenses/by/4.0/',
        ...extra,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map(([name, to], i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name,
          item: SITE + to,
        })),
      },
    ],
  };
  const current = (s) => (s === section ? ` aria-current="${path.endsWith('/') ? 'page' : 'true'}"` : '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${seo({ title, description, path, base, data })}
<link rel="stylesheet" href="${base}assets/css/app.css">
<link rel="stylesheet" href="${base}assets/css/pages.css">
</head>
<body style="${tones(look)}" data-eyes="${look.eyes}">
<a class="skip" href="#main">Skip to main content</a>
<header>
<a class="brand" href="${base}">${MARK}${NAME}</a>
<nav aria-label="Main"><ul><li><a href="${base}#studio">Studio</a></li><li><a href="${base}#codes">My codes</a></li><li><a href="${base}templates/"${current('templates')}>Templates</a></li><li><a href="${base}guide/"${current('guide')}>Guide</a></li></ul></nav>
</header>
<main id="main" tabindex="-1">
<div class="hero${art ? ' has-art' : ''}">${GIANT}
<div class="words">
<nav class="crumbs" aria-label="Breadcrumb"><ol>${trail.map(([name, , href], i) => (i === trail.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${href}">${esc(name)}</a></li>`)).join('')}</ol></nav>
<h1>${esc(heading).replace(/\S+-\S+/g, '<span class="nb">$&</span>')}</h1>
<p>${esc(lead)}</p>
${cta}
</div>
${art}
</div>
<div class="doc">
${main}
</div>
${after}
</main>
${section === 'templates' && path.endsWith('/') ? '' : browse(base)}
${footer(base)}
</body>
</html>
`;
}

/* ---------- pages ---------- */
const out = new Map();
const drawn = new Map(TEMPLATES.map((t) => [t, Qr.normalize(t.design)]));
const thumbs = (items, dir = '') => `<ul class="wall">
${list(items, (t) => `<li style="${tones(drawn.get(t))}"><img src="${dir}${t.slug}-scene.svg" alt="" width="600" height="600" loading="lazy" style="view-transition-name:${t.slug}"><div class="about"><h3><a href="${dir}${t.slug}.html">${esc(t.name)}</a></h3><p>${esc(t.summary)}</p><a class="cta" href="${dir ? './' : '../'}?use=${t.slug}">Use<span class="vh"> ${esc(t.name)}</span> template</a></div></li>`)}
</ul>`;
for (const t of TEMPLATES) {
  const d = drawn.get(t);
  const { svg } = Qr.draw(d);
  const inside = Qr.TYPES[d.type].fields.filter(([id]) => d.v[id]);
  const show = ([id, , o]) =>
    o?.options ? o.options.find(([v]) => v === d.v[id])[1] : d.v[id].replace(/T(?=\d\d:\d\d$)/, ' ');
  const place = placed(t.slug);
  out.set(`templates/${t.slug}.svg`, svg + '\n');
  out.set(`templates/${t.slug}-scene.svg`, place.svg + '\n');
  out.set(
    `templates/${t.slug}.html`,
    page({
      title: `${t.name} QR Code Template`,
      description: `Free QR code template. ${t.summary} Add your details and colors, then download SVG or PNG.`,
      path: `templates/${t.slug}.html`,
      section: 'templates',
      heading: `${t.name} QR code`,
      lead: t.summary,
      crumbs: [
        ['Templates', 'templates/', './'],
        [t.name, `templates/${t.slug}.html`],
      ],
      cta: `<a class="cta" href="../?use=${t.slug}">Use this template</a>`,
      extra: { image: `${SITE}templates/${t.slug}.svg` },
      look: d,
      art: `<img class="poster" src="${t.slug}-scene.svg" alt="The ${esc(t.name)} code on a ${place.where}" width="600" height="600" style="view-transition-name:${t.slug}">`,
      main: `<div class="pair"><img class="flat" src="${t.slug}.svg" alt="${esc(Qr.alt(d))}" width="360"><div>
<h2>What is in it</h2>
<p>This is a${/^[aeiou]/i.test(Qr.TYPES[d.type].name) ? 'n' : ''} ${esc(Qr.TYPES[d.type].name.replace(/^(?!Wi)./, (c) => c.toLowerCase()))} code.${Qr.advice(d).some(([level]) => level === 2) ? ' Replace the example details with your own.' : ''}</p>
<dl class="facts">${inside.map((f) => `<div><dt>${esc(f[1])}</dt><dd>${esc(show(f))}</dd></div>`).join('')}<div><dt>Caption</dt><dd>${esc(d.caption)}</dd></div></dl>
</div></div>
<div class="columns"><div>
<h2>Before you use it</h2>
<ul class="ticks">${t.tips.map((tip) => `<li>${esc(tip)}</li>`).join('')}</ul>
</div><div>
<h2>Learn more</h2>
<ul class="ticks">${t.refs.map(([name, url]) => `<li><a href="${esc(url)}">${esc(name)}</a></li>`).join('')}</ul>
</div></div>`,
    }),
  );
}
out.set(
  'templates/index.html',
  page({
    title: 'QR Code Templates for Health Departments',
    description: `${TEMPLATES.length} free QR code templates for clinics, inspections, events and outreach. Add your details and colors, then download SVG or PNG.`,
    path: 'templates/',
    section: 'templates',
    heading: 'QR code templates',
    lead: `${TEMPLATES.length} codes to adapt, written for local health departments.`,
    crumbs: [['Templates', 'templates/']],
    cta: '<a class="cta" href="../">Open QR Studio</a>',
    type: 'CollectionPage',
    look: Qr.PRESETS.find((p) => p.name === 'Cobalt').look,
    art: `<div class="fan">${['report-foodborne-illness', 'alert-sign-up', 'vaccine-clinic-sign-up'].map((slug) => `<img src="${slug}.svg" alt="" width="260">`).join('')}</div>`,
    main: list(groups, ([, name, items]) => `<h2>${esc(name)}</h2>\n${thumbs(items)}`),
  }),
);
out.set(
  'guide/index.html',
  page({
    look: Qr.PRESETS.find((p) => p.name === 'Evergreen').look,
    title: 'How to Make QR Codes That Scan Every Time',
    description:
      'A short guide to QR codes that work: size, color, logos, captions, accessibility, safety and testing.',
    path: 'guide/',
    section: 'guide',
    heading: 'How to make QR codes that scan',
    lead: 'A short guide to size, color, logos, accessibility and safety.',
    crumbs: [['Guide', 'guide/']],
    cta: '<a class="cta" href="../">Open QR Studio</a>',
    main: `<nav aria-label="On this page"><ul class="toc">
${list(GUIDE, ([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`)}
</ul></nav>
`,
    after: list(GUIDE, ([id, h, html]) => {
      const pic = PICTURES[id];
      return `<section class="spread" aria-labelledby="${id}"${pic ? ` style="${tones(pic.look)}"` : ''}><div class="say"><h2 id="${id}">${esc(h)}</h2>\n${html}</div>${pic ? `<div class="show"><img src="${id}.svg" alt="${esc(pic.alt)}" width="900" height="760" loading="lazy"></div>` : ''}</section>`;
    }),
  }),
);

for (const [id, { svg }] of Object.entries(PICTURES)) out.set(`guide/${id}.svg`, svg + '\n');

/* ---------- home page blocks ---------- */
const HOME = {
  title: 'QR Studio: Free Branded QR Codes in SVG and PNG',
  description:
    'Make QR codes in your colors with your logo, test that they scan, and download SVG or PNG. Free, private, and the codes never expire.',
};
const fill = (html, name, content) => {
  const mark = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!mark.test(html)) throw new Error(`index.html is missing the ${name} markers`);
  return html.replace(mark, (_, a, b) => `${a}\n${content}\n${b}`);
};
let home = readFileSync(join(ROOT, 'index.html'), 'utf8');
home = fill(
  home,
  'seo',
  seo({
    ...HOME,
    path: '',
    base: '',
    data: {
      '@graph': [
        { '@type': 'WebSite', name: NAME, url: SITE, inLanguage: 'en' },
        {
          '@type': 'WebApplication',
          name: NAME,
          url: SITE,
          description: HOME.description,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Any',
          browserRequirements: 'Requires JavaScript',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          image: `${SITE}assets/img/social-card.png`,
          dateModified: UPDATED,
        },
      ],
    },
  }) + (GOOGLE ? `\n<meta name="google-site-verification" content="${esc(GOOGLE)}">` : ''),
);
home = fill(
  home,
  'wall',
  thumbs(
    [
      'vaccine-clinic-sign-up',
      'guest-wifi',
      'clinic-text-line',
      'alert-sign-up',
      'report-foodborne-illness',
    ].map((slug) => TEMPLATES.find((t) => t.slug === slug)),
    'templates/',
  ),
);
home = fill(home, 'footer', footer('', true));
out.set('index.html', home);

/* ---------- 404 and sitemap ---------- */
out.set(
  '404.html',
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found | ${NAME}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="${SITE}assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${SITE}assets/css/app.css">
<link rel="stylesheet" href="${SITE}assets/css/pages.css">
</head>
<body data-eyes="round">
<main>
<div class="hero lost">${GIANT}<h1>Page not found</h1><p>The page may have moved. QR Studio links to everything.</p><a class="cta" href="${SITE}">Open QR Studio</a></div>
</main>
</body>
</html>
`,
);
const paths = [...out.keys()]
  .filter((p) => p.endsWith('.html') && p !== '404.html')
  .map((p) => p.replace(/index\.html$/, ''))
  .sort();
out.set(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${list(paths, (p) => `<url><loc>${SITE}${p}</loc><lastmod>${UPDATED}</lastmod></url>`)}
</urlset>
`,
);

/* ---------- versions ---------- */
// Browsers keep scripts and styles for a while. An address that changes with the file makes them fetch a new
// version at once, and never mix old and new files on one page.
const versions = {};
const version = (file) =>
  (versions[file] ??= createHash('sha256')
    .update(readFileSync(join(ROOT, file)))
    .digest('hex')
    .slice(0, 8));
for (const [path, text] of out)
  if (path.endsWith('.html'))
    out.set(
      path,
      text.replace(
        /((?:href|src)="[^"?]*?)(assets\/(?:css|js|vendor)\/[\w.-]+\.(?:css|js))(?:\?v=\w+)?"/g,
        (_, before, file) => `${before}${file}?v=${version(file)}"`,
      ),
    );

/* ---------- write or compare ---------- */
const stale = [];
for (const [path, raw] of out) {
  const text = raw.replace(/\n{2,}/g, '\n');
  const file = join(ROOT, path);
  if (existsSync(file) && readFileSync(file, 'utf8') === text) continue;
  stale.push(path);
  if (!checking) {
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, text);
  }
}
for (const dir of ['templates', 'guide']) {
  for (const f of existsSync(join(ROOT, dir)) ? readdirSync(join(ROOT, dir)) : [])
    if (!out.has(`${dir}/${f}`)) stale.push(`${dir}/${f} (no longer generated: delete it)`);
}
if (checking && stale.length) {
  console.error(`Out of date. Run "npm run build" and commit:\n  ${stale.join('\n  ')}`);
  process.exit(1);
}
console.log(
  checking ? `${out.size} generated files are up to date.` : `Wrote ${stale.length} of ${out.size} files.`,
);
