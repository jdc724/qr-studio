// Browser tests: editing, keyboard use, downloads, test scans of finished pictures, page errors, sideways
// scrolling and axe rules. Sample files are saved in test-output/ so that people can scan them with a phone.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { Qr, TEMPLATES } from './content.mjs';
import { serve } from './serve.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${ROOT}test-output/`;
const SITE = JSON.parse(readFileSync(`${ROOT}site.json`, 'utf8')).site;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
const server = await serve(0);
const url = `http://127.0.0.1:${server.address().port}/`;
// CHROMIUM_PATH points to a browser that is already installed
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const problems = [];

async function open(options) {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`Script error: ${e.message}`));
  // the "not found" page uses full addresses, because it can appear at any depth
  await page.route(`${SITE}**`, (r) =>
    r.fulfill({ path: ROOT + r.request().url().slice(SITE.length).replace(/\?.*/, '') }),
  );
  page.on('request', (r) => {
    if (!r.url().startsWith(SITE) && !/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.url()))
      problems.push(`Asked another site for ${r.url()}`);
  });
  return page;
}
async function audit(page, label) {
  if (!(await page.evaluate('!!window.axe'))) await page.evaluate(axe);
  const found = await page.evaluate(
    `axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }).then((r) => r.violations.map((v) => v.id + ': ' + v.nodes[0].html.slice(0, 160)))`,
  );
  problems.push(...found.map((f) => `${label}: ${f}`));
  if (await page.evaluate('document.documentElement.scrollWidth > innerWidth'))
    problems.push(`${label}: scrolls sideways`);
}
const focused = (page) => page.evaluate('document.activeElement.id');
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('qr-studio-v1')));
const saved = async (page) => {
  const s = await stored(page);
  return s.items.find((i) => i.id === s.cur).d;
};
const shows = (page, id, pattern) =>
  page.waitForFunction(
    ([i, p]) => new RegExp(p).test(document.getElementById(i)?.textContent),
    [id, pattern],
  );
const grab = async (page, button) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  return { name: file.suggestedFilename(), data: readFileSync(await file.path()) };
};
// Reads a finished file, caption and all, with the same reader at a given size
const scan = (page, data, type, scale) =>
  page.evaluate(
    async ([b64, mime, k]) => {
      const img = new Image();
      img.src = `data:${mime};base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth * k;
      c.height = img.naturalHeight * k;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, c.width, c.height);
      return window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, {
        inversionAttempts: 'dontInvert',
      })?.data;
    },
    [data.toString('base64'), type, scale],
  );

try {
  const page = await open({
    viewport: { width: 1400, height: 900 },
    acceptDownloads: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  });

  /* ---------- a new code, by keyboard ---------- */
  await page.goto(url);
  await page.click('#connect-close');
  assert.match(await page.innerText('#result'), /Enter a web address/);
  const demo = await page.evaluate(() => document.querySelector('#art').innerHTML);
  await page.addScriptTag({ url: 'assets/vendor/jsQR.js' });
  assert.equal(
    await scan(page, Buffer.from(demo), 'image/svg+xml', 0.6),
    SITE,
    'the first example opens this site',
  );
  await page.click('#tab-out');
  await page.click('#x-png');
  assert.equal(await focused(page), 'v-url', 'a download without content goes to the missing field');
  assert.match(await page.innerText('#v-url-e'), /Enter a web address/);
  assert.equal(
    await page.evaluate(() => localStorage.getItem('qr-studio-v1')),
    null,
    'looking around saves nothing',
  );
  await page.keyboard.type('example');
  await page.keyboard.press('Tab');
  assert.match(await page.innerText('#v-url-e'), /does not look like/);
  assert.equal(await page.getAttribute('#v-url', 'aria-invalid'), 'true');
  await page.fill('#v-url', 'health.example.gov/flu');
  await page.keyboard.press('Tab');
  assert.equal(await page.getAttribute('#v-url', 'aria-invalid'), null);
  await page.fill('#caption', 'Scan to find a flu shot');
  await shows(page, 'result', 'can read this code\\.$');
  await page.focus('#tab-what');
  await page.keyboard.press('ArrowRight');
  assert.equal(await focused(page), 'tab-look');
  await page.keyboard.press('End');
  assert.equal(await focused(page), 'tab-out');
  await shows(page, 'print', 'inches \\(\\d+ cm\\) wide');
  const near = await page.innerText('#print');
  await page.selectOption('#far', '25');
  assert.notEqual(await page.innerText('#print'), near);
  assert.equal(
    await page.innerText('#alt'),
    'QR code that opens health.example.gov/flu. Caption: Scan to find a flu shot',
  );
  await page.click('#x-alt');
  await shows(page, 'note', 'Alt text copied');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^QR code that opens/);
  await page.click('#x-copy');
  await shows(page, 'note', 'Picture copied');

  /* ---------- design ---------- */
  await page.click('#tab-look');
  await page.fill('#fg', '#ffe');
  await shows(page, 'result', 'dark code on a light|too close');
  await page.fill('#fg', 'green');
  await page.keyboard.press('Tab');
  assert.match(await page.innerText('#fg-e'), /color code/);
  assert.equal((await saved(page)).fg, '#ffffee', 'a bad color changes nothing');
  await page.fill('#fg', '123B6D');
  await page.keyboard.press('Tab');
  assert.equal(await page.inputValue('#fg'), '#123b6d');
  assert.equal(await page.inputValue('#fg-pick'), '#123b6d');
  await page.check('#dots-dots');
  await page.check('#frame-frame');
  assert.equal(await page.inputValue('#caption'), 'Scan to find a flu shot', 'a frame keeps the caption');
  await page.fill('#caption', '');
  await page.check('#frame-bubble');
  assert.equal(await page.inputValue('#caption'), 'Scan me!', 'a frame without words gets some');
  assert.equal(await focused(page), 'frame-bubble');
  await page.click('[data-say="Scan to sign up"]');
  assert.equal((await saved(page)).caption, 'Scan to sign up');
  await page.fill('#caption', 'Scan to find a flu shot');
  await page.check('#frame-frame');
  await page.check('#middle-logo');
  const logo = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" width="200" height="120"><script>top.hacked = 1</script><rect width="200" height="120" rx="20" fill="#a8371f"/><circle cx="100" cy="60" r="36" fill="#fff"/></svg>',
  );
  await page.setInputFiles('#logo', {
    name: 'x.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a picture'),
  });
  await shows(page, 'logo-e', 'could not be opened');
  await page.setInputFiles('#logo', { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: logo });
  await page.waitForSelector('#size');
  let d = await saved(page);
  assert.match(d.logo, /^data:image\/png;base64,/, 'logos become plain pixels');
  assert.ok(Math.abs(d.ratio - 200 / 120) < 0.01);
  await page.fill('#brand', 'County');
  await page.keyboard.press('Enter');
  await shows(page, 'note', 'County saved');
  await shows(page, 'result', 'can read this code');

  /* ---------- logo colors, surprises and undo ---------- */
  await page.click('#tab-look');
  const before = await saved(page);
  await page.setInputFiles('#match-file', {
    name: 'x.png',
    mimeType: 'image/png',
    buffer: Buffer.from('no'),
  });
  await shows(page, 'note', 'could not be opened');
  await page.setInputFiles('#match-file', { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: logo });
  await shows(page, 'note', 'Colors matched');
  const matched = await saved(page);
  assert.match(matched.fg, /^#[6-9a-f]/, 'the code takes the red of the logo');
  assert.equal(matched.frame, before.frame, 'matching a logo keeps the frame');
  await page.click('#surprise');
  assert.equal(await focused(page), 'surprise');
  assert.equal((await saved(page)).logo, matched.logo, 'a surprise keeps the logo');
  await page.click('#undo');
  assert.equal((await saved(page)).fg, matched.fg);
  await page.click('#undo');
  assert.deepEqual(await saved(page), before, 'undo goes all the way back');

  /* ---------- places ---------- */
  for (const place of ['poster', 'table', 'card', 'tote']) {
    await page.check(`[name=place][value=${place}]`);
    const shot = await grab(page, '#shot');
    assert.ok(shot.name.endsWith(`-${place}.png`), shot.name);
    assert.equal(shot.data.readUInt32BE(16), 2000);
    const reads = [];
    for (const scale of [0.3, 0.4, 0.5, 0.7]) reads.push(await scan(page, shot.data, 'image/png', scale));
    assert.ok(
      reads.includes('https://health.example.gov/flu'),
      `the code can be scanned in the ${place} picture`,
    );
  }
  await page.check('[name=place][value=""]');
  assert.ok(await page.isHidden('#shot'));

  /* ---------- downloads ---------- */
  await page.click('#tab-out');
  await page.fill('#name', 'Flu clínic 2027!');
  const svg = await grab(page, '#x-svg');
  assert.equal(svg.name, 'flu-clinic-2027.svg');
  const source = svg.data.toString();
  assert.match(source, /<title>QR code that opens health\.example\.gov\/flu/);
  assert.ok(!/<text|<script|font-family/.test(source), 'captions are shapes, so no font is needed');
  for (const [px, least] of [
    ['1000', 1000],
    ['2000', 2000],
    ['4000', 4000],
  ]) {
    await page.selectOption('#px', px);
    const png = await grab(page, '#x-png');
    assert.equal(png.name, 'flu-clinic-2027.png');
    const wide = png.data.readUInt32BE(16);
    assert.ok(wide >= least && wide < least * 1.1, `PNG is ${wide} pixels wide`);
    if (px === '1000')
      assert.equal(await scan(page, png.data, 'image/png', 0.3), 'https://health.example.gov/flu');
  }

  /* ---------- my codes, brands and backups ---------- */
  await page.click('#n-codes');
  await page.waitForSelector('#list li');
  assert.equal(await page.locator('#list li').count(), 1);
  await page.click('#new');
  assert.equal(await focused(page), 'h-studio');
  await page.fill('#v-url', 'example.gov');
  d = await saved(page);
  assert.equal(d.dots, 'dots', 'a new code keeps the last look');
  assert.equal((await stored(page)).items.length, 2);
  await page.click('#tab-look');
  await page.locator('[data-look="p:0"]').click();
  assert.equal((await saved(page)).dots, 'square');
  await page.locator('[data-look^="b:"]').click();
  assert.equal((await saved(page)).dots, 'dots', 'a brand can be used again');
  await page.reload();
  assert.equal(await page.inputValue('#v-url'), 'example.gov', 'work survives a reload');
  await page.click('#n-codes');
  await page.waitForSelector('#list li');
  const backup = (await grab(page, '#backup')).data;
  await page.locator('[data-do=drop]').first().click();
  await page.click('#ask-no');
  assert.equal(await page.locator('#list li').count(), 2);
  await page.locator('[data-do=drop]').first().click();
  await page.click('#ask-yes');
  assert.equal(await page.locator('#list li').count(), 1);
  const file = { name: 'b.json', mimeType: 'application/json', buffer: backup };
  await page.setInputFiles('#restore-file', file);
  await shows(page, 'note', 'Added 1 code and 0 brands');
  await page.setInputFiles('#restore-file', file);
  await shows(page, 'note', 'already here');
  await page.setInputFiles('#restore-file', { ...file, buffer: Buffer.from('{"x":1}') });
  await shows(page, 'note', 'not a QR Studio backup');
  await page.locator('[data-do=copy]').first().click();
  assert.equal(await page.locator('#list li').count(), 3);

  /* ---------- every kind of code, by its form ---------- */
  await page.click('#new');
  const answers = {
    wifi: { ssid: 'Guest', pass: 'clinic-2027' },
    contact: { first: 'Ana', org: 'Health Department' },
    phone: { phone: '1-800-QUIT-NOW' },
    sms: { phone: '555-123-4567', body: 'Hello' },
    email: { email: 'a@health.gov' },
    event: { title: 'Fair', start: '2027-04-10T10:00' },
    text: { text: 'Come in. ¡Bienvenidos! 欢迎' },
  };
  for (const [type, fields] of Object.entries(answers)) {
    await page.check(`#type-${type}`);
    assert.equal(await focused(page), `type-${type}`, 'the choice keeps focus');
    for (const [id, value] of Object.entries(fields)) await page.fill(`#v-${id}`, value);
    await shows(page, 'result', 'can read this code');
  }

  /* ---------- scan every combination of shapes, colors and pictures ---------- */
  const picture = (await stored(page)).brands[0].look.logo;
  const contents = [
    { type: 'link', v: { url: 'example.org' }, caption: 'Visit us', spell: true },
    {
      type: 'link',
      v: { url: 'https://www.example.org/programs/immunizations/clinics?site=north&lang=es' },
      caption: 'Encuentre una clínica de vacunación cerca de usted',
      spell: true,
    },
    {
      type: 'contact',
      v: {
        first: 'Zoë',
        last: 'Núñez',
        org: 'Łódź Health',
        job: 'Nurse',
        phone: '555-0100',
        email: 'zoe@example.org',
      },
    },
    { type: 'text', v: { text: 'Wash your hands. '.repeat(12) }, caption: '请扫描' },
  ];
  const middles = [
    {},
    { icon: 'heart', size: 14 },
    { icon: 'wifi', size: 28 },
    { logo: picture, ratio: 1.67, size: 22 },
    { logo: picture, ratio: 1, size: 28 },
  ];
  let scans = 0;
  for (const dots of Object.keys(Qr.DOTS))
    for (const eyes of Object.keys(Qr.EYES))
      for (const [c, content] of contents.entries())
        for (const [m, middle] of middles.entries()) {
          const look = Qr.PRESETS[(c + m) % Qr.PRESETS.length].look;
          const design = Qr.normalize({ ...look, dots, eyes, ...content, ...middle });
          const { svg: art } = Qr.draw(design);
          const reads = [];
          for (const scale of [0.4, 0.6, 0.9])
            reads.push(await scan(page, Buffer.from(art), 'image/svg+xml', scale));
          scans++;
          if (!reads.includes(Qr.read(design).text))
            problems.push(`Does not scan: ${dots} ${eyes} content ${c} picture ${m}`);
        }

  /* ---------- scan every frame, with and without words ---------- */
  for (const frame of Object.keys(Qr.FRAMES))
    for (const [c, content] of [...contents, { type: 'link', v: { url: 'example.org' } }].entries()) {
      const { look } = Qr.PRESETS[c % Qr.PRESETS.length];
      const design = Qr.normalize({ ...look, icon: 'heart', ...content, frame });
      const { svg: art, w, h } = Qr.draw(design);
      if (w % 10 || h % 10) problems.push(`${frame}: ${w} by ${h} does not fit whole squares`);
      const reads = [];
      for (const scale of [0.4, 0.6, 0.9])
        reads.push(await scan(page, Buffer.from(art), 'image/svg+xml', scale));
      scans++;
      if (!reads.includes(Qr.read(design).text)) problems.push(`Does not scan: ${frame} content ${c}`);
    }

  /* ---------- templates ---------- */
  for (const t of TEMPLATES) {
    await page.goto(`${url}?use=${t.slug}`);
    assert.equal(new URL(page.url()).search, '', 'the template address is used once');
    await shows(page, 'result', 'can read this code');
    await page.click('#tab-out');
    writeFileSync(`${OUT}${t.slug}.png`, (await grab(page, '#x-png')).data);
  }

  /* ---------- accessibility ---------- */
  const pages = ['', '404.html', 'templates/', 'guide/', ...TEMPLATES.map((t) => `templates/${t.slug}.html`)];
  let views = 0;
  for (const [width, height, colorScheme] of [
    [1400, 900, 'light'],
    [1400, 900, 'dark'],
    [360, 740, 'light'],
    [320, 640, 'dark'],
  ]) {
    const at = `at ${width}px, ${colorScheme}`;
    const view = await open({ viewport: { width, height }, colorScheme });
    for (const path of pages) {
      await view.goto(url + path);
      await audit(view, `${path || 'home'} ${at}`);
      views++;
    }
    await view.goto(url);
    for (const type of Object.keys(Qr.TYPES)) {
      await view.check(`#type-${type}`);
      for (const s of await view.locator('#side summary').all()) await s.click();
      await audit(view, `${type} form ${at}`);
      views++;
    }
    await view.check('#type-link');
    await view.fill('#v-url', 'nonsense');
    await view.locator('#v-url').blur();
    await audit(view, `error ${at}`);
    await view.click('#tab-look');
    await view.fill('#brand', 'A brand');
    await view.keyboard.press('Enter');
    for (const kind of ['icon', 'logo']) {
      await view.check(`#middle-${kind}`);
      await audit(view, `design, ${kind} ${at}`);
    }
    await view.locator('[data-unbrand]').click();
    await audit(view, `dialog ${at}`);
    await view.click('#ask-no');
    await view.click('#tab-out');
    await audit(view, `download ${at}`);
    await view.goto(`${url}?use=guest-wifi`);
    await view.click('#tab-out');
    await shows(view, 'result', 'can read this code');
    await audit(view, `download, ready ${at}`);
    for (const place of ['poster', 'table', 'card', 'tote']) {
      await view.check(`[name=place][value=${place}]`);
      await audit(view, `${place} ${at}`);
      views++;
    }
    await view.click('#n-codes');
    await view.waitForSelector('#list li');
    await audit(view, `my codes ${at}`);
    views += 7;
  }
  assert.deepEqual(problems, []);
  console.log(
    `Features work, ${scans + TEMPLATES.length} designs scan, and ${views} views have no automated accessibility violations.`,
  );
} finally {
  await browser.close();
  server.close();
}
