# QR Studio

[![Checks](https://github.com/jdc724/qr-studio/actions/workflows/checks.yml/badge.svg)](https://github.com/jdc724/qr-studio/actions/workflows/checks.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-0b5c4e)](LICENSE)
[![Templates: CC BY 4.0](https://img.shields.io/badge/templates-CC%20BY%204.0-0b5c4e)](LICENSE-CONTENT)

Generate branded QR codes with SVG and PNG exports.

**[Open QR Studio](https://jdc724.github.io/qr-studio/)** · [Browse templates](https://jdc724.github.io/qr-studio/templates/) · [Guide](https://jdc724.github.io/qr-studio/guide/)

![The studio. A green QR code with a shield symbol on a matching green page and the caption “Scan to book a flu shot”, beside a form for the web address and caption.](assets/img/screenshot-studio.png)

## What it does

- **Matches your brand.** Choose colors, shapes, a caption and a logo or symbol, and the whole page takes them on. Save them as a brand for next time.
- **Gets noticed.** Nine frames, from a simple border to a speech bubble, ribbon or phone, with quick captions such as “Scan me!”.
- **Starts from your logo.** “Match my logo” picks up its colors. “Surprise me” makes a new look.
- **Shows it in place.** See the code on a poster, table sign, card or tote bag, and save the picture for a proposal.
- **Checks that it scans.** Every design is read back as you make it, with advice on color, content and print size.
- **Exports for print and screen.** SVG stays sharp at any size. PNG comes in three sizes. Captions are drawn as shapes, so they need no font.
- **Covers more than links.** Web pages, Wi-Fi, contact cards, calls, texts, email, events and plain text.
- **Includes people who can't scan.** It can print the address or number under the code, and it writes the alt text.
- **Keeps your work private.** There are no accounts or analytics. Codes go straight to your address and never expire.

![Templates shown on a poster, a table sign and a tote bag, each on a block of its own color](assets/img/screenshot-templates.png)

| Design | Download |
| --- | --- |
| ![The design panel with nine frames and quick captions beside a purple page and code with a speech bubble](assets/img/screenshot-design.png) | ![A code shown on a table sign beside the download panel, with scan results, SVG and PNG buttons and a recommended print size](assets/img/screenshot-download.png) |

## Templates

| Web pages | Calls, contacts, Wi-Fi and events |
| --- | --- |
| [Vaccine clinic sign-up](https://jdc724.github.io/qr-studio/templates/vaccine-clinic-sign-up.html) | [Tobacco quitline](https://jdc724.github.io/qr-studio/templates/tobacco-quitline.html) |
| [Food inspection results](https://jdc724.github.io/qr-studio/templates/food-inspection-results.html) | [Clinic text line](https://jdc724.github.io/qr-studio/templates/clinic-text-line.html) |
| [Report a foodborne illness](https://jdc724.github.io/qr-studio/templates/report-foodborne-illness.html) | [Staff contact card](https://jdc724.github.io/qr-studio/templates/staff-contact-card.html) |
| [Client feedback survey](https://jdc724.github.io/qr-studio/templates/client-feedback-survey.html) | [Guest Wi-Fi](https://jdc724.github.io/qr-studio/templates/guest-wifi.html) |
| [Emergency alert sign-up](https://jdc724.github.io/qr-studio/templates/alert-sign-up.html) | [Community health fair](https://jdc724.github.io/qr-studio/templates/community-health-fair.html) |

Most templates hold example details. The app warns you until you replace them.

## Use it in your organization

**As it is:** share the [live site](https://jdc724.github.io/qr-studio/). There is nothing to install.

**With your own content:** fork this repository, then

1. edit the templates in [`assets/js/data.js`](assets/js/data.js) and the ready-made brands in [`assets/js/qr.js`](assets/js/qr.js);
2. put your site address in [`site.json`](site.json), and replace or remove the `connect` message there;
3. run `npm install` and `npm run build`, then commit;
4. turn on GitHub Pages for the `main` branch, or copy the files to any web server.

## Development

The site is plain HTML, CSS and JavaScript with no framework. A small Node script generates the template and guide pages.

```sh
npm install
npm start          # http://127.0.0.1:8080/
npm run build      # refresh generated pages after editing content
npm run validate   # code contents, templates and internal links
npm test           # features, scanning, downloads and accessibility, in a real browser
npm run links      # reference links
```

```text
index.html            The app
assets/js/qr.js       Code contents, drawing, alt text and advice
assets/js/scenes.js   Posters, signs and other places to preview a code
assets/js/data.js     Templates
assets/js/app.js      Pages, editing, test reading and downloads
assets/js/glyphs.js   Letter outlines for captions
assets/vendor/        QR code maker and reader
scripts/guide.mjs     Guide
scripts/pictures.mjs  Pictures for the guide and templates
templates/, guide/    Generated pages
scripts/              Build, checks and tests
site.json             Site address and last-updated date
```

`npm run validate` makes 300 codes and reads each one back with a separate program. `npm test` scans 225 finished designs, covering every mix of shapes with and without logos, and every frame. Neither replaces scanning a printed copy with a phone.

## Accessibility

The target is WCAG 2.1 AA. Every change is tested with [axe-core](https://github.com/dequelabs/axe-core) at desktop and phone widths, in light and dark themes. Automated tests can't find every barrier, so please [report any you meet](https://github.com/jdc724/qr-studio/issues/new/choose).

Downloaded SVG files carry a text description. PNG files can't, so paste in the alt text from the Download tab wherever you use one.

## Privacy

Codes, logos and brands are saved in the browser's local storage. They aren't sent anywhere, don't follow you to another device, and are lost if browser data is cleared, so download a backup. Wi-Fi passwords are saved the same way. Anyone who scans a code can read what is in it, so leave out client information.

## Contributing

Corrections and suggestions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License and credits

Code is under the [MIT License](LICENSE). Template and guide content, meaning `assets/js/data.js`, `scripts/guide.mjs` and the pages generated from them, is under [CC BY 4.0](LICENSE-CONTENT). To credit it: "QR Studio by jdc724, CC BY 4.0", with a link to this repository. Codes you make are yours.

Codes are made with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) and read back with [jsQR](https://github.com/cozmo/jsQR) (Apache 2.0). The typeface is [Public Sans](https://public-sans.digital.gov/) (SIL Open Font License). The photo of John Corbin isn't covered by either license. This is an independent project, not affiliated with or endorsed by any of them.
