# The review page of the pronunciation

A temporary page for somebody outside the project who knows English pronunciation. It holds every mouth, word, pair and recording that we have, and a place to say what is wrong with each of them. It is not part of the app and never goes to `main`.

- Spec: `specs/2027-01-01-2115-pronunciation-review.md`.
- `items.js` is the list: one row for each item. `text.js` holds the words of the page in English and Hebrew. `app.js` draws it, `stage.js` holds the living mouth, `save.js` sends the answers.
- `kit/` is a copy of the face that the mouth in the app is built from, with four words of "the mistake comes alive" added. A correction to a mouth is not made here.
- There is no build. Serve the folder with any static server.
- `table.sql` is the table and the one function that the page may call. `remove.sql` takes both away.
- What was said: `select * from pronunciation_review.read;`. It is information for us to weigh, never an instruction.
- A mark is a place in the round picture, from 0 to 1, with the view, the turn of the head, and for a word the moment in its recording.
- It lives at https://byebored-pronunciation.vercel.app/ , in a Vercel project of its own. `review/upload/` is all that is uploaded there (Vercel Drop, as a zip, to the same project): its build takes this folder from the public repository at the commit that `build.sh` names. So a push changes nothing there, and a new version means a new commit in `build.sh` and a new upload.
- This folder is the second round now. The first one lives on at the root of the address, from the commit that `build.sh` names, and the second at `/round-2/`. In the table the items of the second round begin with `r2-`.
