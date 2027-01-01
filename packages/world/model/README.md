# המודל של רחוב הגגות

## האזור המצויר: המראה הריאליסטי

`area.mjs` לוקח אזור מצויר של העולם, כמו שתיקיית העיצוב `design/2026-12-30-painted` שומרת אותו, ומכין ממנו את מה שהמשחק טוען: `assets/geometry/`. הוא מסתכל מכל מקום שהמצלמה של המשחק מגיעה אליו, ומשאיר רק מה שנראה משם. למעלה בקובץ כתוב מה כל משחק לוקח מהאזור שלו: מה יורד, מה זז, ומאיפה מסתכלים.

```bash
CHROMIUM_PATH=... node packages/world/model/area.mjs geometry <התיקייה עם area.json, area.bin והציורים>
```

את האור, הצללים והרצפה מצייר המשחק עצמו: `src/street/place/`. את הגגות והפסלים הוא בונה לכל משימה מחדש, בצבע מאותם ציורים: `src/street/looks/cover.ts`.

## הרחוב המודפס: הסקיצה, והשער

הקוד כאן בונה את הרחוב מאותם חלקים של העיצוב שאושר (`design/2026-12-29-first-screens/city`), צובע עליו את האור מראש ושומר קבצים קלים ב-`packages/world/assets/`. המשחק טוען רק אותם. הכול מקורי.

- `street.py`: הרחוב. נשאר רק מה שרואים מהמקומות שהמצלמה מגיעה אליהם.
- `pictures/byebored.webp`: הגרפיטי של שם האפליקציה. `street.py` מצייר ממנו על הקיר.
- `character.mjs`: מקל דמות מוכנה למשחק. הדמויות עצמן לא נבנות כאן: כל אחת היא קובץ `.glb` עם שלד משותף, ב-`packages/world/assets/characters/`.
- `decoder-sweater.mjs`: יישר פעם אחת את הסווטשירט של המפענחת על הגוף: הכתפיים, השרוולים והצבע שלהם. רץ על הקובץ הקל. אם בונים אותה מחדש מהמקור, מריצים אותו שוב אחרי `character.mjs`.
- `court.py`: מוציא מהמפות של הרצפה את הקצוות של הצבע ואת הקווים. המשחק מצייר אותם בעצמו מ-`src/street/rooftops/court.json`, ולכן הם חדים גם ממש ליד המצלמה.
- `gate.py`: השער שמוביל למשחק אחר, צבוע באור של אותו רחוב. מה שזז בו, הבמה שמאחורי הפתח, האלומות והאריחים של השלט, מצויר במשחק (`src/street/gate.ts`).
- `hoop.py`: הקווים על לוח הסל.
- `pack.py`: האריזה. המפות הצבועות של הרחוב (`city-*`) כבר לא בשימוש, חוץ מ-`city-gate`, ולא נשמרות ב-`assets/`. גם הסקיצה מצוירת כאן, מאותם פאות: קווים על הקצוות וקווקוו בצל.
- הגגות והפסלים לא כאן. הם משתנים בכל משימה, ולכן המשחק בונה אותם מהזוויות עצמן.

לבנות מחדש, על Linux, עם הכלים שב-README של תיקיית העיצוב. לוקח בערך שעה:

```bash
cd design/2026-12-29-first-screens && npm install --no-package-lock && cd city
# רק שני הצעדים הראשונים של draw.sh: הגופנים ל-fonts/ והגרפיטי ל-tex/
cd ../../../packages/world/model
python3 street.py mesh && python3 street.py out && python3 street.py leaves
python3 street.py bake near 4096 16
python3 street.py bake ground 4096 16
python3 street.py bake far 2048 24
python3 street.py bake decal 2048 24
python3 street.py sky
python3 gate.py mesh && python3 gate.py bake && python3 gate.py shade with && python3 gate.py shade without
python3 pack.py && python3 pack.py gate && python3 court.py && python3 hoop.py
```

## במת הרוק

- `stage.py`: הבמה, הכלים, הפרוג'קטורים והכיכר, לפי הציור המאושר. מה שזז (ריבועי האור, הקרניים, צינורות האור, הניצוצות) מצויר במשחק עצמו: `packages/world/src/yard/`.
- `pack_stage.py`: האריזה אל `assets/stage/`. האור של המופע נשמר בנפרד, שלוש קבוצות של פנסים בשלושת הצבעים של תמונה אחת.
- `crowd.ts`: מצייר את הקהל מהדמויות שלנו, מאחור.

```bash
python3 stage.py mesh && python3 stage.py sky 3072 40
python3 stage.py bake near house 4096 28 && python3 stage.py bake ground house 2048 28
for l in left right back shade; do python3 stage.py bake near $l 2048 24; python3 stage.py bake ground $l 1024 20; done
python3 pack_stage.py
```

## הפרה של השדות

`cow/`: הפרה בנויה ממספרים, בלי קובץ מבחוץ. הצורה היא שדות מרחק (`cow.py`, `sdf.py`), והיא נצבעת בקוד (`bake.js`). מה שהיא עושה בכל שנייה כתוב במשחק עצמו: `packages/world/src/cow/act.ts`.

- `rig.py`: הצורה במנוחה, ואיזה פרק מחזיק כל נקודה.
- `low.py`: מקל מ-220 אלף משולשים ל-11 אלף, ופורש אותה על תמונה אחת. ספריות: `fast-simplification` ו-`xatlas`, שתיהן ברישיון MIT.
- `bake.mjs`: צובע את הפרווה לתמונה, בדפדפן בלי מסך.
- `pack.py`: אורז ל-`assets/cow/`: הצורה 168 KB, והצבע 178 KB.

```bash
mkdir /tmp/cow && cd /tmp/cow && M=<הריפו>/packages/world/model/cow
python3 $M/rig.py round r-round
python3 $M/low.py r-round 4096
CHROMIUM_PATH=... node $M/bake.mjs 4096
python3 $M/pack.py <הריפו>/packages/world/assets/cow/cow 1280 82
```

## היכל השלדים

`body/`: כל מה שעומד בהיכל השלדים. העצמות, הלב והמוח אמיתיים, ממקור אנטומי פתוח. הקירות, הגג וה-DNA בנויים בקוד.

- `sources.mjs`: מוציא את הצורות מהחבילה `abussola-med-models` 1.2.0 מ-npm ‏(BodyParts3D, ‏CC BY 4.0).
- `anatomy.py`: מעמיד את השלדים בתנוחות, בונה את עטלף הפירות מאותן עצמות לפי המידות שפורסמו, ומקל הכול. הוא גם רושם בכל נקודה לאיזו מחמש העצמות של המשימה היא שייכת. את הכלב הוא לוקח מהתיקייה `suite` של `dm_control` 1.0.54 מ-PyPI ‏(Apache 2.0).
- `plate.py`: הלוח האנטומי שברצפה, ואיזו עצם יש בכל נקודה שלו.
- `textures.py`: האבנים של הקירות, מהציורים ומהנפחייה.
- `hall.py`: ההיכל עצמו, והאור של הערב. Blender ‏(`bpy` 5.3.1, רק במחשב שבונה) מחשב את האור פעם אחת לכל נקודה. את השמש הוא משאיר למשחק, שמטיל ממנה צל אמיתי.
- `hall.mjs`: איפה הולכים, התא הלבן, והאריזה (`pack.mjs`, ‏`forms.mjs`). מה שזז נמצא ב-`src/town/body/`.
- `boards.py`, `gate.mjs`: הקרשים שמעל שני השערים, והשער בגן החי. אחרי `town.mjs` מריצים את `gate.mjs` שוב.

ספריות: numpy, scipy, pillow ו-`fast-simplification`, כולן ברישיון חופשי. את שני הקבצים `.bin` אורזים בסוף שוב עם `zopfli`, והם קטנים בעוד 5%.

```bash
node packages/world/model/body/sources.mjs <החבילה> /tmp/src
python3 packages/world/model/body/anatomy.py /tmp/src <suite> /tmp/shapes
python3 packages/world/model/body/plate.py /tmp/src <suite> /tmp/shapes
python3 packages/world/model/body/textures.py /tmp/shapes /tmp/textures
<python עם bpy> packages/world/model/body/hall.py /tmp/shapes /tmp/textures 160
node packages/world/model/body/hall.mjs /tmp/shapes
python3 packages/world/model/body/boards.py
node packages/world/model/body/gate.mjs
```

## חצר הגיר

- `yard.py`: מה שמצויר בגיר על הרצפה, והשמיים.
- `yard.mjs`: איפה הולכים, האור שלפני כל דלת והאריזה. את הדלתות, את השמות ואת התרגילים מצייר המשחק, ב-`src/town/math/` וב-`src/ways/chalk.ts`. איפה כל דלת עומדת כתוב ב-`src/ways/spots.ts`.

## החפצים של רחוב השפות

`things/`: מודל תלת ממדי לכל מילה בדוכן, בערך 17 ק"ב לאחד. חלק עוצב כאן, במספרים ובצבעים (`made.py`, `made2.py`), והשאר מהספרייה החופשית Objaverse, רק ברישיון CC BY 4.0. כולם עוברים אותו עיבוד (`things.py`): מעט משולשים, ציור אחד של 256 נקודות, אור מלפנים וצל מאחור. לכן הם נראים מאותו עולם.

- `shelves.json`: המדפים והסדר של המילים. מה שכבר במשחק כתוב ב-`src/town/words/en.json` ו-`pack.ts`.
- `sources.json`: איזה חפץ בא מהספרייה, מי עשה אותו ובאיזה רישיון. מדף שנכנס למשחק מוסיף שורות ל-`apps/web/src/about/things.json`.
- `picks.py`: איך כל חפץ מהספרייה מסתובב, וכמה משולשים מותר לו.
- לא לוקחים מותג, דמות מוכרת או כתב. מה שיש בו כאלה מעצבים כאן מחדש.

```bash
pip install numpy scipy pillow trimesh xatlas fast-simplification embreex networkx
export CHROMIUM_PATH=... THINGS=/tmp/things
node packages/world/model/things/page.mjs fetch food
python3 packages/world/model/things/make.py food
node packages/world/model/things/page.mjs sheet food /tmp/food.png
```

מדף חדש במשחק: המילים ב-`en.json` עם הצליל של כל אחת, הקול עם `tools/words/say.py`, שורה ב-`pack.ts`, ב-`models.ts` וב-`voice.ts`, והקרדיטים. הבדיקות אומרות מה חסר.

## השיחה ברחוב השפות

`moods.mjs` מצלם כל דמות בחמישה מצבי רוח, לעיגולים של השיחה: `node packages/world/model/moods.mjs`, או רק דמות אחת לפי השם שלה. מריצים שוב כשדמות נוספה או השתנתה. הקולות והפה הם של `tools/words/talk.py`, והמשפטים ב-`src/town/words/talks.ts`.
