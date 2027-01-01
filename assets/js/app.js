'use strict';
// Pages, editing and downloads. The code itself is drawn in qr.js, and templates are in data.js.
{
  const KEY = 'qr-studio-v1';
  const { esc, TYPES } = Qr;
  const $ = (id) => document.getElementById(id);
  const uid = () => Math.random().toString(36).slice(2, 9);
  const TITLE = document.title;

  /* ---------- saved work ---------- */
  const tidy = (raw) => ({
    items: (Array.isArray(raw?.items) ? raw.items : [])
      .filter((i) => i?.d)
      .map((i) => ({ id: String(i.id || uid()).slice(0, 40), t: +i.t || Date.now(), d: Qr.normalize(i.d) })),
    brands: (Array.isArray(raw?.brands) ? raw.brands : [])
      .filter((b) => b?.look)
      .map((b) => ({
        id: String(b.id || uid()).slice(0, 40),
        name: String(b.name || 'My brand').slice(0, 60),
        look: Qr.normalizeLook(b.look),
      })),
    cur: String(raw?.cur ?? ''),
  });
  let store = tidy();
  try {
    store = tidy(JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {}
  let warned = false;
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      if (!warned) say('This browser is not saving your work. Download a backup before you leave.', true);
      warned = true;
    }
  };
  // another tab changed something: take its version, except of the code that is open here
  addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const theirs = tidy(JSON.parse(e.newValue));
      const mine = item();
      store.items = mine ? [mine, ...theirs.items.filter((i) => i.id !== mine.id)] : theirs.items;
      store.brands = theirs.brands;
      if (!$('v-codes').hidden) codes();
    } catch {}
  });
  const item = () => store.items.find((i) => i.id === store.cur);

  let noteTimer;
  function say(text, bad = false) {
    const note = $('note');
    clearTimeout(noteTimer);
    note.textContent = '';
    note.classList.toggle('bad', bad);
    setTimeout(() => (note.textContent = text), 60);
    noteTimer = setTimeout(() => (note.textContent = ''), 8000);
  }

  /* ---------- the open code ---------- */
  const blank = (look) =>
    Qr.normalize({ ...Qr.PRESETS.find((p) => p.name === 'Cobalt').look, ...look, caption: '', spell: true });
  let d = item()?.d ?? blank();
  let tab = 'what';
  // A code is added to My codes at the first change, so looking around saves nothing.
  function keep() {
    let i = item();
    if (!i) {
      i = { id: uid(), t: 0, d };
      store.items.unshift(i);
      store.cur = i.id;
    }
    i.d = d;
    i.t = Date.now();
    document.body.classList.add('working');
    save();
    draw();
  }

  /* ---------- drawing and test reading ---------- */
  const SAMPLE = Qr.encode('https://example.org');
  // Before someone starts, the preview is a working code for this site.
  const DEMO = Qr.encode(document.querySelector('link[rel=canonical]').href, Qr.LOOK.size);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let lively = false; // the next drawing builds itself, because the design changed a lot
  let now = null; // what is drawn: { art, text } or { error, field }
  let turn = 0,
    timer;
  function draw() {
    const made = Qr.read(d);
    const demo = made.error && !item();
    const art = demo
      ? Qr.draw({ ...d, caption: d.caption || 'Scan me!', spell: false }, { code: DEMO, demo })
      : Qr.draw(d, made.error ? { code: SAMPLE, faded: true } : { code: made.code });
    const build = lively || (now?.error && !made.error);
    lively = false;
    now = { ...made, art };
    show();
    // the whole page takes on the design's colors
    for (const [k, v] of Object.entries(Qr.tones(d))) document.documentElement.style.setProperty(`--${k}`, v);
    $('art').closest('.split').dataset.eyes = d.eyes;
    document.title = made.error && !item() ? TITLE : `${Qr.title(d)} | QR Studio`;
    clearTimeout(timer);
    const mine = ++turn;
    now.reads = null;
    if (made.error) {
      result(
        'wait',
        made.error + (/[.?!]$/.test(made.error) ? '' : ` to make ${demo ? 'yours' : 'your code'}.`),
      );
      if (build && !calm.matches) assemble(art, mine);
      return;
    }
    if (build && !calm.matches) assemble(art, mine);
    timer = setTimeout(async () => {
      let reads;
      try {
        reads = await test(art, made.text);
      } catch {
        reads = undefined; // the reader did not load
      }
      if (mine !== turn) return;
      now.reads = reads;
      const fix = Qr.advice(d).find(([level]) => level === 2);
      if (reads === undefined)
        result('wait', 'The test reader did not load. Scan the code with a phone before you use it.');
      else if (!reads)
        result(
          'bad',
          `The test reader could not read this code. ${fix ? fix[1] : 'Try squares instead of dots, darker colors or a smaller picture.'}`,
        );
      else if (fix) result('wait', `The test reader can read this code. ${fix[1]}`);
      else result('good', 'The test reader can read this code.');
      if (tab === 'out') checks();
    }, 250);
  }
  // The preview is the code itself, or a place where people will meet it.
  let place = '';
  function show() {
    const { art } = now;
    $('art').innerHTML = place ? Scenes.draw(d, art, place) : art.svg;
    $('art').style.setProperty('--ratio', place ? 1 : art.w / art.h);
    $('art').classList.toggle('scene', !!place);
    $('shot').hidden = !place;
  }
  $('places').innerHTML = Object.entries({ '': 'Code only', ...Scenes.NAMES })
    .map(
      ([id, name]) =>
        `<label><input type="radio" name="place" value="${id}"${id ? '' : ' checked'}><span>${name}</span></label>`,
    )
    .join('');
  $('places').addEventListener('change', (e) => {
    place = e.target.value;
    turn++; // stops a code that is still building itself
    lively = !place;
    draw();
    if (!calm.matches && place)
      $('art').animate(
        [
          { opacity: 0, transform: 'scale(.94)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 420,
          easing: 'cubic-bezier(.2,1.3,.4,1)',
        },
      );
  });
  $('shot').addEventListener('click', async () => {
    if (now.error) return stuck();
    try {
      const [canvas] = await paint({ svg: Scenes.draw(d, now.art, place), unit: 100, h: 1000 }, 20);
      download(await toPng(canvas), fileName('png').replace('.png', `-${place}.png`));
      say('Picture downloaded');
    } catch {
      say('The picture could not be made in this browser', true);
    }
  });
  // The code leans toward the pointer, like a card in the hand.
  const stage = document.querySelector('.stage');
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || calm.matches) return;
    const b = stage.getBoundingClientRect();
    const [x, y] = [(e.clientX - b.left) / b.width - 0.5, (e.clientY - b.top) / b.height - 0.5];
    $('art').style.transform = `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg)`;
  });
  stage.addEventListener('pointerleave', () => ($('art').style.transform = ''));

  // Shows the code being put together: corners first, then the squares from the top left. When it is done, the
  // plain drawing takes its place.
  function assemble(art, mine) {
    if (place) return;
    const [dots, eyes, ...middle] = $('art').querySelector('svg > g').children;
    const pieces = (path, size) => {
      const all = path.getAttribute('d').split(/(?=M)/);
      const made = [];
      for (let i = 0; i < all.length; i += size) {
        const p = path.cloneNode();
        p.setAttribute('d', all.slice(i, i + size).join(''));
        made.push(p);
      }
      path.replaceWith(...made);
      return made;
    };
    const piece = (p, delay) => {
      p.classList.add('piece');
      p.style.animationDelay = `${delay}ms`;
    };
    pieces(eyes, 3).forEach((p, i) => piece(p, i * 90));
    for (const p of pieces(dots, 1)) {
      const [x, y] = p
        .getAttribute('d')
        .match(/[\d.]+/g)
        .map(Number);
      piece(p, 200 + ((x + y) / (art.w * 2)) * 620 + Math.random() * 120);
    }
    middle.forEach((p) => p.classList.add('late'));
    setTimeout(() => mine === turn && show(), 1500);
  }
  const MARKS = {
    good: 'M5 12.5l4.5 4.5L19 7.5',
    wait: 'M12 6v7M12 17v.01',
    bad: 'M7 7l10 10M17 7L7 17',
  };
  const mark = (kind) =>
    `<svg class="mark ${kind}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="${MARKS[kind]}"/></svg>`;
  function result(kind, text) {
    $('art').dataset.state = kind;
    if ($('result').textContent !== text) $('result').innerHTML = `${mark(kind)}<span>${esc(text)}</span>`;
  }

  const picture = (svg) =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('The picture did not load'));
      img.src = url;
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
  // Whole pixels for each square keep the edges sharp.
  async function paint(art, scale) {
    const canvas = document.createElement('canvas');
    canvas.width = art.unit * scale;
    canvas.height = (art.h / 10) * scale;
    const img = await picture(art.svg);
    const ctx = canvas.getContext('2d', { willReadFrequently: scale < 12 });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return [canvas, ctx];
  }
  let reader;
  const loadReader = () =>
    (reader ??= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'assets/vendor/jsQR.js';
      s.onload = () => resolve(window.jsQR);
      s.onerror = () => {
        reader = null;
        reject(new Error('The reader did not load'));
      };
      document.head.append(s);
    }));
  // Draws the finished picture and reads it back, the way a phone would. Light codes are not turned dark first,
  // because many phones don't do that either.
  async function test(art, text) {
    const read = await loadReader();
    for (const scale of [6, 5, 3]) {
      const [canvas, ctx] = await paint(art, scale);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      if (read(data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' })?.data === text)
        return true;
    }
    return false;
  }

  /* ---------- panels ---------- */
  const radios = (name, legend, options, value, cls = 'pills') =>
    `<fieldset class="${cls}"><legend>${legend}</legend><div>${options
      .map(
        ([v, label, art = '']) =>
          `<label><input type="radio" name="${name}" id="${name}-${v || 'none'}" value="${v}"${v === value ? ' checked' : ''}><span>${art}${label}</span></label>`,
      )
      .join('')}</div></fieldset>`;
  function field([id, label, o = {}], value) {
    const key = `v-${id}`;
    const wrong = now.field === id && value ? now.error : '';
    const about = [o.hint && `${key}-h`, `${key}-e`].filter(Boolean).join(' ');
    const attrs = `id="${key}" data-v="${id}" aria-describedby="${about}"${o.need ? ' required' : ''}`;
    if (o.type === 'checkbox')
      return `<label class="tick"><input type="checkbox" id="${key}" data-v="${id}"${value ? ' checked' : ''}><span>${label}</span></label>`;
    const control = o.options
      ? `<select ${attrs}>${o.options.map(([v, n]) => `<option value="${v}"${v === value ? ' selected' : ''}>${n}</option>`).join('')}</select>`
      : o.type === 'area'
        ? `<textarea ${attrs} rows="3">${esc(value)}</textarea>`
        : `<input ${attrs} type="${o.type === 'datetime-local' ? o.type : 'text'}"${o.type === 'url' || o.type === 'email' || o.type === 'tel' ? ` inputmode="${o.type}"` : ''} autocomplete="off"${['url', 'email', 'ssid', 'pass'].includes(id) ? ' autocapitalize="none" spellcheck="false"' : ''} value="${esc(value)}">`;
    return `<div class="f"><label for="${key}">${label}${o.need ? '' : ' <span class="opt">(optional)</span>'}</label>${o.hint ? `<small id="${key}-h">${o.hint}</small>` : ''}${control}<p class="err" id="${key}-e">${esc(wrong)}</p></div>`;
  }
  const KIND_ICONS = {
    link: 'globe',
    wifi: 'wifi',
    contact: 'people',
    phone: 'phone',
    sms: 'message',
    email: 'mail',
    event: 'calendar',
  };
  const caption = () =>
    `<div class="f"><label for="caption">Caption <span class="opt">(optional)</span></label><small id="caption-h">Say what people get, such as “Scan to book a vaccine”.</small><input type="text" id="caption" maxlength="120" aria-describedby="caption-h" value="${esc(d.caption)}"><div class="row quick" role="group" aria-label="Quick captions">${Qr.phrases(
      d.type,
    )
      .map((t) => `<button type="button" data-say="${esc(t)}">${esc(t)}</button>`)
      .join('')}</div></div>`;
  // a small picture of each frame in the colors of the design
  const frameArt = (frame) => {
    const { fg, eye, bg } = d;
    const art = Qr.draw(Qr.normalize({ fg, eye, bg, frame, caption: 'Scan me!' }), { code: SAMPLE });
    return `<img alt="" src="data:image/svg+xml,${encodeURIComponent(art.svg)}">`;
  };
  const PANELS = {
    what() {
      const t = TYPES[d.type];
      const show = (list) => list.map((f) => field(f, d.v[f[0]] ?? '')).join('');
      const extra = t.fields.filter((f) => f[2]?.more);
      return `<p>Fill this in, or <a href="templates/">start from a template</a>.</p>
${radios(
  'type',
  'What should the code do?',
  Object.entries(TYPES).map(([id, k]) => [
    id,
    `<b>${k.name}</b><small>${k.about}</small>`,
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${Qr.ICONS[KIND_ICONS[id]]?.[1] ?? 'M5 6.5V4h14v2.5M12 4v16M9 20h6'}"/></svg>`,
  ]),
  d.type,
  'kinds',
)}
<div class="stack">${show(t.fields.filter((f) => !f[2]?.more))}</div>
${extra.length ? `<details${extra.some((f) => d.v[f[0]]) ? ' open' : ''}><summary>${t.more[0]}</summary><p>${t.more[1]}</p><div class="stack">${show(extra)}</div></details>` : ''}
${caption()}
${Qr.SPELL[d.type] ? `<label class="tick"><input type="checkbox" id="spell"${d.spell ? ' checked' : ''}><span>Print the ${Qr.SPELL[d.type].toLowerCase()} too<small>For people who cannot scan a code.</small></span></label>` : ''}
<div class="row"><button type="button" class="go" data-go="look">Next: design</button></div>`;
    },
    look() {
      const swatch = (l) =>
        `<img alt="" style="background:${Qr.tones(l).wall}" src="data:image/svg+xml,${encodeURIComponent(Qr.draw(Qr.normalize({ ...l, caption: 'Scan me!' }), { code: SAMPLE }).svg)}">`;
      const color = (id, label) =>
        `<div class="color" role="group" aria-label="${label}"><input type="color" id="${id}-pick" data-color="${id}" aria-label="${label}, color picker" value="${d[id]}"><div class="f"><label for="${id}">${label}</label><input type="text" id="${id}" data-color="${id}" value="${d[id]}" spellcheck="false" autocapitalize="none" aria-describedby="${id}-e"><p class="err" id="${id}-e"></p></div></div>`;
      const middle = d.logo && !d.icon ? 'logo' : d.icon ? 'icon' : pick;
      const icon = ([id, [name, path]]) => [
        id,
        `<span class="vh">${name}</span>`,
        `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`,
      ];
      return `<section><h2>Brands</h2>
<div class="row magic"><button type="button" class="go" id="match">Match my logo</button><button type="button" id="surprise">Surprise me</button><button type="button" id="undo"${looks.length ? '' : ' hidden'}>Undo</button><input type="file" id="match-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label="Choose your logo" hidden></div>
<p>Add your logo and the colors follow, or pick a ready-made brand.</p>
<ul class="looks">${[...store.brands.map((b) => [b, `b:${b.id}`]), ...Qr.PRESETS.map((p, i) => [p, `p:${i}`])]
        .map(
          ([b, id]) =>
            `<li><button type="button" data-look="${id}">${swatch(b.look)}<span>${esc(b.name)}</span></button>${id[0] === 'b' ? `<button type="button" class="x" data-unbrand="${b.id}"><span class="vh">Delete ${esc(b.name)}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg></button>` : ''}</li>`,
        )
        .join('')}</ul></section>
<section><h2>Colors</h2><div class="stack">${color('fg', 'Code')}${color('eye', 'Corners')}${color('bg', 'Background')}</div></section>
<section><h2>Shapes</h2>
${radios('dots', 'Small squares', Object.entries(Qr.DOTS), d.dots)}
${radios('eyes', 'Corners', Object.entries(Qr.EYES), d.eyes)}
</section>
<section><h2>Frame and caption</h2>
${radios(
  'frame',
  'Frame',
  Object.entries(Qr.FRAMES).map(([id, name]) => [id, name, frameArt(id)]),
  d.frame,
  'kinds frames',
)}
${caption()}</section>
<section><h2>Picture in the middle</h2>
${radios(
  'middle',
  'Kind of picture',
  [
    ['', 'None'],
    ['icon', 'Symbol'],
    ['logo', 'Your logo'],
  ],
  middle,
)}
${middle === 'icon' ? radios('icon', 'Symbol', Object.entries(Qr.ICONS).map(icon), d.icon, 'pills icons') : ''}
${middle === 'logo' ? `<div class="f"><label for="logo">${d.logo ? 'Change the logo' : 'Logo file'}</label><small id="logo-h">PNG, JPG, WebP or SVG. A simple mark works better than small words. The file stays on your device.</small><input type="file" id="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-describedby="logo-h logo-e"><p class="err" id="logo-e" role="alert"></p></div>` : ''}
${d.logo || d.icon ? `<div class="f"><label for="size">Size of the picture</label><small id="size-h">Bigger pictures hide more of the code.</small><input type="range" id="size" min="${Qr.SIZE[0]}" max="${Qr.SIZE[1]}" step="2" value="${d.size}" aria-describedby="size-h" aria-valuetext="${d.size}% of the code"></div>` : ''}</section>
<section class="try"><h2>Save this as a brand</h2>
<p>Keeps the colors, shapes and picture, so your next code matches.</p>
<form id="brand-form" class="row"><div class="f grow"><label for="brand">Brand name</label><input type="text" id="brand" maxlength="60" required></div><button type="submit">Save brand</button></form></section>
<div class="row"><button type="button" class="go" data-go="out">Next: download</button></div>`;
    },
    out() {
      return `<section><h2>Before you print</h2><div id="checks"></div></section>
<section><h2>Download</h2>
<div class="stack"><div class="f"><label for="name">Name for this code <span class="opt">(optional)</span></label><small id="name-h">Used for the file name and in My codes.</small><input type="text" id="name" maxlength="120" aria-describedby="name-h" value="${esc(d.name)}"></div>
<div class="f"><label for="px">PNG size</label><select id="px"><option value="1000">1,000 pixels, for screens and email</option><option value="2000" selected>2,000 pixels, for flyers and signs</option><option value="4000">4,000 pixels, for posters</option></select></div></div>
<div class="row"><button type="button" class="go" id="x-svg">Download SVG</button><button type="button" class="go" id="x-png">Download PNG</button><button type="button" id="x-copy">Copy picture</button></div>
<p class="hint">SVG stays sharp at any size, so it is best for print shops and design programs. Use PNG for Word, email and social media.</p></section>
<section><h2>Size in print</h2>
<div class="f"><label for="far">How far away will people stand?</label><select id="far">${[
        [1, 'Holding it, as with a flyer or card'],
        [3, 'Across a counter, about 3 feet'],
        [6, 'In front of a poster, about 6 feet'],
        [12, 'Across a room, about 12 feet'],
        [25, 'Outdoors, about 25 feet'],
      ]
        .map(([v, n]) => `<option value="${v}"${v === far ? ' selected' : ''}>${n}</option>`)
        .join('')}</select></div><p id="print" role="status"></p></section>
<section><h2>Alt text</h2><p>Paste this into the alt text box wherever you place the picture.</p><p class="try" id="alt"></p><div class="row"><button type="button" id="x-alt">Copy alt text</button></div></section>`;
    },
  };
  const looks = []; // earlier looks, for Undo
  // Changes colors and shapes together, and remembers what they were.
  function relook(look) {
    looks.push(Qr.normalizeLook(d));
    if (looks.length > 30) looks.shift();
    Object.assign(d, Qr.normalizeLook({ ...d, ...look }));
    lively = true;
    pick = '';
    keep();
    panel();
  }
  let pick = '', // the kind of picture someone chose before adding it
    far = 1;
  function checks() {
    const list = Qr.advice(d);
    if (!now.error && now.reads === false)
      list.unshift([
        2,
        'The test reader could not read this code. Try squares instead of dots, darker colors or a smaller picture.',
      ]);
    const good = !now.error && now.reads ? [[0, 'The test reader can read this code.']] : [];
    $('checks').innerHTML = `<ul class="checks">${[
      ...list,
      ...good,
      ...(now.error
        ? []
        : [[1, 'Scan a printed copy with an iPhone and an Android phone. Nothing replaces that test.']]),
    ]
      .map(([level, t]) => `<li>${mark(['good', 'wait', 'bad'][level])}<span>${esc(t)}</span></li>`)
      .join('')}</ul>`;
    $('alt').textContent = now.error ? 'Finish the content first.' : Qr.alt(d);
    if (now.error) return ($('print').textContent = 'Finish the content first.');
    const cm = Qr.printWidth(d, far);
    $('print').textContent =
      `Print the whole picture at least ${(Math.ceil((cm / 2.54) * 4) / 4).toLocaleString('en-US')} inches (${Math.ceil(cm)} cm) wide.`;
  }
  function panel(focus) {
    const had = focus || ($('side').contains(document.activeElement) ? document.activeElement.id : '');
    for (const t of ['what', 'look', 'out']) {
      const on = t === tab;
      $('tab-' + t).setAttribute('aria-selected', on);
      $('tab-' + t).tabIndex = on ? 0 : -1;
      $('p-' + t).hidden = !on;
      $('p-' + t).innerHTML = on ? PANELS[t]() : '';
    }
    if (tab === 'out') checks();
    if (had) $(had)?.focus({ preventScroll: !focus });
  }
  function go(to, focus = 'tab-' + to) {
    tab = to;
    panel(focus);
    $('side').scrollIntoView({ block: 'start' });
    $(focus)?.focus();
  }
  // Errors appear when someone leaves a field, not while they type.
  function errors() {
    for (const e of $('side').querySelectorAll('.err[id^="v-"]')) {
      const id = e.id.slice(2, -2);
      const text = now.field === id ? now.error : '';
      e.textContent = text;
      const input = $('v-' + id);
      text ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
    }
  }

  /* ---------- editing ---------- */
  const side = $('side');
  side.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.v) {
      const v = t.type === 'checkbox' ? t.checked : t.value;
      v ? (d.v[t.dataset.v] = v) : delete d.v[t.dataset.v];
      keep();
      if (t.getAttribute('aria-invalid')) errors();
    } else if (t.id === 'caption' || t.id === 'name') {
      d[t.id] = t.value;
      keep();
    } else if (t.id === 'spell') {
      d.spell = t.checked;
      keep();
    } else if (t.id === 'size') {
      d.size = +t.value;
      t.setAttribute('aria-valuetext', `${d.size}% of the code`);
      keep();
    } else if (t.dataset.color) {
      const id = t.dataset.color;
      const c = Qr.hex(t.value, '');
      if (!c) return;
      d[id] = c;
      if (t.type === 'color') $(id).value = c;
      else $(id + '-pick').value = c;
      $(id + '-e').textContent = '';
      $(id).removeAttribute('aria-invalid');
      keep();
    }
  });
  side.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.v) errors();
    else if (t.dataset.color && t.type === 'text') {
      const ok = Qr.hex(t.value, '');
      $(t.id + '-e').textContent = ok ? '' : 'Enter a color code such as #0c3a34';
      ok ? t.removeAttribute('aria-invalid') : t.setAttribute('aria-invalid', 'true');
      if (ok) t.value = ok;
    } else if (t.name === 'type') {
      d.type = t.value;
      keep();
      panel();
    } else if (t.name === 'middle') {
      pick = t.value;
      // a logo is kept while someone tries a symbol, until they choose None
      d.icon = pick === 'icon' ? d.icon || 'heart' : '';
      if (!pick) d.logo = '';
      keep();
      panel();
    } else if (['dots', 'eyes', 'frame', 'icon'].includes(t.name)) {
      d[t.name] = t.value;
      lively = t.name !== 'icon' && t.name !== 'frame';
      // frames are made to hold words, so an empty one gets a caption to start from
      const fill = t.name === 'frame' && t.value !== 'plain' && !d.caption.trim();
      if (fill) $('caption').value = d.caption = Qr.phrases(d.type)[0];
      keep();
      if (fill) say(`Caption set to “${d.caption}” You can change it below.`);
    } else if (t.id === 'logo') addLogo(t.files[0]);
    else if (t.id === 'match-file') addLogo(t.files[0], true);
    else if (t.id === 'far') {
      far = +t.value;
      checks();
    }
  });
  async function addLogo(file, match = false) {
    if (!file) return;
    const wrong = (text) => (match ? say(text, true) : ($('logo-e').textContent = text));
    if (file.size > 15e6) return wrong('This file is larger than 15 MB. Choose a smaller one.');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const [w, h] = [img.naturalWidth || 512, img.naturalHeight || 512];
      if (Math.max(w / h, h / w) > 5)
        return wrong('This logo is too long and thin. Use one that is closer to a square.');
      // Redrawing the file leaves only its pixels: no scripts, locations or other hidden details.
      const k = Math.min(file.type === 'image/svg+xml' ? Infinity : 1, 512 / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * k));
      canvas.height = Math.max(1, Math.round(h * k));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const look = { logo: canvas.toDataURL('image/png'), ratio: w / h, icon: '' };
      if (match) Object.assign(look, Qr.fromPixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data));
      relook(look);
      if (!match) $('size').focus();
      say(match ? 'Colors matched to your logo' : 'Logo added');
    } catch {
      wrong('This file could not be opened as a picture. Try a PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  side.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('brand').value.trim();
    if (!name) return;
    const same = store.brands.find((b) => b.name.toLowerCase() === name.toLowerCase());
    if (same) same.look = Qr.normalizeLook(d);
    else store.brands.unshift({ id: uid(), name, look: Qr.normalizeLook(d) });
    save();
    panel('brand');
    say(same ? `${name} updated` : `${name} saved. It is now at the top of Brands.`);
  });
  side.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.go) go(b.dataset.go);
    else if (b.dataset.say) {
      $('caption').value = d.caption = b.dataset.say;
      keep();
      say(`Caption set to “${d.caption}”`);
    } else if (b.dataset.look) {
      const [kind, id] = b.dataset.look.split(':');
      const found = kind === 'b' ? store.brands.find((x) => x.id === id) : Qr.PRESETS[id];
      // ready-made looks leave the picture alone
      const { icon, logo, ratio, size, ...rest } = found.look;
      relook(kind === 'b' ? found.look : rest);
      side.querySelector(`[data-look="${CSS.escape(b.dataset.look)}"]`)?.focus({ preventScroll: true });
      say(`${found.name} applied`);
    } else if (b.dataset.unbrand) {
      const brand = store.brands.find((x) => x.id === b.dataset.unbrand);
      ask(`Delete ${brand.name}?`, 'Codes that already use this brand keep their look.', () => {
        store.brands = store.brands.filter((x) => x !== brand);
        save();
        panel();
        side.querySelector('[data-look]').focus();
        say('Brand deleted');
      });
    } else if (b.id === 'match') $('match-file').click();
    else if (b.id === 'surprise') {
      relook(Qr.surprise());
      say('New look. Press again for another.');
    } else if (b.id === 'undo') {
      const last = looks.pop();
      Object.assign(d, last);
      lively = true;
      pick = '';
      keep();
      panel(looks.length ? 'undo' : 'surprise');
      say('Went back to the look before');
    } else if (b.id.startsWith('x-')) exporting(b.id.slice(2));
  });

  const tabs = document.querySelector('.tabs');
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) {
      tab = b.id.slice(4);
      panel(b.id);
    }
  });
  tabs.addEventListener('keydown', (e) => {
    const all = ['what', 'look', 'out'],
      i = all.indexOf(tab);
    const to = { ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    tab = all[to];
    panel('tab-' + tab);
  });

  /* ---------- downloads ---------- */
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  const fileName = (ext) =>
    `${
      Qr.title(d)
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z\d]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60) || 'qr-code'
    }.${ext}`;
  const toPng = (canvas) =>
    new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No picture'))), 'image/png'),
    );
  const png = async () => {
    const [canvas] = await paint(now.art, Math.ceil(+$('px').value / now.art.unit));
    return toPng(canvas);
  };
  // the content is not finished, so go to the field that needs attention
  function stuck() {
    go('what', 'v-' + now.field);
    errors();
    say(now.error, true);
  }
  async function exporting(kind) {
    if (now.error) return stuck();
    try {
      if (kind === 'svg') {
        download(new Blob([now.art.svg], { type: 'image/svg+xml' }), fileName('svg'));
        say('SVG downloaded');
      } else if (kind === 'png') {
        download(await png(), fileName('png'));
        say('PNG downloaded');
      } else if (kind === 'copy') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]);
        say('Picture copied');
      } else {
        await navigator.clipboard.writeText(Qr.alt(d));
        say('Alt text copied');
      }
    } catch {
      say(
        kind === 'png'
          ? 'The picture could not be made. Try a smaller size.'
          : 'This browser did not allow copying. Download the file, or select the text and copy it.',
        true,
      );
    }
  }

  /* ---------- my codes ---------- */
  function codes() {
    $('none').hidden = store.items.length > 0;
    $('list').innerHTML = [...store.items]
      .sort((a, b) => b.t - a.t)
      .map(({ id, t, d: x }) => {
        const made = Qr.read(x);
        const { svg } = Qr.draw(x, made.error ? { code: SAMPLE, faded: true } : { code: made.code });
        const name = esc(Qr.title(x));
        return `<li data-id="${esc(id)}"><img alt="" style="background:${Qr.tones(x).wall}" src="data:image/svg+xml,${encodeURIComponent(svg)}"><div class="about"><b>${name}</b><span>${TYPES[x.type].name}, ${new Date(t).toLocaleDateString('en-US', { dateStyle: 'medium' })}</span></div><div class="row"><button type="button" class="go" data-do="open">Open<span class="vh"> ${name}</span></button><button type="button" data-do="copy">Copy<span class="vh"> ${name}</span></button><button type="button" data-do="drop">Delete<span class="vh"> ${name}</span></button></div></li>`;
      })
      .join('');
  }
  $('list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const i = store.items.find((x) => x.id === b.closest('li').dataset.id);
    if (b.dataset.do === 'open') open(i);
    else if (b.dataset.do === 'copy') {
      const copy = { id: uid(), t: Date.now(), d: Qr.normalize({ ...i.d, name: `${Qr.title(i.d)} copy` }) };
      store.items.unshift(copy);
      save();
      codes();
      $('list').querySelector(`[data-id="${copy.id}"] button`).focus();
      say('Copied');
    } else
      ask(
        `Delete ${Qr.title(i.d)}?`,
        'Printed copies keep working. The design cannot be brought back.',
        () => {
          store.items = store.items.filter((x) => x !== i);
          if (store.cur === i.id) {
            store.cur = '';
            d = blank(Qr.normalizeLook(d));
            draw();
          }
          save();
          codes();
          $('h-codes').focus();
          say('Deleted');
        },
      );
  });
  function open(i, focus = 'h-studio') {
    store.cur = i?.id ?? '';
    // a new code starts with the look of the last one
    d = i?.d ?? blank(Qr.normalizeLook(d));
    looks.length = 0;
    pick = '';
    tab = 'what';
    save();
    lively = true;
    location.hash = 'studio';
    route();
    $(focus)?.focus();
  }
  $('new').addEventListener('click', () => open(null));

  $('backup').addEventListener('click', () => {
    const { items, brands } = store;
    if (!items.length && !brands.length) return say('There is nothing to back up yet');
    const body = JSON.stringify({ app: 'qr-studio', items, brands }, null, 1);
    download(new Blob([body], { type: 'application/json' }), 'qr-studio-backup.json');
    say('Backup downloaded');
  });
  $('restore').addEventListener('click', () => $('restore-file').click());
  $('restore-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (raw?.app !== 'qr-studio') throw new Error();
      const theirs = tidy(raw);
      const fresh = (mine, list) => list.filter((x) => !mine.some((m) => m.id === x.id));
      const items = fresh(store.items, theirs.items),
        brands = fresh(store.brands, theirs.brands);
      store.items.push(...items);
      store.brands.push(...brands);
      save();
      codes();
      panel();
      const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
      say(
        items.length + brands.length
          ? `Added ${count(items.length, 'code')} and ${count(brands.length, 'brand')}`
          : 'Everything in this backup is already here',
      );
    } catch {
      say('This file is not a QR Studio backup', true);
    }
  });

  /* ---------- questions ---------- */
  let yes = null;
  function ask(heading, text, then) {
    $('ask-h').textContent = heading;
    $('ask-p').textContent = text;
    yes = then;
    $('ask').showModal();
  }
  $('ask-no').addEventListener('click', () => $('ask').close());
  $('ask-yes').addEventListener('click', () => {
    $('ask').close();
    yes?.();
  });

  /* ---------- views ---------- */
  function route() {
    const list = location.hash === '#codes';
    $('v-codes').hidden = !list;
    $('v-studio').hidden = list;
    for (const [id, on] of [
      ['n-codes', list],
      ['n-studio', !list],
    ])
      on ? $(id).setAttribute('aria-current', 'page') : $(id).removeAttribute('aria-current');
    if (list) {
      codes();
      document.title = 'My codes | QR Studio';
    } else {
      draw();
      panel();
    }
  }
  addEventListener('hashchange', () => {
    if (!['', '#codes', '#studio'].includes(location.hash)) return;
    route();
    scrollTo(0, 0);
    $(location.hash === '#codes' ? 'h-codes' : 'h-studio').focus({ preventScroll: true });
  });

  const use = new URLSearchParams(location.search).get('use');
  if (use !== null) {
    history.replaceState(null, '', location.pathname + location.hash);
    const t = TEMPLATES.find((x) => x.slug === use);
    if (t) {
      d = Qr.normalize(structuredClone(t.design));
      store.cur = '';
      keep();
    }
  }
  draw();
  lively = true;
  route();
}
