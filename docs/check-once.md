# בודקים פעם אחת, ומעלים על סמך זה

כלל של הבעלים לכל הפרויקטים: אותו קוד לא נבדק פעמיים. commit עובר את הבדיקות פעם אחת, והכניסה ל-`main` וההעלאה נשענות על התוצאה.

## איך זה עובד

1. דוחפים לענף. כל הבדיקות רצות.
2. כשהכול ירוק, `main` מתקדם **לאותו commit בדיוק** (fast-forward). commit של מיזוג הוא commit חדש, והוא נבדק מחדש.
3. הריצה על `main` רואה שה-commit כבר עבר, ומסתיימת תוך שניות.
4. ההעלאה רואה אותו דבר, והולכת ישר לבנייה, לחתימה ולשליחה.

הצעד הראשון בכל ריצה, `plan`, מחליט מה לבדוק. הצעד הראשון בהעלאה, `confirm`, עובר על כל העבודות ומסרב אם משהו לא עבר.

## מה נבדק, ומתי

| מה השתנה מאז commit שעבר | מה רץ |
| --- | --- |
| כלום, זה אותו commit | כלום |
| רק מילים: ספקים, יומן, רעיונות, מדריכים | `check` |
| רק קובץ של בדיקה | `check`, והעבודות שמריצות אותו |
| כל דבר אחר, או משהו שלא מוכר | הכול |
| GitHub לא ענה | הכול |

הכללים שלא זזים:

- הוכחה היא ריצה שהצליחה של אותו קובץ הרצה, על אותו commit, באותו מאגר. לא זיכרון, לא הודעה ולא תווית.
- ההשוואה היא ל-commit האחרון **שעבר**, ולא לקודם. מה שבא עם commit שנפל נבדק גם הוא.
- הרשימה אומרת מה מותר לקצר. כל השאר נבדק במלואו.
- פותחים ובודקים את מה שבאמת יוצא, ולא גרסה דומה לו. גרסת פיתוח לא עוברת כיווץ וחתימה, ולכן היא יכולה להיפתח כשגרסת החנות נופלת.
- לא דוחפים סיבוב נוסף בזמן שהעלאה מחכה למכונה פנויה, כי הוא תופס אותה לפניה.
- בדיקה נפלה? קוראים קודם למה. אם זו רק מכונה איטית, מריצים שוב רק אותה, על אותו commit (`Re-run failed jobs`). אם זה אמיתי, מתקנים. לא מדלגים ולא מחלישים.
- רוצים לבדוק הכול שוב? מריצים ביד עם סימון ב-`again`.

## איך לוקחים את זה למאגר אחר

1. מעתיקים את `ci/plan.py` ואת `ci/test_plan.py`. הם צריכים רק Python, בלי חבילות.
2. בראש `ci/plan.py` מתאימים: `WORKFLOW` (שם קובץ ההרצה), `BASE` (העבודה שרצה תמיד), `WORDS` (מה לא מגיע למוצר), ו-`UNIT` ו-`BROWSER` (איפה הבדיקות).
3. בקובץ ההרצה מוסיפים את העבודה `plan`:

   ```yaml
   plan:
     runs-on: ubuntu-24.04
     permissions: { contents: read, actions: read }
     outputs:
       run: ${{ steps.plan.outputs.run }}
       proof: ${{ steps.plan.outputs.proof }}
     steps:
       - uses: actions/checkout@v7
         with: { fetch-depth: 0 }
       - id: plan
         run: python3 ci/plan.py plan
         env: { GITHUB_TOKEN: "${{ github.token }}", AGAIN: "${{ inputs.again }}" }
   ```

4. לכל עבודה של בדיקה מוסיפים שתי שורות:

   ```yaml
   needs: plan
   if: contains(fromJSON(needs.plan.outputs.run), 'check')
   ```

5. ההעלאה תלויה ב-`plan` ובכל הבדיקות, ומתחילה ב-`confirm`:

   ```yaml
   release:
     needs: [plan, check, test]
     if: >-
       !cancelled() && needs.plan.result == 'success' && github.ref == 'refs/heads/main' &&
       !contains(needs.*.result, 'failure') && !contains(needs.*.result, 'cancelled')
     steps:
       - uses: actions/checkout@v7
       - run: python3 ci/plan.py confirm
         env: { NEEDS: "${{ toJSON(needs) }}" }
   ```

6. מריצים את `ci/test_plan.py` בתוך `BASE`. הוא בודק שכל עבודה מחכה ל-`plan` ושההעלאה מחכה לכולן, אז עבודה חדשה לא תישכח.
