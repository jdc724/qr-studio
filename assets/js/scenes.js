'use strict';
// Shows a finished code where people will meet it. Each scene is one drawing, 1,000 units square, in the colors of
// the design, so it can be saved as a picture too.
const Scenes = (() => {
  const NAMES = { poster: 'Poster', table: 'Table sign', card: 'Card', tote: 'Tote bag' };
  const WHERE = { poster: 'on a poster', table: 'on a table sign', card: 'on a card', tote: 'on a tote bag' };
  const rect = (x, y, w, h, fill, r = 0, more = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${more}/>`;
  const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;
  const soft = (d, by = 18, strength = 0.35) =>
    `<path d="${d}" fill="#000" opacity="${strength}" filter="url(#blur${by})"/>`;

  function draw(d, art, kind) {
    const { wall, deep, mat } = Qr.tones(d);
    const [outer, hole, dot] = { square: [0, 0, 0], round: [20, 11, 9], circle: [35, 25, 15] }[d.eyes];
    // the corner of a QR code, as on the page behind
    const corner = (x, y, k) =>
      `<g transform="translate(${x} ${y}) scale(${k})">${rect(0, 0, 70, 70, deep, outer)}${rect(10, 10, 50, 50, wall, hole)}${rect(20, 20, 30, 30, deep, dot)}</g>`;
    // the code, as large as fits in a box
    const code = (x, y, w, h) => {
      const k = Math.min(w / art.w, h / art.h);
      const [cw, ch] = [art.w * k, art.h * k];
      return art.svg
        .replace(/<title>.*?<\/title>/, '')
        .replace(
          /width="[\d.]+" height="[\d.]+" role="img"/,
          `x="${x + (w - cw) / 2}" y="${y + (h - ch) / 2}" width="${cw}" height="${ch}"`,
        );
    };
    const shade = Qr.mix(mat, wall, 0.16);
    const room = rect(0, 0, 1000, 1000, mat);
    const light = `<g fill="#fff" opacity=".38">${path('M90 0H330L60 560V190z', '#fff')}${path('M390 0H620L200 870H60V690z', '#fff')}</g>`;
    const scenes = {
      poster() {
        const leaf = (turn, size, fill) =>
          path(
            `M0 0C${-size * 0.34} ${-size * 0.4} ${-size * 0.22} ${-size * 0.85} 0 ${-size}C${size * 0.22} ${-size * 0.85} ${size * 0.34} ${-size * 0.4} 0 0z`,
            fill,
            ` transform="translate(850 790) rotate(${turn})"`,
          );
        return `${room}${light}${rect(0, 880, 1000, 120, shade)}${rect(0, 872, 1000, 12, '#fff', 0, ' opacity=".6"')}
${soft('M196 92H756V852H196z')}
${rect(170, 60, 570, 780, '#1c1c1c', 4)}${rect(184, 74, 542, 752, wall)}
<g clip-path="url(#paper)">${corner(330, 300, 9)}</g>
${code(235, 130, 440, 640)}
${soft('M760 930H950V950H760z', 10)}
${[
  [-62, 200, deep],
  [58, 210, deep],
  [-34, 270, wall],
  [30, 280, wall],
  [0, 330, deep],
]
  .map((l) => leaf(...l))
  .join('')}
${path('M780 780H920L900 940H800z', '#fff')}${path('M780 780H920L917 806H783z', shade)}`;
      },
      table() {
        // the front of a folded card, leaning back a little and turned to one side
        const face = 'matrix(.93 .13 -.07 .97 262 190)';
        return `${room}${light}${path('M0 690L1000 640V1000H0z', shade)}${path('M0 690L1000 640V652L0 702z', '#fff', ' opacity=".6"')}
${soft('M215 800L690 880L900 800L760 730z', 18, 0.4)}
${path('M736 259L690 860L872 770z', Qr.mix(deep, '#000000', 0.25))}
<g transform="${face}">${rect(0, 0, 510, 620, wall, 6)}<g clip-path="url(#tent)">${corner(150, 190, 8)}</g>${code(45, 45, 420, 530)}${path('M0 0H510V5H0z', '#fff', ' opacity=".35"')}</g>`;
      },
      card() {
        const line = (y, w, fill = shade) => rect(60, y, w, 18, fill, 9);
        return `${rect(0, 0, 1000, 1000, shade)}${light}
<g transform="rotate(13 500 420)">${soft('M190 190H850V600H190z')}${rect(180, 160, 660, 400, wall, 22)}<g clip-path="url(#back)">${corner(480, 190, 8)}</g></g>
<g transform="rotate(-7 480 600) translate(130 400)">${soft('M14 34H734V464H14z')}${rect(0, 0, 720, 430, '#ffffff', 22)}
<g transform="translate(60 62) scale(1.1)">${rect(0, 0, 70, 70, d.eye, outer)}${rect(10, 10, 50, 50, '#ffffff', hole)}${rect(20, 20, 30, 30, d.eye, dot)}</g>
${line(210, 230, d.fg)}${line(246, 170)}${line(312, 200)}${line(344, 220)}
${code(350, 28, 342, 374)}</g>`;
      },
      tote() {
        const handle = (y) => `M350 ${y}C350 40 650 40 650 ${y}`;
        const strap = (y, color) =>
          `<path d="${handle(y)}" fill="none" stroke="${color}" stroke-width="30"/>`;
        return `${room}${light}${rect(0, 905, 1000, 95, shade)}
${strap(330, Qr.mix(deep, '#000000', 0.2))}
${soft('M205 330H835L870 925H180z')}
${path('M200 300H800L838 912Q500 944 162 912z', wall)}
<g clip-path="url(#bag)">${corner(470, 430, 8)}${path('M200 300H800V322H200z', deep)}
${path('M176 690Q300 760 250 940L150 930z', '#000', ' opacity=".1"')}${path('M826 720Q730 790 770 940L850 930z', '#000', ' opacity=".12"')}</g>
${rect(330, 285, 40, 74, deep, 4)}${rect(630, 285, 40, 74, deep, 4)}
<path d="M350 300C350 110 650 110 650 300" fill="none" stroke="${deep}" stroke-width="30"/>
${code(300, 375, 400, 490)}`;
      },
    };
    const clip = (id, d2) => `<clipPath id="${id}"><path d="${d2}"/></clipPath>`;
    const defs = `<defs>${[10, 18].map((n) => `<filter id="blur${n}" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="${n}"/></filter>`).join('')}${clip('paper', 'M184 74H726V826H184z')}${clip('tent', 'M0 0H510V620H0z')}${clip('back', 'M202 160H818Q840 160 840 182V538Q840 560 818 560H202Q180 560 180 538V182Q180 160 202 160z')}${clip('bag', 'M200 300H800L838 912Q500 944 162 912z')}</defs>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1000 1000" width="1000" height="1000" role="img"><title>${Qr.esc(`Your code ${WHERE[kind]}`)}</title>${defs}${scenes[kind]()}</svg>`;
  }
  return { NAMES, draw };
})();
