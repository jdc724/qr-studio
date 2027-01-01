# Contributing

Corrections and ideas are welcome. You don't need to write code: [open an issue](https://github.com/jdc724/qr-studio/issues/new/choose) and describe the change.

Never include client information, passwords or anything confidential.

## Edit a template

All templates are in [`assets/js/data.js`](assets/js/data.js). Each one has an address, a name, a summary, reference links, tips and a design:

```js
[
  'guest-wifi',
  'Guest Wi-Fi',
  'Connects clients in the waiting room without typing a password.',
  ['size'],
  ['Use the guest network only. The password can be read from the code.', '…'],
  { ...look('Brick'), type: 'wifi', v: { ssid: '[Guest network]' }, icon: 'wifi', caption: 'Free guest Wi-Fi' },
],
```

- Put anything a department must fill in inside [square brackets], and use `example.org` for addresses. The app warns people who forget to replace them.
- Give a source for every fact. Prefer public agencies.
- Keep the address (the first line) the same. Links depend on it.

Colors and shapes for the ready-made brands are in `PRESETS` in [`assets/js/qr.js`](assets/js/qr.js).

## Build and test

You need [Node.js](https://nodejs.org/) 20 or later.

```sh
npm install
npx playwright install chromium   # once, for the browser tests
npm run build                     # refresh generated pages
npm run validate
npm test
npm start                         # http://127.0.0.1:8080/
```

Don't edit files in `templates/` or `guide/`, `sitemap.xml`, `404.html`, or the marked blocks in `index.html`. The build overwrites them. Run it after changing any script or style too, because pages link to each file by version. Update the date in `site.json` when content changes.

If you change how codes are drawn, scan a few files from `test-output/` with an iPhone and an Android phone.

## Accessibility

Changes must meet WCAG 2.1 AA. Please also try interface changes with only a keyboard, at 200% zoom, and with a screen reader if you can.

## Licensing

By contributing, you agree that code is shared under the [MIT License](LICENSE) and templates under [CC BY 4.0](LICENSE-CONTENT).
