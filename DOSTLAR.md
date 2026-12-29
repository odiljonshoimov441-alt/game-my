# Do'stlar bilan o'ynash

Eng ishonchli yo'l: ikkalangiz ham o'yin **saytini** oching (Chrome yoki Edge). Eski fayl bilan yangi sayt bir-birini topmaydi.

## Saytni joylash (bir marta)
1. WebStorm'da hamma o'zgarishni commit qilib, push qiling.
2. Cloudflare loyihasida "Build command" bo'sh qoladi, "Deploy command" `npx wrangler deploy`.
3. Deploy tugagach manzil chiqadi, oxiri `workers.dev` bo'ladi. O'yin shu manzilda.

Shundan keyin har push'da sayt o'zi yangilanadi.

## Onlayn o'ynash
Rejimni tanlab, "ONLAYN O'YNASH"ni bosing. O'yin shu rejimni kutayotgan boshqa odamlar bilan sizni birlashtiradi: 8 kishigacha, to'lqinda 4, "1 ga 1"da 2. O'yin 1 daqiqagacha odam kutadi, keyin qolgan joylarga kuchli botlar kiradi. Kutgingiz kelmasa, "Kutmasdan boshlash"ni bosing: topilgan odamlar bilan jang darhol boshlanadi.

## Lobbi kodi
1. "Lobbi ochish va kod olish"ni bosing. 6 belgili kod chiqadi.
2. Kodni yoki "Taklif matni"ni do'stingizga yuboring. Matndagi havolani ochsa, o'zi lobbingizga kiradi.
3. Yoki do'stingiz kodni yozib, "Kirish"ni bosadi.
4. Rejimni guruh boshlig'i tanlaydi va o'yinni boshlaydi. 4 kishigacha, "1 ga 1"da aynan 2 kishi.

Chat: Enter. Mikrofon: V. Joyni belgilash: G. Harakatlar: T. Yaqin jang usullari: F, H, N. Hamma tugmalar ro'yxati: K. Ovozni o'chirish: L.

## Eski hisobga qaytish
- Profil ichida "Hisob kaliti" bor. Uni saqlab qo'ying. Boshqa kompyuterda shu kalitni yozib, "Hisobni ochish"ni bosasiz.
- Kalitni hech kimga bermang: kim bilsa, hisobingizga kira oladi.
- Google yoqilgandan keyin kalit o'rniga Google bilan kirish mumkin.

## Hisobdan chiqish
Profil oynasida "Hisobdan chiqish"ni bosing. Avval kalitdan nusxa oling: Google ulanmagan bo'lsa, hisobga faqat shu kalit bilan qaytasiz.

## Google'ni yoqish
1. https://console.cloud.google.com da loyiha oching va "OAuth client ID" yarating, turi "Web application".
2. "Authorized JavaScript origins" ga `https://uzzheroesbattle.uzzheroes-battle.workers.dev` deb yozing, oxirida / belgisi bo'lmasin.
3. Olingan Client ID ni `wrangler.jsonc` dagi `GOOGLE_ID` qo'shtirnog'i ichiga yozing va push qiling.

Client ID maxfiy emas. "Client secret" kerak emas, uni hech kimga bermang.

## Workspace
Menyuda "Workspace"ni bosing. U yerda hamma uchun ochilgan xaritalar turadi, "O'zim yarataman" esa yangi xarita ochadi. Har bir o'yinchi 10 tagacha xarita saqlay oladi. Yaratuvchi istalgan xaritani o'chira oladi.

## Yaratuvchi bo'limi
1. O'yin boshida nik so'ralganda nik o'rniga yaratuvchi kodini yozing. Nikingiz bor bo'lsa, Profil ichidagi nik joyiga yozasiz.
2. Keyin nik so'raladi. `shoimovvv` deb yozing. "Siz yaratuvchi bo'limidasiz" degan oyna ochiladi.
3. Lobbida yuqorida "Yaratuvchi" tugmasi paydo bo'ladi. U yerda workspace, xaritalaringiz va hamma uchun o'yin sozlamalari bor.
4. Workspace'da narsani tanlab, yerga bosasiz. "Hammaga ko'rinsin"ni belgilab "Saqlash"ni bossangiz, xarita "Workspace" oynasida hammaga chiqadi.
5. Jangda R istagan payt Avatar qiladi, B esa yaratuvchi kuchlarini ochadi.

6. Yaratuvchi darajasi doim 99. Har jangda to'rttala unsur (1 2 3 4) va hamma kuch ochiq, yutuqlar ham to'liq.

7. "Fon va so'zlar": o'yin nomi, kirish oynasi va menyu foni, pastki yozuv, maslahatlar va qahramonlar ismini o'zgartirasiz. O'z rasmingizni ham qo'ysa bo'ladi (JPG yoki PNG).

Kodni hech kimga bermang va GitHub'ga yozmang. Kodni bilgan odam ham yaratuvchi bo'la oladi.

## Ulanmasa
- Lobbi oynasida "Onlayn" yozuvi turganini tekshiring.
- Ikkalangiz ham sahifani yangilang (Ctrl+F5).

## Yangi manzil va ko'chirish
O'yinning asosiy manzili: https://uzzheroesbattle.uzzheroes-battle.workers.dev
1. Push qiling va ikkala manzil yangilanishini kuting.
2. Yangi manzilda yaratuvchi bo'limini oching, "Eski manzildan ko'chirish" ichida "Ko'chirishni boshlash"ni bosing. Hisoblar, tarix, xaritalar va qoralamalar nusxalanadi, eski manzilda hech narsa o'chmaydi.
3. Eski manzilga kirgan o'yinchiga "O'yin yangi manzilga ko'chdi" oynasi chiqadi. Tugmani bossa, hisobi bilan birga o'tadi.
Cloudflare'dagi `game-my` va `uzzheroesbattle` loyihalarini o'chirmang va nomini o'zgartirmang: baza ularning ichida.

## Rank
Bronza, Kumush, Oltin, Platina, Olmos, Toj va Afsona. Yaxshi o'rin, g'alaba va yengilgan raqiblar ochko beradi, yomon natija kamaytiradi. Kubok tugmasi reytingni ochadi. Erkin sayr va o'z xaritangizdagi o'yin rankga ta'sir qilmaydi.

## Yiqilgan sherik
Jamoadoshingiz yiqilsa, yoniga borib F ni bosib turing. O'zingiz jangdan chiqsangiz, sherigingizni tomosha qilasiz, sichqoncha tugmasi boshqa sherikka o'tkazadi.
