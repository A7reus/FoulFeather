// Rename the tournament here. Titles, page names and certificates all follow.
// The link preview picture needs `python3 scripts/build-assets.py` after a change to the name or year.
export const SITE = {
  name: 'FoulFeather',
  titleLines: ['FOUL', 'FEATHER'], // A-Z and 0-9, up to 7 letters per line
  year: '2027',
  tagline: 'CSE intra-department badminton tournament',
  organiser: 'Aterrador 32',
  department: 'Department of Computer Science and Engineering',
  university: 'Jahangirnagar University',
  address: 'Savar, Dhaka-1342',
  links: [ // shown in the footer. The event link is set on the admin page.
    ['Aterrador 32', 'https://aterrador32.vercel.app'],
    ['Facebook page', 'https://facebook.com/aterrador32'],
    ['aterrador32@gmail.com', 'mailto:aterrador32@gmail.com'],
    ['Jahangirnagar University', 'https://www.juniv.edu'],
  ],
  repo: 'https://github.com/A7reus/FoulFeather', // footer: source code link
};
