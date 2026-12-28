# Personajlarni Mixamo'dan olish

Mixamo prompt qabul qilmaydi. Ikki yo'l bor:

- **1-yo'l (oson).** mixamo.com saytida Characters bo'limini oching va nomini qidiring: `Olivia`, `Lola B Styperek`, `Ninja`, `Abe`.
- **2-yo'l (o'zingizniki).** Quyidagi promptni 3D yasaydigan AI ga bering (masalan Meshy yoki Tripo). Chiqqan modelni FBX yoki OBJ qilib yuklab oling, Mixamo'da **Upload Character** tugmasi bilan yuklang va nuqtalarni iyak, bilak, tirsak, tizza va chanoqqa qo'ying.

## Promptlar

**1. Shamol (Olivia), fayl nomi `air`**
> Full body game character, young athletic woman, air master. Long blonde braid, calm face, white sleeveless tunic with teal trim, long light teal scarf, leather belt, wrapped forearms, slim grey trousers, soft brown leather boots. Realistic proportions, realistic fabric and skin, PBR textures, A-pose, arms away from body, legs apart, empty hands, neutral expression, single mesh, no base, no background.

**2. Olov (Lola B Styperek), fayl nomi `fire`**
> Full body game character, fierce adult woman, fire warrior. Red hair tied in a high bun, black fitted armored jacket, burnt metal shoulder plates, glowing orange seams, dark red combat trousers, knee pads, fingerless gloves, heavy black boots. Realistic proportions, realistic leather and metal, PBR textures, A-pose, arms away from body, legs apart, empty hands, single mesh, no base, no background.

**3. Suv (Ninja), fayl nomi `water`**
> Full body game character, adult male ninja, water master. Dark navy hood and face mask, only the eyes visible, layered navy cloth outfit, bright blue sash belt, wrapped forearms and shins, split-toe boots, short sword fixed on the back. Realistic proportions, realistic cloth folds, PBR textures, A-pose, arms away from body, legs apart, empty hands, single mesh, no base, no background.

**4. Yer (hozirgi askar), fayl nomi `earth`**

Hozirgisi qoladi. Almashtirmoqchi bo'lsangiz:
> Full body game character, strong adult male soldier, earth master. Heavy sand colored stone-like armor plates over dark tactical clothes, closed helmet, thick gloves, heavy boots, dust and scratches. Realistic proportions, PBR textures, A-pose, arms away from body, legs apart, empty hands, single mesh, no base, no background.

**5. Avatar (Abe), fayl nomi `avatar`**
> Full body game character, wise powerful old man, master of four elements. Short grey hair and beard, long cream robe with dark red collar and hem, wide dark red belt, four small colored stones on the chest (red, blue, ochre, pale green), brown leather boots. Robe split at the front so the legs can run. Realistic proportions, realistic cloth and skin, PBR textures, A-pose, arms away from body, legs apart, empty hands, single mesh, no base, no background.

## Yuklab olish

| Nima | Format | Skin |
|---|---|---|
| Personaj | FBX Binary (.fbx) | With Skin |
| Animatsiya | FBX Binary (.fbx), 30 fps | Without Skin |

Yurish, yugurish va suzishda **In Place** katagini belgilang.

## Fayl nomlari

O'yin papkasida `models` papkasini oching va fayllarni shu nom bilan soling:

- Personaj: `fire.fbx`, `water.fbx`, `air.fbx`, `earth.fbx`, `avatar.fbx`
- Animatsiya (shart emas): `fire@idle.fbx`, `fire@walk.fbx`, `fire@run.fbx`, `fire@swim.fbx`, `fire@attack.fbx`, `fire@death.fbx`, `fire@jump.fbx`
- Maxluqlar: `golem.fbx`, `wolf.fbx`, `spider.fbx`, `wyvern.fbx`. Ularga o'z animatsiyasi kerak: `golem@walk.fbx`, `golem@attack.fbx`, `golem@death.fbx` va hokazo.

Keyin menga "fayllarni soldim" deb yozing. Men o'yinni qayta yig'ib, tekshirib beraman.
