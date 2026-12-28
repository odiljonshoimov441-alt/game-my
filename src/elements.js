// The four elements: look, and how each one shoots. Numbers here are the starting values; every
// tuning value that matters is also exposed in CONFIG (template) and read through tune.<name>.
export const EL = ['fire', 'water', 'earth', 'air'];
export const ELNAME = { fire: 'Olov', water: 'Suv', earth: 'Yer', air: 'Shamol' };
export const ELCOL = { fire: 0xff6a2b, water: 0x2bb8ff, earth: 0xd1a24a, air: 0x9fe8d0, poison: 0x9fdc40 };
export const ELJUMP = { fire: 'Olov: ikkinchi bosishda alanga reaktivi', water: "Suv: baland sakrash va to'lqinda sirpanish", earth: 'Yer: tosh ustun ko\'tarilib otilish', air: 'Shamol: ikki marta sakrash va uchish' };
export const ELDEF = {
  fire:  { rate: 2.1, dmg: 26, splash: 4.2, spd: 46, grav: 3,  r: 0.5,  cost: 13,  spread: 1.2, burn: true },
  water: { rate: 6.5, dmg: 9,  splash: 0,   spd: 75, grav: 5,  r: 0.22, cost: 4.2, spread: 1.6 },
  earth: { rate: 0.95, dmg: 42, splash: 3.2, spd: 36, grav: 16, r: 0.62, cost: 23,  spread: 0.6 },
  air:   { rate: 3.4, dmg: 16, splash: 0,   spd: 90, grav: 0,  r: 0.3,  cost: 6,   spread: 1.0, pierce: 1 },
};

// Second power (Q, opens at level 3), and what each level gives.
export const SUPER = { fire: 'Olov to‘pi', water: 'Katta to‘lqin', earth: 'Yer yorilishi', air: 'Bo‘ron pichoqlari' };
export const LEVELS = { 2: 'jon o‘zi tiklanadi', 3: 'Q — ikkinchi kuch ochildi', 4: 'qo‘shimcha o‘q', 5: 'kuchlar tezroq tiklanadi', 6: 'unsur kamroq sarflanadi', 7: 'zarba yanada kuchli', 8: 'eng yuqori daraja' };
// Monsters. Attack numbers are before armour.
export const BEAST = {
  golem:  { name: 'Tosh dev', el: 'earth', hp: 300, speed: 3.3, r: 1.0, tall: 3.1, sight: 30, xp: 70, melee: { range: 4.4, dmg: 30, area: 5.4, dur: 1.7, hit: 0.58, cd: 2.4 }, range: { min: 9, max: 32, dur: 1.7, hit: 0.56, cd: 5 } },
  wolf:   { name: "Olov bo'risi", el: 'fire', hp: 85, speed: 8.3, r: 0.6, tall: 1.4, sight: 36, xp: 30, melee: { range: 5, dmg: 13, area: 2.2, dur: 0.75, hit: 0.5, cd: 1.5, leap: 9 } },
  spider: { name: "Zaharli o'rgimchak", el: 'poison', hp: 125, speed: 5, r: 0.9, tall: 1.3, sight: 28, xp: 35, melee: { range: 2.9, dmg: 15, area: 3, dur: 0.8, hit: 0.5, cd: 1.6 }, range: { min: 6, max: 24, dur: 0.9, hit: 0.5, cd: 3.6 } },
  wyvern: { name: 'Shamol ajdari', el: 'air', hp: 150, speed: 9, r: 1.1, tall: 2, sight: 48, xp: 50, fly: 6.5, melee: { range: 11, dmg: 18, area: 3.2, dur: 1.5, hit: 0.5, cd: 6, dive: true }, range: { min: 7, max: 42, dur: 1.1, hit: 0.55, cd: 2.8 } },
};
