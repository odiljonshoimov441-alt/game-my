# Do'stlar bilan o'ynash

Eng ishonchli yo'l: ikkalangiz ham o'yin **saytini** oching (Chrome yoki Edge). Eski fayl bilan yangi sayt bir-birini topmaydi.

## Saytni joylash (bir marta)
1. WebStorm'da hamma o'zgarishni commit qilib, push qiling.
2. Cloudflare loyihasida "Build command" bo'sh qoladi, "Deploy command" `npx wrangler deploy`.
3. Deploy tugagach manzil chiqadi, oxiri `workers.dev` bo'ladi. O'yin shu manzilda.

Shundan keyin har push'da sayt o'zi yangilanadi.

## Lobbi kodi
1. "Lobbi ochish va kod olish"ni bosing. 6 belgili kod chiqadi.
2. Kodni yoki "Taklif matni"ni do'stingizga yuboring. Matndagi havolani ochsa, o'zi lobbingizga kiradi.
3. Yoki do'stingiz kodni yozib, "Kirish"ni bosadi.
4. Rejimni guruh boshlig'i tanlaydi va o'yinni boshlaydi. 4 kishigacha, "1 ga 1"da aynan 2 kishi.

Chat: Enter. Mikrofon: V. Joyni belgilash: G. Harakatlar: T.

## Eski hisobga qaytish
- Profil ichida "Hisob kaliti" bor. Uni saqlab qo'ying. Boshqa kompyuterda shu kalitni yozib, "Hisobni ochish"ni bosasiz.
- Kalitni hech kimga bermang: kim bilsa, hisobingizga kira oladi.
- Google yoqilgandan keyin kalit o'rniga Google bilan kirish mumkin.

## Hisobdan chiqish
Profil oynasida "Hisobdan chiqish"ni bosing. Avval kalitdan nusxa oling: Google ulanmagan bo'lsa, hisobga faqat shu kalit bilan qaytasiz.

## Google'ni yoqish
1. https://console.cloud.google.com da loyiha oching va "OAuth client ID" yarating, turi "Web application".
2. "Authorized JavaScript origins" ga sayt manzilini yozing, oxirida / belgisi bo'lmasin.
3. Olingan Client ID ni `wrangler.jsonc` dagi `GOOGLE_ID` qo'shtirnog'i ichiga yozing va push qiling.

Client ID maxfiy emas. "Client secret" kerak emas, uni hech kimga bermang.

## Yaratuvchi bo'limi
1. O'yin boshida nik so'ralganda nik o'rniga yaratuvchi kodini yozing. Nikingiz bor bo'lsa, Profil ichidagi nik joyiga yozasiz.
2. Keyin nik so'raladi. `shoimovvv` deb yozing. "Siz yaratuvchi bo'limidasiz" degan oyna ochiladi.
3. Lobbida yuqorida "Yaratuvchi" tugmasi paydo bo'ladi. U yerda workspace, xaritalaringiz va hamma uchun o'yin sozlamalari bor.
4. Workspace'da narsani tanlab, yerga bosasiz. "Hammaga ko'rinsin"ni belgilab "Saqlash"ni bossangiz, xarita "Yaratilgan xaritalar" rejimida hammaga chiqadi.
5. Jangda R istagan payt Avatar qiladi, B esa yaratuvchi kuchlarini ochadi.

Kodni hech kimga bermang va GitHub'ga yozmang. Kodni bilgan odam ham yaratuvchi bo'la oladi.

## Ulanmasa
- Lobbi oynasida "Onlayn" yozuvi turganini tekshiring.
- Ikkalangiz ham sahifani yangilang (Ctrl+F5).
