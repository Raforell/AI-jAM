// Woodcut icons for the dye cards: black shapes, one red. viewBox 0 0 100 84
const K = '#0b0b0e', R = '#c80010', P = '#f4f1ea';
const sword = (x, y, a, l, w, c = K) => `<g transform="translate(${x} ${y}) rotate(${a})"><path fill="${c}" d="M${-w} 0 V${-l + w * 1.6} L0 ${-l} L${w} ${-l + w * 1.6} V0Z"/><path fill="${K}" d="M${-w * 2.4} 0 H${w * 2.4} V4 H${-w * 2.4}Z M-2 4 H2 V16 H-2Z"/><circle cx="0" cy="18" r="3.4" fill="${K}"/></g>`;
const drop = (x, y, s) => `<path fill="${R}" transform="translate(${x} ${y}) scale(${s})" d="M0 -9 C3 -3 6 0 6 4 A6 6 0 0 1 -6 4 C-6 0 -3 -3 0 -9Z"/>`;
const man = (x, y, s, c = K) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-6 -30 H6 V-18 L0 -14 L-6 -18Z"/><path d="M-11 -14 H11 L8 6 H-8Z M-8 7 H-1 V24 H-8Z M1 7 H8 V24 H1Z"/><path fill="${P}" d="M-5 -25 H5 V-23 H-5Z"/></g>`;
const cres = (x, y, a, s, c = R) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" fill="${c}" d="M-34 10 Q0 -34 34 10 Q0 -14 -34 10Z"/>`;
export const ICONS = {
  long: sword(10, 74, 62, 96, 5) + drop(84, 52, 1),
  heavy: sword(50, 66, 0, 60, 15) + `<path stroke="${R}" stroke-width="5" d="M50 14 V58"/>`,
  edge: sword(24, 72, 32, 62, 5) + cres(70, 46, 62, .9) + cres(82, 52, 62, .6),
  three: sword(50, 74, 0, 64, 5) + sword(50, 74, -34, 60, 5) + sword(50, 74, 34, 60, 5) + drop(50, 30, .8),
  mill: man(50, 48, .9) + `<ellipse cx="50" cy="46" rx="42" ry="13" fill="none" stroke="${R}" stroke-width="7" stroke-dasharray="86 18"/>`,
  meteor: man(50, 36, .7) + `<path fill="${R}" d="M4 78 L16 50 L24 68 L34 54 L42 72 L50 58 L58 72 L66 54 L76 68 L84 50 L96 78Z"/><path fill="${K}" d="M4 78 H96 V84 H4Z"/>`,
  step: man(74, 50, .95) + `<path fill="${R}" d="M4 30 L58 36 L4 42Z M12 48 L58 50 L12 56Z M2 62 L56 64 L2 70Z"/>`,
  scythe: `<path fill="${K}" d="M20 8 H32 V44 H20Z M40 8 H52 V44 H40Z"/><path fill="${R}" d="M4 56 L96 46 L96 52 L4 62Z"/><path fill="${K}" d="M34 66 H46 V80 H30 V74 H34Z M58 66 H70 V80 H54 V74 H58Z"/>`,
  chain: `<path fill="${R}" d="M50 2 L58 26 L80 10 L70 34 L97 36 L74 48 L90 72 L64 60 L56 83 L46 60 L20 76 L30 50 L3 46 L30 34 L16 10 L42 26Z"/><circle cx="50" cy="42" r="13" fill="${K}"/><path fill="${P}" d="M42 40 H47 V45 H42Z M53 40 H58 V45 H53Z M44 49 H56 V51 H44Z"/>`,
  cape: `<path fill="${K}" d="M30 4 H70 L94 80 L82 70 L74 82 L64 70 L54 83 L44 70 L34 82 L24 70 L8 80Z"/><path fill="${R}" d="M20 42 Q34 32 50 42 T82 42 L94 80 L82 70 L74 82 L64 70 L54 83 L44 70 L34 82 L24 70 L8 80Z"/>`,
  tide: cres(50, 30, 0, 1.1) + cres(28, 62, -24, .8) + cres(72, 62, 24, .8),
  clang: sword(28, 72, 32, 64, 5) + sword(72, 72, -32, 64, 5) + `<path fill="${R}" d="M50 14 L54 30 L68 24 L58 36 L72 44 L55 43 L50 60 L45 43 L28 44 L42 36 L32 24 L46 30Z"/>`,
  red: man(50, 50, 1.15, R) + `<path fill="none" stroke="${K}" stroke-width="4" d="M12 76 C-4 40 20 6 50 4 C80 6 104 40 88 76" stroke-dasharray="9 6"/>`,
  air: man(50, 34, .7) + `<path fill="${R}" d="M50 58 L62 72 H38Z M26 64 L36 76 H16Z M74 64 L84 76 H64Z"/>`,
  hp: man(50, 46, 1.5) + drop(50, 46, 1.5),
  save: `<path fill="${K}" d="M50 80 C10 52 4 30 18 16 C30 6 44 12 50 24 C56 12 70 6 82 16 C96 30 90 52 50 80Z"/><path fill="${R}" d="M50 80 C22 60 12 46 11 36 Q30 28 50 36 T89 36 C88 46 78 60 50 80Z"/>` + sword(50, 54, 180, 44, 4, P),
  x1: drop(50, 46, 4.2), x2: drop(28, 44, 2.6) + drop(54, 50, 3) + drop(78, 42, 2.2), x3: sword(50, 64, 0, 56, 7),
};
export const icon = id => `<svg viewBox="0 0 100 84">${ICONS[id] || ''}</svg>`;
