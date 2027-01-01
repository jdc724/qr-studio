// Loads the plain browser scripts in assets/js so Node scripts can use the same content and logic.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (name) => readFileSync(new URL(`../assets/${name}`, import.meta.url), 'utf8');
export const { Qr, Scenes, TEMPLATES, LINKS, GROUPS } = vm.runInNewContext(
  `${['vendor/qrcode.js', 'js/glyphs.js', 'js/qr.js', 'js/scenes.js', 'js/data.js'].map(read).join('\n')}\n;({ Qr, Scenes, TEMPLATES, LINKS, GROUPS })`,
  { URL },
);
// The reader that the app uses to test each code
const box = { self: {} };
vm.runInNewContext(read('vendor/jsQR.js'), box);
export const jsQR = box.jsQR ?? box.self.jsQR;
