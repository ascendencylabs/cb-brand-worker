// CB Brand Worker: the V1 mandatory features (welcome, What to do, tour, read aloud, clock, themes) on its three pages.
// Every text here is narrated by scripts/v1/build-narration.mjs: change a word and rebuild the narration.
window.V1_CONFIG = {
  id: 'cb-brand-worker',
  product: 'CB Brand Worker',
  free: false,                       // internal: a private tool for the owner's own accounts, not offered to anyone
  homeHref: 'index.html',
  themes: ['jarvis', 'midnight', 'black', 'daylight'],
  about: {
    what: 'CB Brand Worker is a private, internal operations tool. It lets the owner read, triage and draft replies for his own business mailboxes and calendars. These pages are its home page, its privacy policy and its terms of service.',
    audience: 'Chris Broomhead Coaching, internal. Not offered to the public.',
  },
  welcome: {
    parts: [
      'CB Brand Worker is a private, internal tool. It helps the owner read, sort and draft replies for his own business mailboxes and calendars. These pages say what it is, how it treats your data, and its terms.',
      'It is made by Ascendency Labs, who also make Ascendency Mail and Ascendency Video Edit Pro. Press Show me how for a short tour, or Start to read the page.',
    ],
  },
  help: {
    title: 'What to do',
    intro: 'These pages are for reading. Here is how to find what you need.',
    items: [
      ['Read what it is', 'The home page says what CB Brand Worker is, who runs it and who it is for.'],
      ['Check how your data is treated', 'Choose Privacy Policy under the page. It lists the data the app can see, how it is used, how it is stored, and how to remove its access.'],
      ['Read the terms', 'Choose Terms of Service under the page for the rules of use.'],
      ['Remove its access', 'Open myaccount.google.com/permissions, signed in to your Google account, and remove CB Brand Worker. Its access stops at once.'],
      ['Ask a question', 'Write to the contact address at the bottom of every page.'],
    ],
  },
  tour: [
    { id: 'brand', target: '#v1k-brand', title: 'CB Brand Worker', body: 'This is CB Brand Worker, a private tool made by Ascendency Labs. You can pause this tour, change its speed or voice, or press Escape to leave.' },
    { id: 'title', target: '#page-title', title: 'The page you are on', body: 'The heading says which page you are reading: the home page, the privacy policy or the terms of service.' },
    { id: 'text', target: '#page-text', title: 'What it says', body: 'This is the page itself. Read it here, or press Read aloud at the top to hear how to use these pages.' },
    { id: 'pages', target: '#site-nav', title: 'The three pages', body: 'Move between the home page, the privacy policy and the terms of service with these three buttons. The page you are on is lit.' },
    { id: 'contact', target: '#contact', title: 'Ask a question', body: 'Any question about the app or your data goes to this address.' },
    { id: 'tools', target: '.v1k-tools', title: 'Always within reach', body: 'Up here on every page: the clock, the welcome, What to do, read aloud, this tour, which you can replay at any time, and the colour theme, J.A.R.V.I.S. by default.' },
  ],
};
