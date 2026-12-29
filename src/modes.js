// Elements: Battle - the game modes. world: which island; bots: how many computer fighters; zones: how the circle closes.
const Z1 = [{ r: 380, wait: 45, shrink: 40, dmg: 1.5 }, { r: 240, wait: 35, shrink: 35, dmg: 3 }, { r: 140, wait: 30, shrink: 30, dmg: 5 }, { r: 70, wait: 25, shrink: 25, dmg: 8 }, { r: 22, wait: 20, shrink: 25, dmg: 12 }, { r: 2, wait: 15, shrink: 30, dmg: 16 }];
const Z2 = [{ r: 690, wait: 60, shrink: 65, dmg: 1.5 }, { r: 430, wait: 45, shrink: 55, dmg: 2.5 }, { r: 260, wait: 40, shrink: 45, dmg: 4 }, { r: 140, wait: 30, shrink: 35, dmg: 6 }, { r: 65, wait: 25, shrink: 25, dmg: 9 }, { r: 22, wait: 20, shrink: 25, dmg: 12 }, { r: 2, wait: 15, shrink: 30, dmg: 16 }];
const Z3 = [{ r: 110, wait: 25, shrink: 25, dmg: 4 }, { r: 60, wait: 20, shrink: 20, dmg: 7 }, { r: 24, wait: 15, shrink: 20, dmg: 11 }, { r: 2, wait: 12, shrink: 25, dmg: 16 }];
export const MODES = [
  { id: 'br', name: 'Katta zona', sub: '50 jangchi, orol', icon: 'zone', about: 'Kometada orolga tushing, kuch yig‘ing va oxirgi tirik jangchi bo‘ling. Do‘stlaringiz bilan bitta jamoasiz.', world: 'small', start: 620, zones: Z1 },
  { id: 'big', name: 'Ulkan orol', sub: '100 bot, katta xarita', icon: 'island', about: 'Uch barobar katta orol, 14 ta joy va 100 ta bot. Jang taxminan 10 daqiqa davom etadi.', world: 'big', start: 1080, zones: Z2, bots: 100, monsters: 32 },
  { id: 'fast', name: 'Tez jang', sub: '24 jangchi, 4 daqiqa', icon: 'bolt', about: 'Kichik zona, hamma 3-darajadan boshlaydi. Zona tez torayadi.', world: 'small', start: 190, zones: Z3, bots: 23, monsters: 4, lvl: 3 },
  { id: 'team', name: 'Jamoaviy jang', sub: '5 ga 5, 30 ochko', icon: 'team', about: 'Ko‘klar va qizillar. Yiqilsangiz 4 soniyada qaytasiz. Birinchi bo‘lib 30 ochko olgan jamoa yutadi.', world: 'small', monsters: 0, lvl: 3, goal: 30, size: 5, limit: 420 },
  { id: 'wave', name: 'Maxluqlar to‘lqini', sub: '10 to‘lqin, birga', icon: 'beast', about: 'Botlar yo‘q. Do‘stlaringiz bilan 10 ta to‘lqinga bardosh bering. Yiqilgan do‘st keyingi to‘lqinda qaytadi.', world: 'small', monsters: 0, bots: 0, lvl: 2, waves: 10 },
  { id: 'duel', name: '1 ga 1', sub: 'arena, 40 ochkogacha', icon: 'duel', about: 'Toshli arenada yakkama-yakka, 40 ochkogacha. Do‘st bo‘lmasa, bot bilan mashq qilasiz.', world: 'small' },
  { id: 'park', name: 'Park', sub: 'erkin maydon, istagan payt kiring', icon: 'park', about: 'Hamma o‘yinchilar uchun ochiq park. Faqat o‘rtadagi to‘rtburchak maydonda jang bo‘ladi, tashqarisi tinch. 1 ga 1 jangga yozilish mumkin.', world: 'work', monsters: 0, bots: 4, lvl: 3 },
  { id: 'map', name: 'Workspace', sub: 'tayyor xaritalar yoki o‘zingiz yarating', icon: 'map', about: 'Guruh boshlig‘i tanlagan xarita.', world: 'work' },
];
/** the training arena: not in the list of modes, it has its own button */
export const TUT = { id: 'tut', name: 'O‘quv arenasi', sub: 'mashq', about: '', world: 'small', monsters: 0, bots: 0 };
export const modeOf = (id) => id === 'tut' ? TUT : MODES.find((m) => m.id === id) || MODES[0];
