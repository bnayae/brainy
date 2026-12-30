# המודל של רחוב הגגות

הקוד כאן בונה את הרחוב מאותם חלקים של העיצוב שאושר (`design/2026-12-29-first-screens/city`), צובע עליו את האור מראש ושומר קבצים קלים ב-`packages/world/assets/`. המשחק טוען רק אותם. הכול מקורי.

- `street.py`: הרחוב. נשאר רק מה שרואים מהמקומות שהמצלמה מגיעה אליהם.
- `pictures/byebored.webp`: הגרפיטי של שם האפליקציה. `street.py` מצייר ממנו על הקיר.
- `character.mjs`: מקל דמות מוכנה למשחק. הדמויות עצמן לא נבנות כאן: כל אחת היא קובץ `.glb` עם שלד משותף, ב-`packages/world/assets/characters/`.
- `court.py`: מוציא מהמפות של הרצפה את הקצוות של הצבע ואת הקווים. המשחק מצייר אותם בעצמו מ-`src/street/rooftops/court.json`, ולכן הם חדים גם ממש ליד המצלמה.
- `gate.py`: השער שמוביל למשחק אחר, צבוע באור של אותו רחוב. מה שזז בו, הבמה שמאחורי הפתח, האלומות והאריחים של השלט, מצויר במשחק (`src/street/gate.ts`).
- `hoop.py`: הקווים על לוח הסל.
- `pack.py`: האריזה. גם הסקיצה מצוירת כאן, מאותם פאות: קווים על הקצוות וקווקוו בצל.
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
