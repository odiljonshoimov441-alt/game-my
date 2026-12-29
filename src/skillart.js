// Small pictures for the skill buttons: a little figure and what the move does with its element. 48 x 48 drawings, no image files.
const COL = { fire: ['#ff7a24', '#ffd766', '#d8330c'], water: ['#35b6ff', '#d3f1ff', '#0f6fc4'], earth: ['#c99a55', '#f0d29a', '#7c5830'], air: ['#a5efd9', '#ffffff', '#4fb59d'] };
const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`, l = (d, c, w = 2.4, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const o = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`, at = (x, y, s, body, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${body}</g>`;
/** a figure: head, then body, arms and legs as lines; drawn with a dark edge so that it reads on any colour */
const man = (hx, hy, d) => l(d, '#0a111b', 6.2) + o(hx, hy, 4.9, '#0a111b') + l(d, '#fff', 3.4) + o(hx, hy, 3.5, '#fff');
const flame = (x, y, s, rot = 0) => at(x, y, s, p('M0-11C1.500-6 6-3 6 3A6 6 0 0 1-6 3C-6 0-4.500-2-3-4C-2.800-2-2-1-1-1C-2-5-1.500-8 0-11Z', COL.fire[0]) + p('M0-3C1 0 3 1 3 4A3 3 0 0 1-3 4C-3 2-1 0 0-3Z', COL.fire[1]), rot);
const rock = (x, y, s, rot = 0) => at(x, y, s, p('M-8-3L-3-8L5-7L9 0L6 7L-3 8L-9 3Z', COL.earth[0], 'stroke="#4d3519" stroke-width="1.200"') + p('M-3-8L5-7L2-2L-5-1L-8-3Z', COL.earth[1]) + p('M9 0L6 7L-3 8L1 3Z', COL.earth[2]), rot);
const cloud = (x, y, s) => at(x, y, s, p('M-13 5A5 5 0 0 1-12-4A7 7 0 0 1 0-8A7 7 0 0 1 11-4A5 5 0 0 1 13 5Z', '#eef6fa') + p('M-13 5A5 5 0 0 1-15 1C-8 3 8 3 15 1A5 5 0 0 1 13 5Z', '#9fb7c6'));
const twist = (x, y, s) => at(x, y, s, l('M-13-14C-6-9 8-9 14-14M-11-8C-5-3 6-3 11-8M-8-2C-4 2 5 2 8-2M-5 4C-2 7 3 7 5 4M-2 10C0 12 1 12 2 10', COL.air[0], 3.6) + l('M-10-13C-5-10 4-10 9-12M-6-1C-3 1 2 1 5-1', COL.air[1], 1.5));
const wave = (d, top) => p(d, COL.water[0]) + l(top, COL.water[1], 2.6), drop = (x, y, s, rot = 0) => at(x, y, s, p('M0-6C3-2 4.500 0 4.500 2.500A4.500 4.500 0 0 1-4.500 2.500C-4.500 0-3-2 0-6Z', COL.water[1]), rot);
const soil = (y, c = COL.earth[2]) => p(`M0 ${y}H48V48H0Z`, c), arrow = (x, y, s, rot, c = '#fff') => at(x, y, s, l('M0-7V6M-5 1L0 6L5 1', c, 3), rot);
export const PIC = {
  fireE: p('M4 36A20 8 0 1 0 44 36A20 8 0 1 0 4 36Z', '#5a1505') + flame(10, 30, 0.95) + flame(24, 26, 1.3) + flame(38, 30, 0.95) + flame(16, 37, 0.9) + flame(32, 37, 0.9),
  fireQ: l('M4 8L18 20M3 20L15 26M16 3L25 16', COL.fire[1], 3) + o(29, 28, 14, COL.fire[2]) + o(29, 28, 11, COL.fire[0]) + o(31, 30, 6.5, COL.fire[1]) + o(32, 31, 3, '#fff'),
  fireF: flame(38, 17, 1.3, 90) + man(17, 11, 'M17 17L16 29M17 19L25 18L33 17M17 20L10 25L15 28M16 29L23 35L24 43M16 29L9 36L6 43'),
  fireH: l('M7 33A19 19 0 0 1 40 12', COL.fire[2], 7) + l('M7 33A19 19 0 0 1 40 12', COL.fire[1], 2.6) + flame(40, 14, 1, 60) + man(14, 17, 'M17 22L23 30M18 24L10 28M18 24L26 21M23 30L31 24L38 17M23 30L22 37L26 44'),
  fireN: [0, 45, 90, 135, 180, 225, 270, 315].map((a) => at(24, 25, 1, flame(0, -15, 0.85), a)).join('') + man(24, 17, 'M24 22V30M24 23L17 19M24 23L31 19M24 30L18 36M24 30L30 36'),
  fireZ: flame(7, 37, 0.8) + flame(15, 38, 0.65) + flame(5, 25, 0.6) + l('M3 44H25', COL.fire[0], 3) + man(33, 11, 'M31 16L27 28M31 18L38 22L43 19M30 19L22 20L19 26M27 28L35 32L34 41M27 28L21 35L13 35'),
  fireY: soil(41, '#3a1207') + l('M4 3L21 21M14 2L27 18M2 14L17 27', COL.fire[0], 4) + l('M7 6L22 22', COL.fire[1], 2.4) + at(29, 29, 1.15, p('M-8-3L-3-8L5-7L9 0L6 7L-3 8L-9 3Z', '#8a3d1c', 'stroke="#ffb14a" stroke-width="1.600"') + l('M-5-3L0 0L-1 5M0 0L6-2', COL.fire[1], 1.8)) + flame(12, 41, 0.55) + flame(41, 41, 0.6),
  fireU: p('M19 23L45 9C48 18 48 30 45 38Z', COL.fire[2]) + p('M20 23.500L42 14C44 20 44 27 42 33Z', COL.fire[0]) + p('M21 24L36 19C37 22 37 26 36 29Z', COL.fire[1]) + man(9, 13, 'M9 18L8 30M9 21L20 23M9 23L19 25M8 30L13 36L13 44M8 30L4 37L3 44'),

  waterE: o(24, 24, 19, '#35b6ff55', `stroke="${COL.water[1]}" stroke-width="2.600"`) + l('M12 19A13 13 0 0 1 20 11', '#fff', 3) + p('M20.500 14H27.500V20.500H34V27.500H27.500V34H20.500V27.500H14V20.500H20.500Z', '#fff'),
  waterQ: wave('M2 44C3 20 15 6 31 7C42 8 45 18 39 22C40 16 33 13 29 18C24 25 32 37 46 38V44Z', 'M5 36C8 18 18 9 31 9C40 10 42 16 40 19') + drop(43, 28, 0.6) + drop(12, 9, 0.6) + l('M17 40C15 32 17 26 20 22', COL.water[1], 2),
  waterF: l('M20 20C32 4 46 12 39 23C34 31 26 24 32 34C35 39 41 40 45 38', COL.water[2], 6) + l('M20 20C32 4 46 12 39 23C34 31 26 24 32 34C35 39 41 40 45 38', COL.water[1], 2.6) + man(12, 13, 'M12 18L11 30M12 21L21 19M12 22L6 27M11 30L16 36L17 44M11 30L6 37L4 44'),
  waterH: wave('M1 45C6 35 14 40 21 36C30 31 36 34 47 27V45Z', 'M2 41C8 35 14 39 21 35C30 30 36 33 46 27') + l('M3 15H11M2 23H9', COL.water[1], 2.4) + man(28, 9, 'M26 14L20 24M26 16L34 20M25 17L16 15M20 24L30 28L36 26M20 24L15 32L9 32'),
  waterN: l('M4 37A20 7 0 1 0 44 37A20 7 0 1 0 4 37Z', COL.water[0], 3) + [8, 40].map((x) => wave(`M${x - 4} 38C${x - 3} 26 ${x - 3} 20 ${x} 14C${x + 3} 20 ${x + 3} 26 ${x + 4} 38Z`, `M${x} 17V30`)).join('') + drop(16, 9, 0.6) + drop(32, 9, 0.6) + man(24, 15, 'M24 20V30M24 22L16 17M24 22L32 17M24 30L20 40M24 30L28 40'),
  waterZ: wave('M1 45C5 28 18 27 28 31C38 34 40 22 47 21V45Z', 'M4 37C9 28 19 29 28 32C38 35 40 25 46 22') + l('M12 28L35 31', '#fff', 3) + man(24, 7, 'M23 12L21 20M23 14L32 15M23 14L14 17M21 20L28 24L29 30M21 20L17 25L17 29'),
  waterY: wave('M15 45C18 32 17 20 19 9C22 4 26 4 29 9C31 20 30 32 33 45Z', 'M24 10V36') + l('M19 9C12 5 7 9 6 15M29 9C36 5 41 9 42 15', COL.water[0], 4) + drop(6, 22, 0.7) + drop(42, 22, 0.7) + l('M7 44H41', COL.water[1], 3) + arrow(24, 25, 0.9, 180),
  waterU: l('M2 38C9 38 9 24 17 20M46 38C39 38 39 24 31 20', COL.water[0], 3.6) + o(24, 11, 9, COL.water[0], `stroke="${COL.water[1]}" stroke-width="2"`) + l('M19 9A6 6 0 0 1 23 5', '#fff', 2.2) + man(24, 27, 'M24 32V38M24 33L17 29L18 22M24 33L31 29L30 22M24 38L20 45M24 38L28 45'),

  earthE: soil(41) + [[3, 27, 13], [17.500, 27, 13], [32, 27, 13], [3, 12, 9], [13.500, 12, 20], [35, 12, 10]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="13.500" rx="2" fill="${COL.earth[0]}" stroke="#4d3519" stroke-width="1.400"/>` + l(`M${x + 2.500} ${y + 3}H${x + w - 3}`, COL.earth[1], 2)).join(''),
  earthQ: soil(18, COL.earth[0]) + p('M25 17L19 27L26 31L18 48H31L34 34L28 29L33 17Z', '#1c1108') + l('M19 27L9 31L4 29M34 34L41 32L45 36', '#1c1108', 3) + rock(12, 12, 0.7) + rock(38, 11, 0.85, 40) + rock(26, 7, 0.5),
  earthF: soil(42) + rock(36, 31, 1.05) + l('M27 20L23 16M44 19L47 16M36 17V12', '#fff', 2.4) + man(15, 12, 'M16 17L16 29M16 19L25 21L30 27M16 20L24 26L29 30M16 29L22 34L22 42M16 29L10 35L8 42'),
  earthH: l('M2 17H9M1 25H7M3 33H9', COL.earth[1], 2.4) + p('M29 10L39 8L46 18L45 33L36 40L28 33Z', COL.earth[0], 'stroke="#4d3519" stroke-width="1.400"') + p('M29 10L39 8L46 18L36 19Z', COL.earth[1]) + man(23, 13, 'M21 18L15 28M22 19L29 21L28 26M15 28L22 33L21 42M15 28L10 34L4 38'),
  earthN: soil(36) + l('M24 36L18 41L20 47M24 36L31 40L30 47M18 41L9 42M31 40L41 42', '#1c1108', 2.8) + l('M5 31A22 9 0 0 1 14 27M43 31A22 9 0 0 0 34 27', COL.earth[1], 3) + rock(6, 21, 0.45) + rock(42, 20, 0.5) + man(24, 9, 'M24 14L23 23M24 16L31 21L27 31M23 16L17 21L20 31M23 23L31 28L32 35M23 23L16 28L15 35'),
  earthZ: soil(23) + p('M12 23C14 17 34 17 36 23C33 27 15 27 12 23Z', '#1c1108') + man(24, 12, 'M24 17V27M24 19L15 15M24 19L33 15') + soil(27, COL.earth[0]) + arrow(24, 37, 1, 0) + rock(8, 20, 0.4) + rock(40, 20, 0.4),
  earthY: soil(43) + o(26, 25, 18, COL.earth[0], 'stroke="#4d3519" stroke-width="1.600"') + p('M12 14A18 18 0 0 1 41 15L31 13L22 17Z', COL.earth[1]) + o(26, 26, 11, '#2a1a0c') + man(26, 20, 'M26 24V30M26 25L20 24M26 25L32 24M26 30L22 35M26 30L30 35') + l('M2 20H5M1 28H5M2 36H6', '#fff', 2.4),
  earthU: l('M17 17C24 5 34 6 38 13', '#fff', 2.2, 'stroke-dasharray="1 5"') + rock(38, 20, 1) + soil(43) + man(14, 15, 'M14 20L13 31M14 22L23 19L28 15M14 23L6 21M13 31L19 36L20 43M13 31L8 37L5 43'),

  airE: twist(24, 25, 1.35) + l('M6 43H14M34 43H42', COL.air[2], 3),
  airQ: [[0, 0], [0, 13], [0, 26]].map(([x, y]) => at(x, y, 1, p('M5 13C18 1 34 1 44 9C33 7 20 8 5 13Z', COL.air[0]) + l('M9 11C19 4 31 3 41 8', COL.air[1], 1.8))).join(''),
  airF: l('M27 12H39A4 4 0 1 0 35 8M27 20H45M27 28H40A4 4 0 1 1 36 32', COL.air[0], 3.4) + man(12, 11, 'M12 16L11 29M12 18L24 16M12 20L24 23M11 29L17 35L18 43M11 29L6 36L4 43'),
  airH: l('M10 34A17 17 0 1 1 37 36', COL.air[0], 4) + arrow(37, 35, 0.9, 40, COL.air[1]) + man(20, 33, 'M22 28L27 20M22 27L15 24M23 27L31 30M27 20L20 15M27 20L33 13'),
  airN: l('M5 33C13 43 37 42 43 32M3 23C10 32 38 32 45 22M8 13C15 19 33 19 40 12', COL.air[0], 3.4) + man(24, 11, 'M24 16V28M24 18L14 21M24 18L34 21M24 28L19 41M24 28L29 34L25 40') + l('M5 33C10 39 17 41 24 40M3 23C8 29 15 31 23 30', COL.air[1], 2),
  airZ: cloud(37, 39, 0.6) + l('M2 32H12A4 4 0 1 1 8 36M3 24H11', COL.air[0], 3) + man(35, 14, 'M30 17L19 24M30 17L38 21L44 18M29 18L25 10L31 6M19 24L11 21L5 15M19 24L12 28L6 26'),
  airY: twist(24, 31, 1.05) + cloud(24, 10, 1.3) + arrow(7, 30, 0.75, 0, COL.air[1]) + arrow(41, 30, 0.75, 0, COL.air[1]),
  airU: cloud(24, 11, 1.35) + p('M18 19H30V31H37L24 43L11 31H18Z', COL.air[0], `stroke="${COL.air[2]}" stroke-width="1.600" stroke-linejoin="round"`) + l('M5 40L2 44M43 40L46 44M7 45H15M33 45H41', COL.air[1], 2.6),
  avatar: o(24, 24, 19, 'none', 'stroke="#e9c8ff" stroke-width="1.600" stroke-dasharray="3 5"') + flame(24, 7, 0.75) + drop(41, 24, 1.15) + rock(24, 42, 0.6) + at(7, 24, 0.42, l('M-9-6H6A4 4 0 1 0 2-10M-9 2H10A4 4 0 1 1 6 6', COL.air[0], 5)) + man(24, 18, 'M24 23V30M24 24L16 27L20 32M24 24L32 27L28 32M24 30L15 34L31 35M24 30L33 34L17 35'),
};
export const pic = (k) => `<svg class="pic" viewBox="0 0 48 48" aria-hidden="true">${PIC[k] || ''}</svg>`;
