# Do'stlar bilan o'ynash

Ikkalangizda o'yinning bir xil, yangi nusxasi bo'lishi kerak (fayl yoki havola). Chrome yoki Edge, internet kerak.

## Lobbi kodi (eng oson)
1. Siz "Lobbi ochish"ni bosing. 6 belgili kod chiqadi.
2. Kodni do'stingizga yuboring (Telegram va hokazo).
3. Do'stingiz "Lobbi kodi" joyiga yozib, "Kirish"ni bosadi. U lobbingizda yoningizda turadi.
4. "Katta zona" yoki "1v1"ni tanlab, o'yinni boshlang. 4 kishigacha, 1v1 da aynan 2 kishi.

## Do'stlar ro'yxati (UID)
Har o'yinchining o'z UID si bor. Do'stingiz UID sini "Do'st UID" joyiga yozib "Qo'shish"ni bosing, u "Qabul qilish"ni bosadi.
Keyin uni kodsiz, "Taklif" tugmasi bilan chaqirasiz.

Chat: Enter. Mikrofon: V. Joyni belgilash: G. Harakatlar: 5, 6, 7, 8.

## Ulanmasa
Kompyuterlar bir-biriga to'g'ridan-to'g'ri ulanadi. Bir-birini topish uchun bepul PeerJS xizmati ishlatiladi.
Ba'zi maktab, ish yoki mobil tarmoqlar bunga yo'l qo'ymasligi mumkin. Unda boshqa Wi-Fi yoki internetni sinab ko'ring.

## Google bilan kirish (hali yoqilmagan)
1. O'yin https manzilga joylanishi kerak. Oddiy fayldan ochilganda Google ishlamaydi.
2. https://console.cloud.google.com da loyiha oching, "OAuth client ID", turi "Web application" ni yarating.
3. "Authorized JavaScript origins" ga o'yin manzilini yozing.
4. Olingan Client ID ni shu papkada `google.txt` fayliga yozing va `node build.mjs` ni ishga tushiring.
Client ID maxfiy emas. "Client secret" kerak emas, uni hech kimga bermang.
