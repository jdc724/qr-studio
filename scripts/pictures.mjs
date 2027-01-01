// Pictures for the guide, drawn from real codes. Each one is [alt text, colors, drawing] on a 900 by 760 canvas.
import { Qr, Scenes, TEMPLATES } from './content.mjs';

const look = (name) => Qr.PRESETS.find((p) => p.name === name).look;
const link = (url, more) => Qr.normalize({ type: 'link', v: { url }, ...more });
const nested = (svg, x, y, w, h) =>
  svg
    .replace(/<title>.*?<\/title>/, '')
    .replace(/width="[\d.]+" height="[\d.]+" role="img"/, `x="${x}" y="${y}" width="${w}" height="${h}"`);
// a printed code with a soft shadow, `size` wide
function code(d, x, y, size, turn = 0) {
  const art = Qr.draw(d);
  const h = (size * art.h) / art.w;
  return `<g transform="rotate(${turn} ${x + size / 2} ${y + h / 2})"><rect x="${x + 8}" y="${y + 14}" width="${size}" height="${h}" rx="6" opacity=".4" filter="url(#soft)"/>${nested(art.svg, x, y, size, h)}</g>`;
}
const words = (text, x, y, size = 30, color = '#fff') => Qr.line(text, size, x, y, color);
const sign = (good, x, y) =>
  `<g transform="translate(${x - 34} ${y - 34})"><circle cx="34" cy="34" r="34" fill="${good ? '#a9ecd6' : '#ffb8a0'}"/><path d="${good ? 'M19 35l10 10 20-22' : 'M22 22l24 24M46 22L22 46'}" fill="none" stroke="#10231f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const scene = (d, kind, x, y, size) =>
  `<clipPath id="round"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14"/></clipPath><rect x="${x + 8}" y="${y + 20}" width="${size}" height="${size}" rx="14" opacity=".45" filter="url(#soft)"/><g clip-path="url(#round)">${nested(Scenes.draw(d, Qr.draw(d), kind), x, y, size, size)}</g>`;
const plain = { frame: 'plain' };
const template = (slug) => Qr.normalize(TEMPLATES.find((t) => t.slug === slug).design);

const DRAWN = {
  content: [
    'A code for a short address has a few large squares. A code for a long address has many tiny ones.',
    'Cobalt',
    (l) =>
      code(link('example.org/flu', { ...l, ...plain, dots: 'square' }), 40, 170, 390) +
      code(
        link(
          'https://www.example.org/programs/immunizations/seasonal/clinics/schedule?site=north&lang=en&ref=poster-2027-winter',
          {
            ...l,
            ...plain,
            dots: 'square',
          },
        ),
        470,
        170,
        390,
      ) +
      words('Short address', 235, 625) +
      words('Long address', 665, 625) +
      sign(true, 235, 120) +
      sign(false, 665, 120),
  ],
  size: [
    'Four codes drawn to scale: 1.25 inches wide for 1 foot away, 4 inches for 3 feet, 7.5 inches for 6 feet and 14.5 inches for 12 feet.',
    'Poppy',
    (l) => {
      let x = 32;
      return [
        ['1 ft', 1.25, '1.25 in'],
        ['3 ft', 4, '4 in'],
        ['6 ft', 7.5, '7.5 in'],
        ['12 ft', 14.5, '14.5 in'],
      ]
        .map(([far, inches, label], i) => {
          const size = Math.round(inches * 26.5);
          const at = x + (i ? 0 : 18);
          x = at + size + (i ? 26 : 44);
          return (
            code(link('example.org', { ...l, ...plain }), at, 560 - size, size) +
            words(far, at + size / 2, 620, 34) +
            words(label, at + size / 2, 656, 22)
          );
        })
        .join('');
    },
  ],
  color: [
    'A dark green code on white works. A pale green code on white and a white code on dark green do not.',
    'Evergreen',
    (l) =>
      code(link('example.org/flu', { ...l, ...plain }), 250, 60, 400) +
      sign(true, 650, 70) +
      code(link('example.org/flu', { ...l, ...plain, fg: '#bfe0d6', eye: '#a9d6c8' }), 130, 500, 210, -4) +
      sign(false, 340, 510) +
      code(
        link('example.org/flu', { ...l, ...plain, fg: '#ffffff', eye: '#ffffff', bg: '#08302a' }),
        550,
        500,
        210,
        4,
      ) +
      sign(false, 762, 510),
  ],
  logo: [
    'A code with a small heart in the middle keeps most of its squares. A large one hides many more.',
    'Plum',
    (l) =>
      code(link('example.org/flu', { ...l, ...plain, icon: 'heart', size: 18 }), 40, 170, 390) +
      code(link('example.org/flu', { ...l, ...plain, icon: 'heart', size: 28 }), 470, 170, 390) +
      words('More room for dirt and glare', 235, 625, 25) +
      words('Less room', 665, 625, 25),
  ],
  caption: [
    'A code with a speech bubble that says “Scan to book a vaccine”.',
    'Sunrise',
    (l) =>
      code(
        link('example.org/vaccines', {
          ...l,
          dots: 'round',
          frame: 'bubble',
          caption: 'Scan to book a vaccine',
          spell: true,
        }),
        220,
        50,
        460,
        -3,
      ),
  ],
  access: [
    'A code on a table sign with its web address printed underneath.',
    'Harbor',
    (l) =>
      scene(
        link('example.org/clinics', { ...l, frame: 'frame', caption: 'Find a clinic', spell: true }),
        'table',
        120,
        50,
        660,
      ),
  ],
  safety: [
    'A poster where someone has stuck a different code, at an angle, over the real one.',
    'Brick',
    (l) => {
      const d = link('example.org/report', { ...l, caption: 'Report a problem', spell: true });
      return (
        scene(d, 'poster', 120, 50, 660) +
        code(
          link('example.com/prize', { fg: '#111111', eye: '#111111', dots: 'square', eyes: 'square' }),
          300,
          215,
          205,
          11,
        ) +
        sign(false, 520, 215)
      );
    },
  ],
  count: [
    'Three codes for the same page, named lobby poster, mailer and bus sign.',
    'Cobalt',
    () =>
      [
        ['lobby-poster', 'Cobalt', 30, 130, -5],
        ['mailer', 'Poppy', 320, 220, 3],
        ['bus-sign', 'Evergreen', 610, 130, -2],
      ]
        .map(([source, name, x, y, turn]) =>
          code(
            link('example.org/flu', {
              ...look(name),
              frame: 'band',
              caption: source,
              v: { url: 'example.org/flu', source },
            }),
            x,
            y,
            260,
            turn,
          ),
        )
        .join(''),
  ],
  test: [
    'A phone with a code on its screen, inside the corner brackets of a camera, with a check mark.',
    'Evergreen',
    (l) =>
      `<path d="M190 130V50H270M710 130V50H630M190 630V710H270M710 630V710H630" fill="none" stroke="#fff" stroke-width="12"/>` +
      code(
        link('example.org/flu', { ...l, ...look('Poppy'), frame: 'phone', caption: 'It works!' }),
        255,
        90,
        390,
      ) +
      sign(true, 650, 110),
  ],
};

export const PICTURES = Object.fromEntries(
  Object.entries(DRAWN).map(([id, [alt, name, draw]]) => [
    id,
    {
      alt,
      look: look(name),
      svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 900 760" width="900" height="760"><defs><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter></defs>${draw(look(name))}</svg>`,
    },
  ]),
);

// Where each template is shown
const PLACES = {
  'vaccine-clinic-sign-up': 'poster',
  'food-inspection-results': 'table',
  'report-foodborne-illness': 'poster',
  'client-feedback-survey': 'table',
  'alert-sign-up': 'tote',
  'tobacco-quitline': 'poster',
  'clinic-text-line': 'card',
  'staff-contact-card': 'card',
  'guest-wifi': 'table',
  'community-health-fair': 'tote',
};
export const placed = (slug) => {
  const d = template(slug);
  const kind = PLACES[slug] ?? 'poster';
  return { svg: Scenes.draw(d, Qr.draw(d), kind), where: Scenes.NAMES[kind].toLowerCase() };
};
