'use strict';
// Templates. Each one is [slug, name, summary, reference links, tips, design].
// Put anything a department must fill in inside [square brackets], and use example.org for addresses.
const LINKS = {
  access: [
    'QR code accessibility (Section508.gov)',
    'https://www.section508.gov/blog/accessibility-bytes/qr-codes/',
  ],
  ftc: [
    'Scammers hide harmful links in QR codes (Federal Trade Commission)',
    'https://consumer.ftc.gov/consumer-alerts/2023/12/scammers-hide-harmful-links-qr-codes-steal-your-information',
  ],
  quit: [
    'Quitlines and other resources (CDC)',
    'https://www.cdc.gov/tobacco/hcp/patient-care/quitlines-and-other-resources.html',
  ],
  size: ['Create and use a QR code (Welsh Government)', 'https://www.gov.wales/create-and-use-qr-code'],
  distance: [
    'Accessibility and QR codes (TetraLogical)',
    'https://tetralogical.com/blog/2022/08/08/accessibility-and-qr-codes/',
  ],
};
const GROUPS = { link: 'Web pages', other: 'Calls, contacts, Wi-Fi and events' };
const TEMPLATES = (() => {
  const look = (name) => Qr.PRESETS.find((p) => p.name === name).look;
  return [
    [
      'vaccine-clinic-sign-up',
      'Vaccine clinic sign-up',
      'Takes people from a poster or mailer straight to the appointment page.',
      ['access'],
      [
        'Link to the page where people choose a time, not to your home page.',
        'Give a phone number beside the code for people who would rather call.',
      ],
      {
        ...look('Evergreen'),
        type: 'link',
        v: { url: 'example.org/vaccines' },
        icon: 'shield',
        caption: 'Scan to book a vaccine',
        spell: true,
      },
    ],
    [
      'food-inspection-results',
      'Food inspection results',
      'Lets customers look up a restaurant’s latest inspection from the door.',
      ['ftc'],
      [
        'Link to your search page so the code still works after the next inspection.',
        'Print it on the inspection notice itself, so a sticker over it is easy to notice.',
      ],
      {
        ...look('Harbor'),
        type: 'link',
        v: { url: 'example.org/inspections' },
        icon: 'food',
        caption: 'See inspection results',
        spell: true,
      },
    ],
    [
      'report-foodborne-illness',
      'Report a foodborne illness',
      'Opens the complaint form while the details are fresh.',
      ['access'],
      [
        'Make sure the form works on a phone and can be finished in a few minutes.',
        'Say what to do in an emergency near the code, since a form is not checked at once.',
      ],
      {
        ...look('Brick'),
        type: 'link',
        v: { url: 'example.org/report' },
        caption: 'Sick after eating out? Tell us',
        spell: true,
      },
    ],
    [
      'client-feedback-survey',
      'Client feedback survey',
      'Collects feedback at the front desk, and shows which location it came from.',
      ['access'],
      [
        'Make one code for each location and change the “Where the code will be” field.',
        'Keep a few paper copies for people without a phone.',
      ],
      {
        ...look('Plum'),
        type: 'link',
        v: { url: 'example.org/survey', source: 'front-desk', medium: 'sign' },
        icon: 'message',
        caption: 'How did we do today?',
        spell: true,
      },
    ],
    [
      'alert-sign-up',
      'Emergency alert sign-up',
      'Signs residents up for local emergency and health alerts.',
      ['size'],
      [
        'Use it at events and on preparedness handouts, well before an emergency.',
        'List the languages that alerts are sent in.',
      ],
      {
        ...look('Sunrise'),
        type: 'link',
        v: { url: 'example.org/alerts' },
        caption: 'Get emergency alerts',
        spell: true,
      },
    ],
    [
      'tobacco-quitline',
      'Tobacco quitline',
      'Calls 1-800-QUIT-NOW, which connects callers to free coaching from their state quitline.',
      ['quit'],
      [
        'Ask your state program for its own materials, because many states offer text and web coaching too.',
        'The Spanish line is 1-855-DÉJELO-YA (1-855-335-3569).',
      ],
      {
        ...look('Evergreen'),
        type: 'phone',
        v: { phone: '1-800-QUIT-NOW' },
        icon: 'phone',
        caption: 'Free help to quit tobacco',
        spell: true,
      },
    ],
    [
      'clinic-text-line',
      'Clinic text line',
      'Starts a text message to the clinic with the first words filled in.',
      ['access'],
      [
        'Ask people not to text private health details, and say when someone will answer.',
        'Check that your texting service meets your privacy rules first.',
      ],
      {
        ...look('Harbor'),
        type: 'sms',
        v: { phone: '555-0100', body: 'I would like an appointment' },
        icon: 'message',
        caption: 'Text us for an appointment',
        spell: true,
      },
    ],
    [
      'staff-contact-card',
      'Staff contact card',
      'Saves an outreach worker’s details on a phone, for the back of a business card.',
      ['access'],
      [
        'Use a work number and a program email, so the card still works if the role changes hands.',
        'Fill in only what people need. Every extra line adds smaller squares.',
      ],
      {
        ...look('Plum'),
        frame: 'plain',
        type: 'contact',
        v: {
          first: '[First]',
          last: '[Last]',
          org: '[Health department]',
          job: 'Community Health Worker',
          phone: '555-0100',
          email: 'outreach@example.org',
        },
        icon: 'people',
        caption: 'Save my contact details',
      },
    ],
    [
      'guest-wifi',
      'Guest Wi-Fi',
      'Connects clients in the waiting room without typing a password.',
      ['size'],
      [
        'Use the guest network only. The password can be read from the code.',
        'When the password changes, the code must change too.',
      ],
      {
        ...look('Brick'),
        type: 'wifi',
        v: { ssid: '[Guest network]', pass: '[password]', security: 'WPA' },
        icon: 'wifi',
        caption: 'Free guest Wi-Fi',
        spell: true,
      },
    ],
    [
      'community-health-fair',
      'Community health fair',
      'Puts the date, time and place of an event on people’s calendars.',
      ['access'],
      [
        'Print the date, time and place in words as well.',
        'Times have no time zone, so a phone shows them exactly as you enter them.',
      ],
      {
        ...look('Sunrise'),
        type: 'event',
        v: {
          title: 'Community Health Fair',
          start: '2027-04-10T10:00',
          end: '2027-04-10T14:00',
          place: '[Place and address]',
        },
        icon: 'calendar',
        caption: 'Save the date',
      },
    ],
  ].map(([slug, name, summary, refs, tips, design]) => ({
    slug,
    name,
    summary,
    refs: refs.map((r) => LINKS[r]),
    tips,
    group: design.type === 'link' ? 'link' : 'other',
    design: { ...design, name },
  }));
})();
