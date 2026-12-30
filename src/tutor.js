// Elements: Battle - the lessons of the training arena, in order. What each one checks is in br.js (tutTick).
// t: title, d: what to do on a computer, m: the same on a phone, say: the reason, need: how many times. <b> marks a key.
export const LESSONS = [
  { id: 'go', t: 'Yurish', d: '<b>W A S D</b> bilan yuring, sichqoncha bilan qarang. Yorug‘ ustunga boring', m: 'Chap tomonda barmoqni surib yuring, o‘ng tomonda surib qarang. Yorug‘ ustunga boring' },
  { id: 'jump', t: 'Yugurish va sakrash', d: '<b>Shift</b> bosib yuguring, <b>Space</b> bilan 2 marta sakrang', m: '<b>SAKRA</b> tugmasini 2 marta bosing', need: 2 },
  { id: 'hit', el: 'fire', t: 'Olov: otish', d: 'Nishonga qarab <b>chap tugmani</b> bosib turing', m: 'Nishonga qarab <b>OTISH</b> ni bosib turing', need: 5 },
  { id: 'E', el: 'fire', t: 'Olov: birinchi kuch', d: '<b>E</b> bosing: yerda olov maydoni yonadi', m: '<b>KUCH</b> ni bosing: yerda olov maydoni yonadi' },
  { id: 'aim', el: 'water', t: 'Suv: ushlab surish', d: '<b>O‘ng tugmani</b> bosib turing, suvni sichqoncha bilan u yoqdan bu yoqqa surib nishonga uring. Qo‘yib yuborsangiz, otiladi', m: '<b>USHLASH</b> ni bosib turing, barmoqni surib suvni nishonga uring. Qo‘yib yuborsangiz, otiladi', need: 2 },
  { id: 'Q', el: 'water', t: 'Suv: ikkinchi kuch', d: '<b>Q</b> bosing: katta to‘lqin. Oddiy jangda u 3-darajada ochiladi', m: '<b>KUCH 2</b> ni bosing: katta to‘lqin. Oddiy jangda u 3-darajada ochiladi' },
  { id: 'F', el: 'earth', t: 'Yer: yaqin zarba', d: 'Nishonga yaqin borib <b>F</b> bosing', m: 'Nishonga yaqin borib <b>ZARBA</b> ni bosing' },
  { id: 'N', el: 'earth', t: 'Yer: zilzila', d: '<b>N</b> bosing: atrofdagi hamma raqibga tegadi', m: '<b>PORTLA</b> ni bosing: atrofdagi hamma raqibga tegadi' },
  { id: 'H', el: 'air', t: 'Shamol: hamla', d: '<b>H</b> bosing: raqib ustiga sakrab hujum qilasiz', m: '<b>HAMLA</b> ni bosing: raqib ustiga sakrab hujum qilasiz' },
  { id: 'swap', t: 'Unsurni almashtirish', d: '<b>1 2 3 4</b> tugmalaridan birini bosing', m: 'Pastdagi unsur belgilaridan birini bosing', say: 'Jangda bitta unsur bilan boshlaysiz, ikkinchisini yengilgan raqibdan olasiz' },
  { id: 'loot', t: 'Narsalar', d: 'Uchta narsani yig‘ing: salomatlik, zirh va tajriba', need: 3, say: 'Ustidan yurib o‘tsangiz, o‘zi olinadi' },
  { id: 'mon', t: 'Maxluqlar', d: 'Bo‘rilar va o‘rgimchakni yenging', need: 3, kinds: ['wolf', 'wolf', 'spider'], say: 'Maxluqlar tajriba beradi, tajriba darajangizni oshiradi' },
  { id: 'mon', t: 'Katta maxluqlar', d: 'Tosh dev va ajdarni yenging', need: 2, kinds: ['golem', 'wyvern'], say: 'Tosh dev sekin, lekin zarbasi kuchli. Ajdar tepadan hujum qiladi' },
  { id: 'kill', t: '10 ta raqib', d: '10 ta raqibni yenging, keyin Avatar ochiladi', need: 10, say: 'Hamma usulni sinab ko‘ring' },
  { id: 'R', t: 'Avatar', d: '<b>R</b> bosing!', m: '<b>AVATAR</b> ni bosing!', say: 'Avatar to‘rttala unsurni birga ishlatadi' },
  { id: 'av', t: 'Avatar kuchi', d: 'Avatar bo‘lib yana 5 ta raqibni yenging', need: 5, say: 'Oddiy jangda Avatar birinchi otishdan keyin 1 daqiqa turadi' },
];
