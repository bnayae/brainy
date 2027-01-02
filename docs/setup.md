# חשבונות וחיבורים

כל שלב כאן נעשה פעם אחת. מה שמתחיל ב-**בעלים** דורש את מי שמחזיק את החשבון. מפתחות סודיים לא נכנסים לריפו, לשיחה או ליומן.

## 1. GitHub

- הריפו הוא https://github.com/bnayae/brainy, פתוח לציבור. הענף הראשי הוא `main`.
- **בעלים:** לתת גישה לריפו לכל כלי שכותב אליו: ‏Claude, ‏Codex (כשעובדים איתו בענן) ו-Vercel. מי שעוד עובד על הפרויקט מצטרף כ-collaborator.
- **בעלים:** הגנה על `main`: ‏Settings, ואז Rules, ואז New branch ruleset, עם הבדיקות `check`, ‏`play-through`, ‏`play-street` בשלושת הגדלים, ‏`play-stage` ו-`play-menu` בשלושת הגדלים, ‏`play-fields`, ‏`play-mosaic` ו-`android` כחובה.

## 2. האתר ב-Vercel

נעשה ב-2027-01-02: https://byebored.vercel.app, פרויקט בשם `byebored` בתוכנית החינמית.

- הפרויקט נוצר מהריפו עם ההגדרה Other. שאר ההגדרות נמצאות ב-`vercel.json`. ל-Vercel יש גישה לריפו הזה ב-GitHub, והבעלים יכול להסיר אותה שם.
- התוכנית החינמית של Vercel מיועדת לשימוש אישי ולא מסחרי.
- רק `main` עולה. הוא מגיע רק ל-commit שעבר את הבדיקות, ולכן ב-Vercel רק בונים. ענפים אחרים לא נבנים שם (`git.deploymentEnabled`).
- אחרי שהאתר עולה מריצים ב-GitHub את `Site` עם הכתובת שלו. הוא פותח כל מקום וכל משחק, בטלפון ובמחשב.
- הספק: `specs/2027-01-02-0613-website.md`.

## 3. Supabase

כל מה ששייך ל-brainy נמצא בסכמות `brainy` ו-`brainy_private`, כך שהוא יכול לשבת בפרויקט משלו או לצד דברים אחרים.

1. בוחרים פרויקט. לפני שהאתר נפתח לציבור מוודאים שהמפתח הציבורי של הפרויקט לא פותח שום דבר שאינו של brainy.
2. מריצים את הקבצים שב-`supabase/migrations/` לפי הסדר, ובודקים את המלצות האבטחה של Supabase.
3. שמים את שני הערכים הציבוריים ב-`apps/web/.env.production`: ‏`VITE_SUPABASE_URL` ו-`VITE_SUPABASE_PUBLISHABLE_KEY`. האתר והאפליקציה לוקחים אותם משם.
4. ב-Data API settings, תחת Exposed schemas: ‏`brainy` בלבד.
5. ב-Authentication:
   - Allow anonymous sign-ins: פועל.
   - **בעלים:** Google: פועל, עם מזהה וסוד מ-Google Cloud. הסוד נכנס רק ל-Supabase.
   - Site URL: כתובת האתר. ב-Redirect URLs גם כתובות התצוגה המקדימה.
   - הגבלת קצב לכניסה אנונימית: פועלת, כי האתר פתוח לכולם.
6. ב-Realtime Settings: ‏Allow public access כבוי. כך רק מי שנמצא בחדר שומע אותו.
7. אדמין ראשון, אחרי שהוא נכנס פעם אחת לאתר. מריצים ב-SQL Editor עם המזהה שלו מ-Authentication:

```sql
insert into brainy_private.admins (user_id) values ('<user id>');
```

### תיבת הפתקים

כבר חיה בפרויקט "brainy", לפני כל השאר. `20270101210146_notes.sql` עומד לבדו ולא צריך את הקבצים שלפניו. הקובץ `20261228134500_foundation.sql` עוד לא הורץ, והוא יכול לרוץ אחריו.

- הפונקציה `notes` עולה מ-`supabase/functions/notes`, עם `verify_jwt` כבוי כמו ב-`supabase/config.toml`. אחרי שינוי בה מעלים אותה לפני הקוד שצריך אותה.
- הכתובת שלה היא `VITE_NOTES_URL` ב-`apps/web/.env.production`. כשהיא ריקה אין "כותבים לנו" בדף האודות.
- פרויקט חינמי נעצר אחרי שבוע בלי שימוש. פתקים שנכתבו בזמן הזה מחכים בטלפון עד 30 יום. הקריאה השבועית שומרת אותו ער.

### לוח המשאלות

**עוד לא חי.** הקובץ `20270101215500_wishes.sql` והפונקציה `wishes` עולים רק אחרי אישור של הבעלים, ולפני הגרסה שצריכה אותם. הוא בא אחרי הקובץ של התיבה.

- הפונקציה `wishes` עולה מ-`supabase/functions/wishes`, עם `verify_jwt` כבוי.
- הכתובת היא `VITE_WISHES_URL` ב-`apps/web/.env.production`. כשהיא ריקה, כשהפונקציה לא עונה או כשיש פחות משמונה משאלות מאושרות, אין בדף האודות שום זכר ללוח.
- איך משאלה עולה ללוח: `docs/notes.md`.

## 4. Google Play

הצעדים נמצאים ב-[release.md](release.md).

## 5. כלי הפיתוח

- **Claude Code ו-Claude Duet:** אין מה להגדיר. `CLAUDE.md` מייבא את `AGENTS.md`, ו-`.claude/settings.json` מציג את המצב בתחילת סשן.
- **Codex על המחשב:** מאשרים את הפרויקט כשהוא שואל, ואז `/hooks` כדי לאשר את הצגת המצב. גם בלי האישור הכללים נטענים.
- **Codex דרך ChatGPT:** יוצרים סביבה לריפו, בוחרים Node 24, וסקריפט ההכנה הוא `npm ci`.
