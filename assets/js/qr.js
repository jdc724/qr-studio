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
  const FRAMES = { plain: 'Words only', band: 'Color band', frame: 'Frame' };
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
  // → { svg, n, w, h, unit } where unit is squares across the whole picture, for sharp pixel sizes
  function draw(d, { code = read(d).code, faded = false } = {}) {
    const { n } = code;
    const W = (n + QUIET * 2) * 10;
    const framed = d.frame === 'frame';
    const filled = d.frame !== 'plain';
    const pad = framed ? 10 : 0;
    const max = W - 50;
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
    const H = W + tail;
    const [w, h] = [W + pad * 2, H + pad * 2];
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
    const radius = framed ? 24 : 0;
    const back = framed
      ? `<path fill="${d.fg}" d="${box(-pad, -pad, w, h, radius)}"/><path fill="${d.bg}" d="${box(0, 0, W, W, radius - pad)}"/>`
      : `<path fill="${d.bg}" d="M0 0h${W}v${filled ? W : H}H0z"/>${filled && tail ? `<path fill="${d.fg}" d="M0 ${W}h${W}v${tail}H0z"/>` : ''}`;
    const body = `${back}<g${faded ? ' opacity=".22"' : ''}><path fill="${d.fg}" d="${squares(d, code)}"/><path fill="${d.eye}" fill-rule="evenodd" d="${eyes}"/>${picture(d, n)}</g>${words.map(([t, size, at]) => line(t, size, W / 2, W + above + at, ink)).join('')}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"${d.logo && !d.icon ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : ''} viewBox="${-pad} ${-pad} ${w} ${h}" width="${w}" height="${h}" role="img"><title>${esc(faded ? 'Example QR code' : alt(d))}</title>${body}</svg>`;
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
    return (wide * (code.n + QUIET * 2 + (d.frame === 'frame' ? 2 : 0))) / code.n;
  }

  return {
    TYPES,
    DOTS,
    EYES,
    FRAMES,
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
  };
})();
