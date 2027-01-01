// Checks the templates, what each kind of code holds, hundreds of made-up codes, and every internal link.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GROUPS, LINKS, Qr, TEMPLATES, jsQR } from './content.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const errors = [];
const need = (ok, message) => ok || errors.push(message);

// Reads a pattern with a separate program, so a mistake in making codes cannot hide itself.
function scan({ n, dark }) {
  const side = (n + 8) * 4;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const [r, c] = [(y >> 2) - 4, (x >> 2) - 4];
      if (r >= 0 && c >= 0 && r < n && c < n && dark(r, c))
        pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
    }
  return jsQR(pixels, side, side)?.data;
}

/* ---------- what each kind of code holds ---------- */
const text = (type, v) => {
  const made = Qr.read(Qr.normalize({ type, v }));
  return made.error ? `! ${made.field}` : made.text;
};
const same = (type, v, want) =>
  need(text(type, v) === want, `${type}: got ${JSON.stringify(text(type, v))}, not ${JSON.stringify(want)}`);
same('link', { url: 'example.org' }, 'https://example.org');
same('link', { url: ' http://Example.org/a?b=1#c ' }, 'http://example.org/a?b=1#c');
same('link', { url: 'example.org:8080/x' }, 'https://example.org:8080/x');
same(
  'link',
  { url: 'example.org/a?b=1#c', source: 'front desk', campaign: 'flu&cold' },
  'https://example.org/a?b=1&utm_source=front%20desk&utm_campaign=flu%26cold#c',
);
for (const url of [
  '',
  'hello',
  'two words.org',
  'javascript:alert(1)',
  'ftp://example.org',
  'mailto:a@example.org',
  'example.',
])
  same('link', { url }, '! url');
same('wifi', { ssid: 'Guest;1', pass: 'a:b,c"\\' }, 'WIFI:T:WPA;S:Guest\\;1;P:a\\:b\\,c\\"\\\\;;');
same('wifi', { ssid: 'Open' }, 'WIFI:T:nopass;S:Open;;');
same('wifi', { ssid: 'Open', security: 'WPA' }, '! pass');
same(
  'wifi',
  { ssid: 'Open', security: 'nopass', pass: 'old', hidden: true },
  'WIFI:T:nopass;S:Open;H:true;;',
);
same('phone', { phone: '1-800-QUIT-NOW' }, 'tel:18007848669');
same('phone', { phone: '+1 (555) 555-0100' }, 'tel:+15555550100');
same('phone', { phone: '12' }, '! phone');
same('sms', { phone: '555-0100', body: 'Hi: there' }, 'SMSTO:5550100:Hi: there');
same(
  'email',
  { email: 'a@example.org', subject: 'Records & forms' },
  'mailto:a@example.org?subject=Records%20%26%20forms',
);
same('email', { email: 'a@example' }, '! email');
same('contact', {}, '! first');
same(
  'contact',
  { org: 'Health, Inc.; West', phone: '555-0100' },
  'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;;;;\r\nFN:Health\\, Inc.\\; West\r\nORG:Health\\, Inc.\\; West\r\nTEL:5550100\r\nEND:VCARD',
);
same('event', { title: 'Fair', start: '2027-04-10T10:00', end: '2027-04-10T09:00' }, '! end');
need(
  /DTSTART:20270410T100000\r\n/.test(text('event', { title: 'Fair', start: '2027-04-10T10:00' })),
  'event: start time',
);
same('text', { text: 'x'.repeat(4000) }, '! text');

/* ---------- opened files cannot bring in anything harmful ---------- */
const odd = Qr.normalize({
  type: 'constructor',
  fg: '"><script>',
  dots: 'toString',
  logo: 'https://example.org/track.png',
  size: 900,
  icon: '__proto__',
  v: { url: 'example.org/"<b>' },
  caption: '<img src=x onerror=alert(1)>',
});
need(
  odd.type === 'link' &&
    odd.fg === Qr.LOOK.fg &&
    odd.dots === 'square' &&
    !odd.logo &&
    !odd.icon &&
    odd.size === Qr.SIZE[1],
  'bad values are replaced',
);
need(!/<img|<b>|<script/.test(Qr.draw(odd).svg), 'words are escaped');

/* ---------- made-up codes of every size, the same ones each time ---------- */
let seed = 7;
const roll = (n) => (seed = (seed * 48271) % 2147483647) % n;
const LETTERS = [
  ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~:/?#@!$&()*+,;=% éñłžДЖ中文字اب🙂',
];
for (let i = 0; i < 300; i++) {
  const words = Array.from({ length: 1 + roll(i % 3 ? 60 : 500) }, () => LETTERS[roll(LETTERS.length)]).join(
    '',
  );
  const code = Qr.encode(words, [0, 20, 26][i % 3]);
  need(code && scan(code) === words, `Code ${i} (${words.length} letters) does not read back`);
}

/* ---------- colors and templates ---------- */
for (const { name, look } of Qr.PRESETS) {
  need(Qr.contrast(look.fg, look.bg) >= 4.5, `${name}: caption contrast`);
  need(Qr.contrast(look.eye, look.bg) >= 4.5, `${name}: corner contrast`);
}
// the page takes on any color someone picks, so check that words stay readable on many of them
for (let i = 0; i < 2000; i++) {
  const eye = i < 2 ? ['#000000', '#ffffff'][i] : '#' + (roll(0xffffff) + 1).toString(16).padStart(6, '0');
  const { wall, deep, acc, soft } = Qr.tones({ eye });
  const [day, night] = acc.match(/#\w{6}/g);
  const [pale] = soft.match(/#\w{6}/g);
  need(
    [
      [wall, '#ffffff'],
      [deep, '#ffffff'],
      [day, pale],
      [night, '#142722'],
      [night, '#062019'],
      [pale, '#48605a'],
    ].every(([a, b]) => Qr.contrast(a, b) >= 4.5),
    `${eye}: page colors are hard to read`,
  );
}
// looks made by "Surprise me" can always be read and scanned
for (let i = 0; i < 1000; i++) {
  const look = Qr.surprise(() => roll(1e6) / 1e6);
  const d = Qr.normalize({
    ...look,
    type: 'link',
    v: { url: 'health.gov' },
    caption: 'Scan me!',
    spell: true,
  });
  need(
    Object.entries(look).every(([k, v]) => d[k] === v),
    `Surprise ${i}: not a valid look`,
  );
  need(Qr.advice(d).length === 0, `Surprise ${i}: ${JSON.stringify(look)} ${Qr.advice(d)[0]?.[1]}`);
}
// colors taken from logos: [pixels as red, green, blue, opacity and how many, then a check]
const logoLook = (...parts) =>
  Qr.fromPixels(parts.flatMap(([r, g, b, a, n]) => Array.from({ length: n }, () => [r, g, b, a]).flat()));
const hue = (c, strong) => {
  const rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return rgb.indexOf(Math.max(...rgb)) === 'rgb'.indexOf(strong);
};
const two = logoLook(
  [255, 255, 255, 255, 900],
  [220, 40, 40, 255, 300],
  [30, 60, 200, 255, 120],
  [0, 255, 0, 0, 900],
);
need(hue(two.fg, 'r') && hue(two.eye, 'b'), `Logo colors: ${JSON.stringify(two)}`);
for (const look of [
  two,
  logoLook([255, 240, 0, 255, 50]),
  logoLook([255, 255, 255, 255, 50]),
  logoLook([0, 0, 0, 0, 50]),
  logoLook([40, 40, 40, 255, 50]),
])
  need(
    Qr.contrast(look.fg, look.bg) >= 4.5 && Qr.contrast(look.eye, look.bg) >= 4.5,
    `Logo colors are too pale: ${JSON.stringify(look)}`,
  );
need(new Set(TEMPLATES.map((t) => t.slug)).size === TEMPLATES.length, 'Template slugs must be unique');
for (const t of TEMPLATES) {
  const d = Qr.normalize(t.design);
  const made = Qr.read(d);
  need(GROUPS[t.group] && t.refs.every(Boolean), `${t.slug}: unknown group or reference`);
  need(!made.error, `${t.slug}: ${made.error}`);
  need(!made.error && scan(made.code) === made.text, `${t.slug}: does not read back`);
  need(t.tips.length > 1 && d.caption, `${t.slug}: needs two tips and a caption`);
  for (const [, tip] of Qr.advice(d)) need(/example details|small squares/.test(tip), `${t.slug}: ${tip}`);
}
for (const [id, l] of Object.entries(LINKS))
  need(l.length === 2 && l[1].startsWith('https://'), `Link ${id}: needs a title and an https address`);

/* ---------- internal links ---------- */
const pages = [
  'index.html',
  '404.html',
  ...['templates', 'guide'].flatMap((dir) =>
    readdirSync(join(ROOT, dir))
      .filter((f) => f.endsWith('.html'))
      .map((f) => `${dir}/${f}`),
  ),
];
let count = 0;
for (const page of pages) {
  const html = readFileSync(join(ROOT, page), 'utf8');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  need(new Set(ids).size === ids.length, `${page}: an id is used twice`);
  for (const [, to] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|data:|mailto:)/.test(to)) continue;
    count++;
    const [path, hash] = to.replace(/\?[^#]*/, '').split('#');
    let file = path ? normalize(join(dirname(page), path)) : page;
    if (/(^\.|\/)$/.test(file)) file = join(file, 'index.html');
    need(existsSync(join(ROOT, file)), `${page}: ${to} does not exist`);
    if (hash && !['studio', 'codes'].includes(hash))
      need(readFileSync(join(ROOT, file), 'utf8').includes(`id="${hash}"`), `${page}: ${to} has no target`);
  }
}
assert.deepEqual(errors, []);
console.log(`${TEMPLATES.length} templates, 300 made-up codes and ${count} internal links are fine.`);
