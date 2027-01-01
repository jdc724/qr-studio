'use strict';
// Turns a design into a QR code: what it says, how it is drawn, and what might stop it from scanning.
// Nothing here touches the page, so the build and the tests use the same file.
const Qr = (() => {
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const r2 = (n) => Math.round(n * 100) / 100;

  /* ---------- what a code can hold ---------- */
  // Each field is [id, label, options]. Options: type, hint, need (must be filled in), more (in the extra section).
  const TYPES = {
    link: {
      name: 'Web page',
      about: 'Opens a web address',
      fields: [
        [
          'url',
          'Web address',
          {
            need: 'Enter a web address',
            type: 'url',
            hint: 'A short address makes a code that is easier to scan.',
          },
        ],
        ['source', 'Where the code will be', { more: 1, hint: 'Such as lobby-poster' }],
        ['medium', 'Kind of material', { more: 1, hint: 'Such as poster or mailer' }],
        ['campaign', 'Campaign', { more: 1, hint: 'Such as flu-2027' }],
      ],
      more: [
        'Count visits in your web analytics',
        'These words are added to the address as utm tags. Your analytics can then show which poster or flyer brought people in.',
      ],
    },
    wifi: {
      name: 'Wi-Fi',
      about: 'Joins a network',
      fields: [
        ['ssid', 'Network name', { need: 'Enter the network name', hint: 'Capital letters matter.' }],
        ['pass', 'Password', { hint: 'Anyone who scans the code can see it. Use a guest network.' }],
        [
          'security',
          'Security',
          {
            options: [
              ['WPA', 'WPA, WPA2 or WPA3'],
              ['WEP', 'WEP (old)'],
              ['nopass', 'No password'],
            ],
          },
        ],
        ['hidden', 'The network is hidden', { type: 'checkbox' }],
      ],
    },
    contact: {
      name: 'Contact card',
      about: 'Saves a person or office',
      fields: [
        ['first', 'First name'],
        ['last', 'Last name'],
        ['org', 'Organization'],
        ['job', 'Job title'],
        ['phone', 'Phone', { type: 'tel' }],
        ['email', 'Email', { type: 'email' }],
        ['url', 'Web address', { type: 'url' }],
      ],
    },
    phone: {
      name: 'Phone call',
      about: 'Dials a number',
      fields: [
        [
          'phone',
          'Phone number',
          { need: 'Enter a phone number', type: 'tel', hint: 'Letters work too, as in 1-800-QUIT-NOW.' },
        ],
      ],
    },
    sms: {
      name: 'Text message',
      about: 'Starts a text to a number',
      fields: [
        ['phone', 'Phone number', { need: 'Enter a phone number', type: 'tel' }],
        ['body', 'Message', { type: 'area', hint: 'People can change it before they send it.' }],
      ],
    },
    email: {
      name: 'Email',
      about: 'Starts an email',
      fields: [
        ['email', 'Send to', { need: 'Enter an email address', type: 'email' }],
        ['subject', 'Subject'],
        ['body', 'Message', { type: 'area' }],
      ],
    },
    event: {
      name: 'Event',
      about: 'Adds a date to a calendar',
      fields: [
        ['title', 'Event name', { need: 'Enter the event name' }],
        ['start', 'Starts', { need: 'Enter when the event starts', type: 'datetime-local' }],
        ['end', 'Ends', { type: 'datetime-local' }],
        ['place', 'Place'],
        ['notes', 'Details', { type: 'area' }],
      ],
    },
    text: {
      name: 'Plain text',
      about: 'Shows words, with no internet needed',
      fields: [['text', 'Words', { need: 'Enter some words', type: 'area' }]],
    },
  };
  const fieldOf = (type, id) => TYPES[type].fields.find((f) => f[0] === id);

  /* ---------- looks ---------- */
  const DOTS = { square: 'Squares', round: 'Rounded', dots: 'Dots' };
  const EYES = { square: 'Square', round: 'Rounded', circle: 'Circle' };
  const FRAMES = {
    plain: 'Words only',
    band: 'Band below',
    top: 'Band above',
    frame: 'Border',
    label: 'Label',
    bubble: 'Speech bubble',
    corners: 'Viewfinder',
    ribbon: 'Ribbon',
    phone: 'Phone',
  };
  // how far each frame reaches past the left and right of the code's blank border, in tenths of a square
  const SIDES = { frame: 10, label: 10, corners: 20, ribbon: 50, phone: 20 };
  // captions to choose with one press: some for every code, then some for each kind
  const SAY = ['Scan me!', 'Scan to learn more', '¡Escanéame!'];
  const SAY_MORE = {
    link: ['Scan to sign up', 'Scan to book', 'Tell us what you think'],
    wifi: ['Free Wi-Fi', 'Scan to connect'],
    contact: ['Save my contact', 'Stay in touch'],
    phone: ['Scan to call'],
    sms: ['Scan to text us'],
    email: ['Scan to email us'],
    event: ['Save the date', 'Add to your calendar'],
    text: ['Scan to read'],
  };
  const phrases = (type) => [...SAY, ...SAY_MORE[type]];
  const ICONS = {
    heart: ['Heart', 'M12 20.5 4 12.3a5 5 0 0 1 8-5.8 5 5 0 0 1 8 5.8z'],
    shield: ['Shield', 'M12 3 4.5 6v5.5c0 4.5 3 7.8 7.5 9.5 4.5-1.7 7.5-5 7.5-9.5V6zM8.5 12l2.5 2.5 4.5-5'],
    plus: ['Health cross', 'M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z'],
    calendar: ['Calendar', 'M4 6h16v14H4zM4 10.5h16M8.5 3v5M15.5 3v5'],
    phone: [
      'Phone',
      'M5 3.5h4l2 5-2.5 1.8a12 12 0 0 0 5.2 5.2L15.5 13l5 2v4a1.8 1.8 0 0 1-2 1.8C10.5 20 4 13.5 3.2 5.5a1.8 1.8 0 0 1 1.8-2z',
    ],
    message: ['Message', 'M4 5h16v11.5h-8.5L7 20.5v-4H4z'],
    mail: ['Envelope', 'M3.5 5.5h17v13h-17zM4 6.5l8 6.5 8-6.5'],
    wifi: [
      'Wi-Fi',
      'M3 9.5a13 13 0 0 1 18 0M6.2 13a8.3 8.3 0 0 1 11.6 0M9.3 16.3a4 4 0 0 1 5.4 0M12 19.8v.01',
    ],
    globe: [
      'Globe',
      'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c5 5 5 12 0 17-5-5-5-12 0-17z',
    ],
    drop: ['Water drop', 'M12 3.5c4 4.8 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2-6.2 6-11z'],
    food: ['Fork and knife', 'M5 3.5v5a3 3 0 0 0 6 0v-5M8 3.5v17M18.5 20.5v-17c-3 1.5-4 5-4 9h4'],
    people: [
      'People',
      'M9 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM2.5 20c0-3.6 2.8-6 6.5-6s6.5 2.4 6.5 6M15.5 4.5a3.6 3.6 0 0 1 0 6.8M18 14.5c2.2.8 3.5 2.8 3.5 5.5',
    ],
  };
  const LOOK = {
    fg: '#0c3a34',
    eye: '#0c3a34',
    bg: '#ffffff',
    dots: 'square',
    eyes: 'square',
    frame: 'plain',
    icon: '',
    logo: '',
    ratio: 1,
    size: 22,
  };
  const SIZE = [14, 28];
  const PRESETS = [
    ['Classic', { fg: '#000000', eye: '#000000' }],
    ['Evergreen', { fg: '#0c3a34', eye: '#0b5c4e', dots: 'round', eyes: 'round', frame: 'band' }],
    ['Harbor', { fg: '#12355b', eye: '#1a5fa8', dots: 'dots', eyes: 'circle', frame: 'plain' }],
    ['Plum', { fg: '#4b1d52', eye: '#8a2f78', dots: 'round', eyes: 'circle', frame: 'frame' }],
    ['Brick', { fg: '#6b1f12', eye: '#a8371f', bg: '#fff8f2', eyes: 'round', frame: 'frame' }],
    ['Sunrise', { fg: '#3a2a00', eye: '#7a4a00', bg: '#fff1c2', dots: 'dots', eyes: 'round', frame: 'band' }],
    ['Cobalt', { fg: '#1b2a8a', eye: '#2f4be0', dots: 'dots', eyes: 'round', frame: 'bubble' }],
    ['Poppy', { fg: '#8c1235', eye: '#cf1f4d', dots: 'round', eyes: 'circle', frame: 'label' }],
  ].map(([name, look]) => ({ name, look: { ...LOOK, ...look } }));

  /* ---------- keeping saved or opened designs safe ---------- */
  const hex = (v, or) => {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v ?? '').trim());
    if (!m) return or;
    return '#' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase();
  };
  const oneOf = (list, v, or) => (Object.hasOwn(list, v) ? v : or);
  const num = (v, min, max, or) => (Number.isFinite(+v) ? Math.min(max, Math.max(min, +v)) : or);
  function normalizeLook(raw) {
    const d = raw ?? {};
    return {
      fg: hex(d.fg, LOOK.fg),
      eye: hex(d.eye, LOOK.eye),
      bg: hex(d.bg, LOOK.bg),
      dots: oneOf(DOTS, d.dots, LOOK.dots),
      eyes: oneOf(EYES, d.eyes, LOOK.eyes),
      frame: oneOf(FRAMES, d.frame, LOOK.frame),
      icon: oneOf(ICONS, d.icon, ''),
      // only pictures that this app has redrawn as PNG
      logo: /^data:image\/png;base64,[\w+/]+=*$/.test(d.logo ?? '') ? d.logo : '',
      ratio: num(d.ratio, 0.2, 5, 1),
      size: Math.round(num(d.size, ...SIZE, LOOK.size)),
    };
  }
  function normalize(raw) {
    const d = raw ?? {};
    const type = oneOf(TYPES, d.type, 'link');
    const v = {};
    // answers for the other kinds are kept, so nothing is lost when someone looks around
    for (const t of Object.values(TYPES))
      for (const [id] of t.fields)
        if (d.v?.[id]) v[id] = d.v[id] === true ? true : String(d.v[id]).slice(0, 4000);
    return {
      type,
      v,
      name: String(d.name ?? '').slice(0, 120),
      caption: String(d.caption ?? '').slice(0, 120),
      spell: !!d.spell,
      ...normalizeLook(d),
    };
  }

  /* ---------- the text inside the code ---------- */
  const KEYPAD = { abc: 2, def: 3, ghi: 4, jkl: 5, mno: 6, pqrs: 7, tuv: 8, wxyz: 9 };
  const digits = (s) =>
    (/^\s*\+/.test(s) ? '+' : '') +
    s
      .toLowerCase()
      .replace(/[a-z]/g, (c) => KEYPAD[Object.keys(KEYPAD).find((k) => k.includes(c))])
      .replace(/\D/g, '');
  const fail = (field, message) => {
    throw Object.assign(new Error(message), { field });
  };
  function address(s, field = 'url') {
    let text = s.trim();
    if (!/^https?:\/\//i.test(text)) {
      if (/^[a-z][a-z\d+.-]*:\/\//i.test(text) || /^(mailto|tel|sms|javascript|data|file):/i.test(text))
        fail(field, 'Use an address that starts with https://');
      text = 'https://' + text;
    }
    let url;
    try {
      url = new URL(text);
    } catch {}
    if (!url || /\s/.test(text) || !/[^.]\.[^.]/.test(url.hostname))
      fail(field, 'This does not look like a web address. Check for spaces and missing dots.');
    const bare = url.pathname === '/' && !url.search && !url.hash && !text.endsWith('/');
    return bare ? url.href.slice(0, -1) : url.href;
  }
  const phone = (s) => {
    const n = digits(s);
    if (n.replace('+', '').length < 3 || n.length > 16) fail('phone', 'Check the phone number');
    return n;
  };
  const mail = (s) => {
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s.trim())) fail('email', 'Check the email address');
    return s.trim();
  };
  const card = (s) =>
    s
      .trim()
      .replace(/[\\;,]/g, '\\$&')
      .replace(/\r?\n/g, '\\n');
  const stamp = (s, field) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s);
    if (!m) fail(field, 'Enter a date and a time');
    return `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}00`;
  };
  const MAKE = {
    link(v) {
      const url = address(v.url);
      const tags = ['source', 'medium', 'campaign']
        .filter((k) => v[k]?.trim())
        .map((k) => `utm_${k}=${encodeURIComponent(v[k].trim())}`);
      if (!tags.length) return url;
      const [start, hash] = url.split(/(?=#)/);
      return start + (start.includes('?') ? '&' : '?') + tags.join('&') + (hash ?? '');
    },
    wifi(v) {
      const safe = (s) => s.replace(/[\\;,":]/g, '\\$&');
      const open = v.security === 'nopass' || !v.pass;
      if (!v.pass && v.security && v.security !== 'nopass')
        fail('pass', 'Enter the password, or choose “No password”');
      return `WIFI:T:${open ? 'nopass' : v.security || 'WPA'};S:${safe(v.ssid)};${open ? '' : `P:${safe(v.pass)};`}${v.hidden ? 'H:true;' : ''};`;
    },
    contact(v) {
      const t = (k) => card(v[k] ?? '');
      const full = [t('first'), t('last')].filter(Boolean).join(' ') || t('org');
      if (!full) fail('first', 'Enter a name or an organization');
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${t('last')};${t('first')};;;`,
        `FN:${full}`,
        t('org') && `ORG:${t('org')}`,
        t('job') && `TITLE:${t('job')}`,
        t('phone') && `TEL:${phone(v.phone)}`,
        t('email') && `EMAIL:${mail(v.email)}`,
        t('url') && `URL:${address(v.url)}`,
        'END:VCARD',
      ]
        .filter(Boolean)
        .join('\r\n');
    },
    phone: (v) => `tel:${phone(v.phone)}`,
    sms: (v) => `SMSTO:${phone(v.phone)}:${(v.body ?? '').trim()}`,
    email(v) {
      const more = ['subject', 'body']
        .filter((k) => v[k]?.trim())
        .map((k) => `${k}=${encodeURIComponent(v[k].trim().replace(/\r?\n/g, '\r\n'))}`);
      return `mailto:${mail(v.email)}${more.length ? '?' + more.join('&') : ''}`;
    },
    event(v) {
      const start = stamp(v.start, 'start'),
        end = v.end ? stamp(v.end, 'end') : '';
      if (end && end <= start) fail('end', 'The event must end after it starts');
      return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        `SUMMARY:${card(v.title)}`,
        `DTSTART:${start}`,
        end && `DTEND:${end}`,
        v.place?.trim() && `LOCATION:${card(v.place)}`,
        v.notes?.trim() && `DESCRIPTION:${card(v.notes)}`,
        'END:VEVENT',
        'END:VCALENDAR',
      ]
        .filter(Boolean)
        .join('\r\n');
    },
    text: (v) => v.text,
  };

  /* ---------- the pattern ---------- */
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const attempt = (text, version, level) => {
    try {
      const q = qrcode(version, level);
      q.addData(text, 'Byte');
      q.make();
      return q;
    } catch {
      return null; // it does not fit
    }
  };
  // A picture in the middle hides some squares, so those codes carry more spare information (Q is a quarter,
  // H is nearly a third). Every code takes the next level up when that does not add squares.
  function encode(text, covered = 0) {
    let level = covered > 22 ? 'H' : covered ? 'Q' : 'M';
    let q = attempt(text, 0, level);
    if (!q) return null;
    const version = (q.getModuleCount() - 17) / 4;
    for (const more of level === 'M' ? ['Q', 'H'] : ['H']) {
      const next = attempt(text, version, more);
      if (!next) break;
      [q, level] = [next, more];
    }
    return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c), level };
  }
  // → { text, code } or { error, field }
  function read(d) {
    try {
      const empty = TYPES[d.type].fields.find(([id, , o]) => o?.need && !String(d.v[id] ?? '').trim());
      if (empty) fail(empty[0], empty[2].need);
      const text = MAKE[d.type](d.v);
      const code = encode(text, d.icon || d.logo ? d.size : 0);
      if (!code)
        fail(
          TYPES[d.type].fields[0][0],
          'This is too much for one QR code. Shorten it, or link to a web page.',
        );
      return { text, code };
    } catch (e) {
      if (!('field' in e)) throw e;
      return { error: e.message, field: e.field };
    }
  }

  /* ---------- words ---------- */
  const clean = (url) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  // The same information for people who can't scan
  function spelled(d) {
    const v = d.v;
    if (read(d).error) return [];
    if (d.type === 'link') return [clean(address(v.url))];
    if (d.type === 'phone' || d.type === 'sms') return [v.phone.trim()];
    if (d.type === 'email') return [v.email.trim()];
    if (d.type === 'wifi')
      return [
        `Network: ${v.ssid}`,
        v.pass && v.security !== 'nopass' ? `Password: ${v.pass}` : 'No password',
      ];
    return [];
  }
  const day = (s) => {
    const [y, m, dd, h, min] = s.split(/\D/).map(Number);
    return new Date(Date.UTC(y, m - 1, dd, h, min)).toLocaleString('en-US', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'UTC',
    });
  };
  function purpose(d) {
    const v = d.v;
    switch (d.type) {
      case 'link':
        return `opens ${spelled(d)[0]}`;
      case 'wifi':
        return `joins the Wi-Fi network ${v.ssid}`;
      case 'contact':
        return `saves contact details for ${[v.first, v.last].filter((s) => s?.trim()).join(' ') || v.org}`;
      case 'phone':
        return `calls ${v.phone.trim()}`;
      case 'sms':
        return `starts a text message to ${v.phone.trim()}`;
      case 'email':
        return `starts an email to ${v.email.trim()}`;
      case 'event':
        return `adds ${v.title.trim()} on ${day(v.start)} to a calendar`;
      default:
        return `shows this text: ${v.text.trim().slice(0, 160)}`;
    }
  }
  const alt = (d) => {
    if (read(d).error) return 'QR code';
    const caption = d.caption.trim();
    return `QR code that ${purpose(d)}${caption ? `. Caption: ${caption}` : ''}`.replace(/\s+/g, ' ');
  };
  const title = (d) => {
    if (d.name.trim()) return d.name.trim();
    if (read(d).error) return 'Untitled code';
    return (
      spelled(d)[0]?.slice(0, 60) ||
      [d.v.title, d.v.org, d.v.first, d.v.text].find((s) => s?.trim()).slice(0, 60)
    );
  };

  /* ---------- letters drawn as shapes ---------- */
  // Letters that the built-in outlines lack are written as ordinary text, which uses a font on the device.
  const drawable = (s) => [...s].every((c) => GLYPHS[c]);
  const widthOf = (s, size) =>
    ([...s].reduce((w, c) => w + (GLYPHS[c]?.[0] ?? (c.codePointAt(0) > 0x2e7f ? 1000 : 620)), 0) * size) /
    1000;
  function wrap(text, size, max) {
    const lines = [];
    for (const word of text.trim().split(/\s+/)) {
      let rest = word;
      const joined = lines.length ? `${lines.at(-1)} ${rest}` : rest;
      if (lines.length && widthOf(joined, size) <= max) {
        lines[lines.length - 1] = joined;
        continue;
      }
      while (widthOf(rest, size) > max) {
        let cut = 1;
        const chars = [...rest];
        while (cut < chars.length && widthOf(chars.slice(0, cut + 1).join(''), size) <= max) cut++;
        // break long addresses after a slash, dot or dash when there is one near the end
        const head = chars.slice(0, cut).join('');
        const soft = Math.max(...['/', '.', '-', '_', '@'].map((c) => head.lastIndexOf(c)));
        const at = soft > head.length / 2 ? soft + 1 : head.length;
        lines.push(head.slice(0, at));
        rest = rest.slice(at);
      }
      if (rest) lines.push(rest);
    }
    return lines;
  }
  function line(text, size, cx, y, color) {
    if (!drawable(text))
      return `<text x="${r2(cx)}" y="${r2(y)}" font-family="'Public Sans',Arial,sans-serif" font-weight="700" font-size="${r2(size)}" text-anchor="middle" fill="${color}">${esc(text)}</text>`;
    let x = 0;
    const shapes = [...text].map((c) => {
      const [w, path] = GLYPHS[c];
      const out = path && `<path transform="translate(${x})" d="${path}"/>`;
      x += w;
      return out;
    });
    const k = size / 1000;
    return `<g transform="translate(${r2(cx - (x * k) / 2)} ${r2(y)}) scale(${Math.round(k * 1e5) / 1e5})" fill="${color}">${shapes.join('')}</g>`;
  }

  /* ---------- drawing: ten units to one square ---------- */
  const QUIET = 4; // blank squares on every side, as the standard asks
  const ring = (x, y, s, r) =>
    r
      ? `M${r2(x + r)} ${y}H${r2(x + s - r)}A${r} ${r} 0 0 1 ${x + s} ${r2(y + r)}V${r2(y + s - r)}A${r} ${r} 0 0 1 ${r2(x + s - r)} ${y + s}H${r2(x + r)}A${r} ${r} 0 0 1 ${x} ${r2(y + s - r)}V${r2(y + r)}A${r} ${r} 0 0 1 ${r2(x + r)} ${y}Z`
      : `M${x} ${y}h${s}v${s}h${-s}z`;
  const RADII = { square: [0, 0, 0], round: [20, 11, 9], circle: [35, 25, 15] };
  // squares covered by the picture in the middle, as [columns, rows]
  function cover(d, n) {
    if (!d.icon && !d.logo) return [0, 0];
    const ratio = d.icon ? 1 : d.ratio;
    const odd = (k) => Math.max(3, 2 * Math.round((k - 1) / 2) + 1);
    const long = (n * d.size) / 100;
    return [odd(ratio >= 1 ? long : long * ratio), odd(ratio >= 1 ? long / ratio : long)];
  }
  function squares(d, code) {
    const { n, dark } = code;
    const [cw, ch] = cover(d, n);
    const mid = (n - 1) / 2;
    const on = (r, c) =>
      r >= 0 &&
      c >= 0 &&
      r < n &&
      c < n &&
      !((r < 7 && (c < 7 || c > n - 8)) || (r > n - 8 && c < 7)) && // the three corners are drawn apart
      !(Math.abs(c - mid) < cw / 2 && Math.abs(r - mid) < ch / 2) &&
      dark(r, c);
    let path = '';
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        if (!on(r, c)) continue;
        const x = (c + QUIET) * 10,
          y = (r + QUIET) * 10;
        if (d.dots === 'square') {
          let w = 1;
          while (on(r, c + w)) w++;
          path += `M${x} ${y}h${w * 10}v10h${-w * 10}z`;
          c += w - 1;
        } else if (d.dots === 'dots') path += `M${x + 0.4} ${y + 5}a4.6 4.6 0 1 1 9.2 0a4.6 4.6 0 1 1-9.2 0z`;
        else {
          const [up, right, down, left] = [on(r - 1, c), on(r, c + 1), on(r + 1, c), on(r, c - 1)];
          const turn = (free, dx, dy, tx, ty) =>
            free ? `a5 5 0 0 1 ${tx} ${ty}` : `l${dx} ${dy}l${tx - dx} ${ty - dy}`;
          path += `M${x + 5} ${y}${turn(!up && !right, 5, 0, 5, 5)}${turn(!down && !right, 0, 5, -5, 5)}${turn(!down && !left, -5, 0, -5, -5)}${turn(!up && !left, 0, -5, 5, -5)}z`;
        }
      }
    return path;
  }
  function picture(d, n) {
    const [cw, ch] = cover(d, n);
    if (!cw) return '';
    const mid = (n / 2 + QUIET) * 10;
    // at least half a square of space all round
    const [w, h] = [cw * 10 - 10, ch * 10 - 10];
    if (d.icon) {
      const k = r2((w * 0.66) / 24);
      return `<circle cx="${mid}" cy="${mid}" r="${r2(w / 2 + 2)}" fill="${d.eye}"/><path transform="translate(${r2(mid - 12 * k)} ${r2(mid - 12 * k)}) scale(${k})" d="${ICONS[d.icon][1]}" fill="none" stroke="${d.bg}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return `<image x="${mid - w / 2}" y="${mid - h / 2}" width="${w}" height="${h}" href="${d.logo}" xlink:href="${d.logo}"/>`;
  }
  const mix = (a, b, part) =>
    '#' +
    [1, 3, 5]
      .map((i) => [a, b].map((c) => parseInt(c.slice(i, i + 2), 16)))
      .map(([x, y]) =>
        Math.round(x + (y - x) * part)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  // What goes around and behind the code. The code and its blank border always fill the square from 0 to W, and no
  // frame may draw inside it. Words need `tail` of height and are `wide` across.
  // → { back, top, bottom, start }: the drawing, how far it reaches above and below the square, and where words begin.
  function surround({ frame, fg, bg }, W, tail, wide) {
    const fill = (color, path) => `<path fill="${color}" d="${path}"/>`;
    const block = (x, y, w, h) => `M${x} ${y}h${w}v${h}H${x}z`;
    const code = fill(bg, block(0, 0, W, W));
    // room for the words in a rounded shape, centered
    const across = Math.min(W - 40, Math.max(W * 0.5, Math.ceil(wide) + 60));
    const left = r2((W - across) / 2);
    const round = Math.min(tail / 2, 36);
    switch (frame) {
      case 'band':
        return { back: code + (tail ? fill(fg, block(0, W, W, tail)) : '') };
      case 'top':
        return {
          back: code + (tail ? fill(fg, block(0, -tail, W, tail)) : ''),
          top: tail,
          bottom: 0,
          start: -tail,
        };
      case 'frame':
        return {
          back: fill(fg, box(-10, -10, W + 20, W + tail + 20, 24)) + fill(bg, box(0, 0, W, W, 14)),
          top: 10,
          bottom: tail + 10,
        };
      case 'label': {
        // the border runs behind the middle of the label
        const low = W + tail / 2;
        return {
          back:
            fill(fg, box(-10, -10, W + 20, low + 20, 34)) +
            fill(bg, box(0, 0, W, low, 24)) +
            (tail ? fill(fg, box(left, W, across, tail, round)) : ''),
          top: 10,
          bottom: tail ? Math.ceil(Math.max(tail, tail / 2 + 10) / 10) * 10 : 10,
        };
      }
      case 'bubble':
        return tail
          ? {
              back:
                fill(bg, block(0, 0, W, W + tail + 50)) +
                fill(
                  fg,
                  `${box(left, W + 30, across, tail, round)}M${W / 2 - 26} ${W + 31}L${W / 2} ${W}L${W / 2 + 26} ${W + 31}z`,
                ),
              bottom: tail + 50,
              start: W + 30,
            }
          : { back: code };
      case 'corners': {
        const long = r2(W * 0.18);
        const end = W + 5;
        const marks = [
          [-5, -5, 1, 1],
          [end, -5, -1, 1],
          [end, end, -1, -1],
          [-5, end, 1, -1],
        ].map(
          ([x, y, a, b]) =>
            `M${x} ${r2(y + b * long)}V${y + b * 20}Q${x} ${y} ${x + a * 20} ${y}H${r2(x + a * long)}`,
        );
        return {
          back:
            fill(bg, block(-20, -20, W + 40, W + 40 + tail)) +
            `<path fill="none" stroke="${fg}" stroke-width="10" stroke-linecap="round" d="${marks.join('')}"/>`,
          top: 20,
          bottom: tail + 20,
          start: W + 20,
        };
      }
      case 'ribbon': {
        if (!tail) return { back: code };
        const [soft, deep] = [mix(fg, bg, 0.28), mix(fg, '#000000', 0.45)];
        // each end is a strip behind the ribbon with a notch, and a dark fold that joins the two
        const ends = [
          [-50, 1],
          [W + 50, -1],
        ].map(
          ([x, a]) =>
            fill(soft, `M${x} ${W + 20}H${x + a * 60}V${W + tail + 20}H${x}l${a * 20} ${-tail / 2}z`) +
            fill(deep, `M${x + a * 30} ${W + tail}h${a * 30}v20z`),
        );
        return { back: code + ends.join('') + fill(fg, block(-20, W, W + 40, tail)), bottom: tail + 20 };
      }
      case 'phone': {
        const low = Math.max(tail, 50);
        return {
          back:
            fill(fg, box(-20, -50, W + 40, W + 50 + low, 46)) +
            fill(bg, box(0, 0, W, W, 10) + box(W * 0.38, -30, W * 0.24, 10, 5)) +
            (tail ? '' : fill(bg, box(W / 2 - 14, W + 11, 28, 28, 14))),
          top: 50,
          bottom: low,
        };
      }
      default:
        return { back: fill(bg, block(0, 0, W, W + tail)) };
    }
  }
  // → { svg, n, w, h, unit } where unit is squares across the whole picture, for sharp pixel sizes
  function draw(d, { code = read(d).code, faded = false, demo = false } = {}) {
    const { n } = code;
    const W = (n + QUIET * 2) * 10;
    const f = d.frame;
    const filled = f !== 'plain' && f !== 'corners'; // the words sit on the code color
    const max = W - ({ label: 100, bubble: 100, ribbon: 30 }[f] ?? 50);
    const words = [];
    let y = 0;
    const put = (lines, size, lead) => {
      for (const t of lines) {
        y += size * lead;
        words.push([t, size, y]);
      }
    };
    if (d.caption.trim()) {
      let size = W * 0.085;
      while (size > W * 0.055 && wrap(d.caption, size, max).length > 1) size -= W * 0.005;
      put(wrap(d.caption, size, max), size, 1.15);
    }
    if (d.spell) {
      const lines = spelled(d);
      let size = W * 0.055;
      const longest = Math.max(1, ...lines.map((l) => widthOf(l, size)));
      size = Math.max(W * 0.038, Math.min(size, (size * max) / longest));
      if (words.length) y += size * 0.35;
      put(
        lines.flatMap((l) => wrap(l, size, max)),
        size,
        1.2,
      );
    }
    const above = filled ? W * 0.032 : 0; // a band needs space over its words
    const tail = words.length ? Math.ceil((above + y + W * (filled ? 0.05 : 0.06)) / 10) * 10 : 0;
    const ink = filled ? d.bg : d.fg;
    const [outer, hole, dot] = RADII[d.eyes];
    const eyes = [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ]
      .map(([c, r]) => [(c + QUIET) * 10, (r + QUIET) * 10])
      .map(([x, t]) => ring(x, t, 70, outer) + ring(x + 10, t + 10, 50, hole) + ring(x + 20, t + 20, 30, dot))
      .join('');
    const wide = Math.max(0, ...words.map(([t, size]) => widthOf(t, size)));
    const { back, top = 0, bottom = tail, start = W } = surround(d, W, tail, wide);
    const side = f === 'ribbon' && !tail ? 0 : (SIDES[f] ?? 0);
    const [w, h] = [W + side * 2, W + top + bottom];
    const body = `${back}<g${faded ? ' opacity=".22"' : ''}><path fill="${d.fg}" d="${squares(d, code)}"/><path fill="${d.eye}" fill-rule="evenodd" d="${eyes}"/>${picture(d, n)}</g>${words.map(([t, size, at]) => line(t, size, W / 2, start + above + at, ink)).join('')}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"${d.logo && !d.icon ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : ''} viewBox="${-side} ${-top} ${w} ${h}" width="${w}" height="${h}" role="img"><title>${esc(demo ? 'Example QR code that opens this site' : faded ? 'Example QR code' : alt(d))}</title>${body}</svg>`;
    return { svg, n, w, h, unit: w / 10 };
  }
  const box = (x, y, w, h, r) =>
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

  /* ---------- advice ---------- */
  const light = (c) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  // Page colors that go with a design: a wall, a second tone for shapes on it, a pale mat around the code, and an
  // accent for buttons and links.
  // White words can be read on the first two, whatever colors someone picks.
  function tones({ eye }) {
    let wall = eye;
    while (contrast(wall, '#ffffff') < 6) wall = mix(wall, '#000000', 0.06);
    const deep = light(wall) < 0.015 ? mix(wall, '#ffffff', 0.14) : mix(wall, '#000000', 0.26);
    let pale = wall; // the accent in dark mode
    while (contrast(pale, '#142722') < 7) pale = mix(pale, '#ffffff', 0.08);
    return {
      wall,
      deep,
      mat: mix(wall, '#ffffff', 0.86),
      acc: `light-dark(${wall},${pale})`,
      soft: `light-dark(${mix(wall, '#ffffff', 0.93)},#142722)`,
    };
  }
  const darken = (color, least) => {
    while (contrast(color, '#ffffff') < least) color = mix(color, '#000000', 0.06);
    return color;
  };
  const hsl = (h, s, l) =>
    '#' +
    [0, 8, 4]
      .map((n) => {
        const k = (n + h / 30) % 12;
        const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        return Math.round(v * 255)
          .toString(16)
          .padStart(2, '0');
      })
      .join('');
  // Code and corner colors from the pixels of a logo: its strongest color, and a second one when there is one.
  function fromPixels(data) {
    const bins = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, a] = data.slice(i, i + 4);
      if (a < 200) continue;
      const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const bin = bins.get(key) ?? [0, 0, 0, 0];
      [r, g, b, 1].forEach((v, n) => (bin[n] += v));
      bins.set(key, bin);
    }
    const total = [...bins.values()].reduce((n, b) => n + b[3], 0);
    const found = [...bins.values()]
      .filter((b) => b[3] > total * 0.01)
      .map(([r, g, b, n]) => {
        const rgb = [r, g, b].map((v) => v / n);
        const spread = Math.max(...rgb) - Math.min(...rgb);
        return { rgb, spread, weight: n * (spread < 28 ? 0.02 : 0.3 + spread / 255) };
      })
      .sort((a, b) => b.weight - a.weight);
    // white and near-white say nothing about a brand
    const useful = found.filter((c) => c.spread >= 28 || Math.max(...c.rgb) < 200);
    if (!useful.length) return { fg: '#1c1c1c', eye: '#1c1c1c', bg: '#ffffff' };
    const text = ({ rgb }) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    // colors point in different directions when their hues differ
    const apart = (a, b) => {
      const [x, y] = [a, b].map(({ rgb }) => rgb.map((v) => v - (rgb[0] + rgb[1] + rgb[2]) / 3));
      const dot = x.reduce((n, v, i) => n + v * y[i], 0);
      return dot / (Math.hypot(...x) * Math.hypot(...y) || 1) < 0.8;
    };
    const [main] = useful;
    const other = useful.find((c) => c.spread >= 28 && c.weight > main.weight * 0.08 && apart(c, main));
    return { fg: darken(text(main), 8), eye: darken(text(other ?? main), 4.6), bg: '#ffffff' };
  }
  // A look nobody chose. Every color pair can be read and scanned.
  function surprise(random = Math.random) {
    const pick = (list) => list[Math.floor(random() * list.length)];
    const hue = random() * 360;
    const second = (hue + pick([0, 0, 28, 180, 210])) % 360;
    return {
      fg: darken(hsl(hue, 0.55 + random() * 0.35, 0.26), 8),
      eye: darken(hsl(second, 0.7 + random() * 0.25, 0.46), 5.6),
      bg: pick(['#ffffff', '#ffffff', hsl(hue, 0.9, 0.97)]),
      dots: pick(Object.keys(DOTS)),
      eyes: pick(Object.keys(EYES)),
      frame: pick(Object.keys(FRAMES)),
    };
  }
  // Things to fix, worst first: [how bad, what to do]. 2 may stop a scan; 1 is advice.
  function advice(d) {
    const out = [];
    const { text, code, error } = read(d);
    if (error) return [[2, error]];
    const main = contrast(d.fg, d.bg),
      corner = contrast(d.eye, d.bg);
    if (light(d.fg) > light(d.bg) || light(d.eye) > light(d.bg))
      out.push([2, 'Use a dark code on a light background. Many phones cannot read it the other way round.']);
    else if (Math.min(main, corner) < 3)
      out.push([
        2,
        `The ${main < 3 ? 'code' : 'corner'} color is too close to the background. Choose a darker one.`,
      ]);
    else if (Math.min(main, corner) < 4.5)
      out.push([1, 'A darker code color would be easier to read and to scan in poor light.']);
    const typed = [...TYPES[d.type].fields.map(([id]) => d.v[id]), d.caption].join('\n');
    if (/\bexample\.(org|com|net)\b|\[[^\]]+\]|555.?01\d\d/i.test(typed))
      out.push([2, 'This still has example details. Replace them with your own.']);
    if (d.type === 'link' && /^http:/i.test(text))
      out.push([1, 'This address starts with http://. Use https:// if the site supports it.']);
    if (code.n >= 57)
      out.push([1, 'This code has many small squares. Shorten the content so it scans from farther away.']);
    if (!d.caption.trim()) out.push([1, 'Add a caption that says what happens when someone scans it.']);
    if (!d.spell && spelled(d).length)
      out.push([1, `Print the ${SPELL[d.type].toLowerCase()} too, for people who cannot scan.`]);
    return out.sort((a, b) => b[0] - a[0]);
  }
  const SPELL = {
    link: 'Web address',
    phone: 'Phone number',
    sms: 'Phone number',
    email: 'Email address',
    wifi: 'Network and password',
  };
  // How wide to print the whole picture, in centimeters: a tenth of the distance, never under 2 cm for the
  // code itself, and never with squares smaller than half a millimeter.
  function printWidth(d, feet) {
    const { code } = read(d);
    const wide = Math.max((feet * 30.48) / 10, 2, code.n * 0.05);
    return (wide * (code.n + QUIET * 2 + (SIDES[d.frame] ?? 0) / 5)) / code.n;
  }

  return {
    TYPES,
    DOTS,
    EYES,
    FRAMES,
    phrases,
    ICONS,
    LOOK,
    PRESETS,
    SIZE,
    SPELL,
    esc,
    hex,
    normalize,
    normalizeLook,
    fieldOf,
    read,
    encode,
    draw,
    alt,
    title,
    spelled,
    purpose,
    advice,
    contrast,
    printWidth,
    tones,
    mix,
    fromPixels,
    surprise,
    line,
  };
})();
