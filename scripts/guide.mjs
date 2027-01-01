// The guide. Each section is [id, heading, HTML].
import { LINKS } from './content.mjs';

const link = (id) => `<a href="${LINKS[id][1]}">${LINKS[id][0]}</a>`;

export const GUIDE = [
  [
    'content',
    'Keep the content short',
    `<p>Every extra letter adds squares, and small squares are harder to scan. Link to a short address on your own website. If the page might move, ask your web team for a short address that they can point somewhere else later, because a printed code cannot be changed.</p>
<p>Contact cards and events hold the most text. Fill in only what people need.</p>`,
  ],
  [
    'size',
    'Print it large enough',
    `<p>Make the code about one tenth as wide as the distance people scan from. Never print it smaller than 2 cm, or about 0.8 inches. The Download tab works this out for your code.</p>
<table><caption class="vh">How wide to print a code</caption><thead><tr><th scope="col">Where people stand</th><th scope="col">Width of the code</th></tr></thead><tbody>
<tr><th scope="row">Holding a flyer, 1 foot</th><td>1.25 inches</td></tr>
<tr><th scope="row">Across a counter, 3 feet</th><td>4 inches</td></tr>
<tr><th scope="row">In front of a poster, 6 feet</th><td>7.5 inches</td></tr>
<tr><th scope="row">Across a room, 12 feet</th><td>14.5 inches</td></tr>
</tbody></table>
<p>Leave the blank border around the code. Phones use it to find the edges. QR Studio always adds the four squares of space that the standard asks for.</p>`,
  ],
  [
    'color',
    'Use a dark code on a light background',
    `<p>Phones look for dark squares on a light background, and many cannot read the reverse. Choose your darkest brand color for the code. Use a brighter one for the corners if it still stands out clearly.</p>`,
  ],
  [
    'logo',
    'Keep the logo and shapes simple',
    `<p>A QR code carries spare information, so it can lose a few squares and still work. That is what makes room for a logo. The same spare information also covers for dirt, glare and creases, so a smaller logo leaves more protection. Use a simple mark, without small words.</p>
<p>Shapes matter too. In our tests, every style worked with two of the three reader programs we tried. The third, a weaker one, could read only square corners. Choose squares and square corners when a code must work with older or built-in scanners.</p>`,
  ],
  [
    'caption',
    'Say what happens next',
    `<p>People are right to be careful with a code they cannot read. Tell them what they get: “Scan to book a vaccine” works better than “Scan me”.</p>`,
  ],
  [
    'access',
    'Give people another way',
    `<p>Some people cannot hold a phone steady, see the code or use a smartphone. For everyone to get the same information:</p>
<ul class="ticks">
<li>Print the web address or phone number beside the code. It is a checkbox in the Content tab.</li>
<li>Put the code where someone sitting in a wheelchair can reach and scan it.</li>
<li>In a document, email or web page, add alt text and a normal link. Nobody should need a second device to open a link they are already looking at.</li>
<li>Make sure the page it opens is accessible and works on a phone.</li>
</ul>`,
  ],
  [
    'safety',
    'Protect people from fake codes',
    `<p>Scammers have put their own codes over real ones. Print codes as part of the sign instead of adding stickers, and check posted signs from time to time. Using your own website address, in words, helps people spot a fake.</p>
<p>Anyone who scans a code can read what is in it. Never put client information or a private password in one.</p>`,
  ],
  [
    'count',
    'Count visits without tracking people',
    `<p>Codes made here go straight to your address. No company sits in between, so the codes do not expire and nobody else sees who scans them. To learn which poster works, open “Count visits in your web analytics” in the Content tab and name each place. Your own website statistics will show the difference.</p>`,
  ],
  [
    'test',
    'Test the printed copy',
    `<p>QR Studio draws each code and reads it back, which catches most design problems. It cannot see your printer, paper or lighting. Before you print hundreds, print one at full size. Scan it with an iPhone and an Android phone, from where people will stand, and check that the right page opens.</p>`,
  ],
  [
    'more',
    'Learn more',
    `<ul class="ticks">
${['access', 'size', 'distance', 'ftc'].map((id) => `<li>${link(id)}</li>`).join('\n')}
</ul>`,
  ],
];
