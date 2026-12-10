/* Seat-stable Biriba computer portraits. Inline vectors also work offline. */
const BOT_PALETTES = [
  // Table green and gold, royal ruby, lapis, and amethyst.
  {bg:'#103c32', halo:'#24594a', metal:'#e9bb5e', light:'#ffe9a2', trim:'#996128', eye:'#9ff0cc', motif:'M32 4C30 8 25 10 25 14c0 4 5 5 7 2 2 3 7 2 7-2 0-4-5-6-7-10ZM31 14h2l2 7h-6Z'},
  {bg:'#481f2c', halo:'#783544', metal:'#d48078', light:'#ffe1a9', trim:'#944b52', eye:'#ffd79c', motif:'M32 8c-4-6-11-3-11 2 0 5 6 8 11 12 5-4 11-7 11-12 0-5-7-8-11-2Z'},
  {bg:'#152e4d', halo:'#265879', metal:'#77bed1', light:'#d1f5ef', trim:'#37738f', eye:'#a1f4fb', motif:'M32 3l9 9-9 11-9-11Z'},
  {bg:'#392852', halo:'#5e4482', metal:'#b19ad4', light:'#ffefd2', trim:'#725995', eye:'#dfc8ff', motif:'M32 4a5 5 0 0 0-5 6c-4-2-8 1-8 5 0 4 5 6 9 3l-2 5h12l-2-5c4 3 9 1 9-3 0-4-4-7-8-5a5 5 0 0 0-5-6Z'}
];

function botPortrait(seat) {
  const p = BOT_PALETTES[seat] || BOT_PALETTES[0];
  return `<svg class="bot-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <circle cx="32" cy="32" r="32" fill="${p.bg}"/>
    <circle cx="32" cy="29" r="25" fill="${p.halo}"/>
    <circle cx="32" cy="32" r="29" fill="none" stroke="${p.metal}" stroke-opacity=".40"/>
    <path d="M6 32h5m42 0h5M9 25l4 2m38 0 4-2" fill="none" stroke="${p.light}" stroke-opacity=".55" stroke-linecap="round"/>
    <path d="M9 64v-4c0-7 8-13 16-14h14c8 1 16 7 16 14v4Z" fill="${p.trim}" stroke="${p.light}" stroke-width="1.8"/>
    <path d="m23 48 9 12 9-12" fill="none" stroke="${p.metal}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M13 25h6v17h-6c-2 0-3-2-3-4v-9c0-2 1-4 3-4Zm38 0h-6v17h6c2 0 3-2 3-4v-9c0-2-1-4-3-4Z" fill="${p.trim}" stroke="${p.light}" stroke-width="1.5"/>
    <path d="M16 27c0-5 4-9 9-9h14c5 0 9 4 9 9v15c0 5-5 9-10 9H26c-5 0-10-4-10-9Z" fill="${p.metal}" stroke="${p.light}" stroke-width="1.6"/>
    <path d="M19 40v3c0 3 4 5 8 5h10c4 0 8-2 8-5v-3" fill="${p.trim}" opacity=".72"/>
    <rect x="19" y="25" width="26" height="15" rx="5" fill="#102322"/>
    <path d="M25 33h3m8 0h3" fill="none" stroke="${p.eye}" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M29 44q3 2 6 0" fill="none" stroke="#302020" stroke-width="1.5" stroke-linecap="round"/>
    <path d="${p.motif}" fill="${p.light}" stroke="${p.trim}" stroke-width="1.5" stroke-linejoin="round"/>
  </svg>`;
}
