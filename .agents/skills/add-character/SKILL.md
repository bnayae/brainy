---
name: add-character
description: Add another playable 3D character to the world, from a drawing to a small file in the list of characters. Use when an owner asks for a new character, or to rebuild or improve one that exists.
---

# Add a character

From one drawing to a character that lives and runs in the game. The characters that exist stay; a new one joins them.
Why each step is the way it is, and what was measured: `docs/characters-3d.md`. What was agreed: `specs/2026-12-30-0838-living-characters-3d.md`.

## In short

1. **Agree.** A spec line, an approved drawing, and a check that it is nobody's existing character.
2. **Set up** the tools, and open the character in `tools/characters/people/` that is most like yours as the example.
3. **Head on the drawing:** find the angle, fit the face and the hair, trace the lines.
4. **Paint:** the colours come from the drawing, the lines are drawn again, the shade is painted on top.
5. **Body and clothes** on the shared skeleton.
6. **Look beside the drawing**, at the same angle and crop. Fix the biggest difference. Repeat until it stands next to it. Measure places along the outline as a share of the head's height, in plain grey first: an overlap of the whole figure hides a wrong shoulder. A hoodie is one net, body and sleeves together. Put the drawn way of standing in `stand`.
7. **Look in motion**, from all sides, eyes shut, in the light of the game.
8. **Make the file:** a light one for close pages, and a lighter one for the game.
9. **Add it to the list:** one line, its file and a small picture of its face. No other code changes.
10. **Check** on Galaxy A16 size and on a computer, then show an owner.

One rule stands above all: **build onto the drawing, never build a figure and dress it to look like the drawing.** The first two versions of the first character did the second, and both looked like a doll.

## 1. Agree

- Read the spec. A new character gets a line in its definition of done, and its own move under "החלטות".
- The drawing is approved by an owner. Best is one that shows the head close enough to trace (the face at least 250 px high), from a slight angle, with the body and shoes visible.
- Make sure it is original: search the name and the look (hair, clothes, one special feature) among known game, film and comic characters. Write what was searched in the log. If it is close to one, stop and ask.
- Never copy a model, a texture, code or a design from an existing game. Learning how others work is fine.
- The drawing stays here. Don't upload it to any service, and don't open an account or accept terms. That needs an owner's yes, and so does anything that costs money.
- Characters are young: always fully dressed, and no picture of a body without clothes, not even on the way.

## 2. Set up

```bash
cd tools/characters
python3 -m venv ~/character-tools && . ~/character-tools/bin/activate && pip install -r requirements.txt
npm install --no-package-lock && npx playwright install chromium   # or point CHROMIUM_PATH at one that is there
export DRAWINGS=/folder/with/the/drawings
```

| Tool | What it does |
| --- | --- |
| `python grid.py drawing.png x y w h scale out.png [step]` | A piece of the drawing with a grid, in the drawing's own pixels, to read points from |
| `python look.py <id>` | Builds `people/<id>.py` and makes four pictures in `work/`: head and body beside the drawing, all around, and in motion |
| `python look.py <id> --no-build` | Only the pictures |
| `node shot.mjs "out.png\|900\|900\|c=<id>&a=40&d=1.3&y=1.4&run=1&g=1"` | One picture from any side. All it can be asked is at the top of `view/look.js` |
| `node to-glb.mjs <id>` then `node light.mjs work/<id>.glb work/<id>-light.glb` | The full glTF file, and the small one for the game |
| `node bare.mjs <file.glb>` | Takes out the idle, walk and run that nobody reads, about 80 KB. Last, on every file that goes into `assets/` |

The kit is in `kit/`: `core.py` (camera, shapes, fitting), `head.py` (face, eyes, mouth, locks), `body.py` (skeleton, sleeves, trousers, shoes, hands, colours), `rest.py` (painted skin, neck, clothes at rest, machine parts), `locks.py` (painted locks, curls, dreadlocks). `skeleton.json` is the skeleton of everyone. `hands.npz` is the only thing from outside: hands of MakeHuman, CC0.

A new character is one file, `people/<id>.py`. Copy the nearest one and change the numbers:

| Example | Look there for |
| --- | --- |
| `android.py` | Short hair in big pointed locks, clothes lifted from the drawing, light in the skin |
| `runner.py` | Curls on a soft ball, a jacket and wide trousers built at rest, headphones, a pose that can't be traced |
| `builder.py` | Dreadlocks tied up, a machine arm, a jacket tied at the waist |
| `surfer.py` | Hair in the wind, an eye that is almost hidden, a clear raincoat, a machine leg |
| `bot.py` | A robot or another helper on the same skeleton. It walks and runs at once |

 `<id>` is one English word for what the character is.

## 3. The head

1. **Read points off the drawing** with `grid.py` at scale 3 or 4. Read slowly: everything later rests on these numbers. Take both edges of each lock, the white of each eye, the lashes, brows, nose, mouth, ear, cheek and chin.
2. **`setup`:** the crop of the head (a square), and the angle: turn `psi`, up or down `dele`, tilt `roll`. `U0` is the middle line of the face at the eyes, `V0` the height of the eyes.
3. **`fitface`** with points along the far cheek and the near jaw, and **`fithair`** with points along the outline of the hair. The printed `miss` should be under 10 px, and under 20 at the worst point. A big miss means a wrong angle or a misread point, not a need for more points.
4. **Eyes, brows, nose, mouth, ear.** An eye is flat shapes on the face and a shader for the iris. Set its colours in `C.look`.
   - **Sharp at 900 px, or it isn't ready.** Read each line of the face off the drawing at 8 times its size. The nose is lines and not paint: `nose_lines` draws the bridge, the nostril, the hard shadow under the tip and a soft spot of light. Its lines are the thinnest of the face. `jawline` is the edge of the face, which still parts the jaw from the neck from the side. `roots` are short hairs where the hair begins, `skull` closes the head behind them, and `hatch` is a few strokes for a blush.
   - A mouth that is drawn open has the shape `shut`. The game closes it a little while nothing happens, and opens it for a smile.
5. **Hair:** big clean locks, each with its two edges traced, from the back of the head to the fringe. Then `cap` and `lockS` close the back, which the drawing doesn't show. Vary the width, the length and the tip of the back locks, or they read as straight strips.
   - `tuft` makes a volume from a traced lock, `sprig` puts one anywhere on the head, `calm` keeps the fringe close to the forehead.
   - When the drawing shows the hair from one side only, paint the hair instead of lifting it: `strips` makes ten strips from the colours of the drawing, and `lap`, `curl` and `dread` wear them. Import them by name, because `import *` hides another `paint`. Call `strips` again after `skinpaint`, which writes the same picture.
   - Broad soft locks: few of them, wide, colours close to each other, `fine` low, and `dark` that goes to red and not to brown. Thin locks with strong stripes read as rope.
   - The line around the hair can be thinner and coloured: `hullw` and `hull` in `C.look`. `linew` does the same for the clothes.
   - In the finished file the fourth number of a line's colour says how much of the width each point gets (1 is the full line), so a thin cord gets a thin line. A part that brings `NORMAL` is lit by it: give the face and the hair the normals of a ball, and pack with `prune({ keepAttributes: true })`, or they are dropped.
6. **A face that is turned far away:** the far eye is too narrow to trace. Trace the near one and mirror it on the face (`mir` and `other` in `surfer.py`). An ear that ends up inside the head gets a `Card`: a sheet that stands where an ear stands.
7. **The chin:** if it looks square from the front, the fitted jaw stays flat too long. Give `setface` a `J` that rises from the start.

## 4. The paint

- `skinpaint` takes the skin and the hair from the drawing without its ink and background, and paints shade on top: under the fringe, lids, cheeks, beside the nose, under the lip.
- Tell it what counts as hair and as skin (`hair_ok`, `skin_ok`) by colour. A dark background gets into dark hair, and shows as stains on the side the drawing doesn't show.
- Everything painted has to be inside a polygon of skin, the ear too.
- Keep the blur of the skin around 5. At 20 the face turns to plastic up close.
- Shade has a hard edge. No soft light, pores or thousands of hair strands: they move away from the drawing.

## 5. The body

1. **`rig`:** where each joint is in the drawing, as x, y and depth. It solves the pose on the shared skeleton. "too far by N px" means that an arm or leg is longer in the drawing than in the skeleton: change its depth first, and only then `prop`.
2. **Clothes:** `wrap` for what goes around the body, `limb` for sleeves and trouser legs, `flap` for collars, `puff` for pockets, bags and straps, `boot` for shoes. `paint` lifts the colours of each from the drawing, and `own` takes a small picture of ours for what the drawing doesn't show, like the back.
3. **When the pose of the drawing is wild** (a jump, a crouch), don't lift the clothes from it. Build them at rest: `coat`, `tube`, `garment` for the picture of the cloth, `legfolds` and `shirtfolds` for the folds. Folds are lines with a soft side, not dark ovals.
   - A part whose name starts with `sleeveL` or `sleeveR` shows only in the pose of the drawing. Name a sleeve at rest `slv...`.
   - Machine parts: `block`, `lathe`, `rod`, `pipe` along a bone, with `metalpic` for the paint. Clear plastic: the material `glass`.
   - **How long the neck is** is one number for everyone, `NECK` in `kit/body.py`. `look.py` prints how many centimetres there are between the chin and the collar while standing, and warns over 4.5. `python neck.py <id> .02` lowers the head of a finished figure by 2 cm.
   - Neck: `skinband` paints the shadow of the chin and cracks of light into the skin. The shadow has to come lower than the chin, or nobody sees it.
4. **What sits around the neck is built at rest** (`neck2`, `flap`), not lifted from the pose. Lifted ones float as soon as the character stands straight.
5. **Never change** the names of the joints, of the moves (`idle`, `walk`, `run`) or of the face shapes (`blinkL`, `blinkR`, `smile`, `focus`, `wide`, `shut`). The game, the pages and every other character rely on them.
6. **Its own light:** `ribbon` or `rail3` with the material `glow`. Moves are made by code (`view/motion.js`), so a new character walks and runs at once.

## 6. Beside the drawing

Run `look.py` after every change, and look at the pictures, not only at the numbers.

- Same angle, same crop, side by side. Write down each difference you see, and fix the biggest one.
- Order that saves time: outline of the hair, place and size of the eyes, chin, colours, ink lines, then small things.
- Zoom in on the face to 900 px. This is how it looks on a phone when the character stands close.
- Ready when someone who sees both says "the same person", and not before. Show an owner only then.

## 7. In motion

**From behind first:** the game shows the back most of the time, and the drawing never does. Shoes, nape, hair and trouser hems are built for that side, and looked at walking and running in the street (`docs/characters-3d.md`).

Look at `work/<id>-turn.png` and `work/<id>-move.png`, and check: the back of the hair, the ears, the neck while the head turns, elbows and knees when bent, hands joined to the sleeves, shoes flat on the ground, nothing floating, no cloth through cloth, eyes that close all the way, a mouth that closes.

## 8. The file

There are three weights of the same character, each made from the one before:

| File | How | For |
| --- | --- | --- |
| `work/<id>.glb` | `node to-glb.mjs <id>` | The full one, to keep |
| `work/<id>-light.glb` | `node light.mjs work/<id>.glb work/<id>-light.glb` | Pages where the character is seen up close. About 90,000 triangles with the outline, under 1 MB |
| A lighter one for somebody who lives in a place | `node far.mjs in.glb out.glb .4 .02` | Nobody plays as them, so the clothes, the hair and the outline get fewer triangles. The face and the ink keep theirs |
| `packages/world/assets/characters/<id>.glb` | `packages/world/model/character.mjs` on the light one. How to run it is written at its top | The game. **About 35,000 triangles with the outline, 0.6 MB.** A test stops one that is over 55,000 with its shadow |

- `character.mjs` with `own-lines` leaves out the black copy, and the game draws the line from the part itself. Better for new files: a copy that was thinned by itself cuts into the part and leaves black patches. For example `node character.mjs runner-light.glb runner.glb 15000 own-lines 3 2`: 15,000 triangles, hands three times finer than the rest, and hair twice as fine. Thin locks fall apart with less.
- For a page that draws with our own shaders, `node thin.mjs work/<id>/fig.bin out.bin 85000` makes a lighter `fig.bin`. The face and the ink keep all their triangles.
- The game's limit was measured, not guessed: beside the street, 90,000 triangles took three times as long to draw on the light level, and at the size of the game the eye sees no difference.
- Look at the finished file in a picture too (`shot.mjs` with `glb=<id>-light.glb`). If the eyes, lashes or lines broke, ask for a larger share of triangles.
- The game computes the moves by itself. It needs the shared joints and the face shapes `blinkL`, `blinkR`, `smile`, `focus` and `wide`. The clips `idle`, `walk`, `run` and the shape `shut` are for the pages.
- Some things live in code and not in the file: hair shine that moves, light that twinkles.
- **Sharpness is mostly how many dots are drawn, not the model.** A Galaxy A16 has 3 dots for each CSS pixel. Draw 2.5 when the character is close, 1.6 while running, and let the page go lower by itself when it is slow, never under 1.2.

## 9. Add it to the list

The characters are listed in one place, `packages/world/src/characters/list.ts`. Adding one is one file and one line:

```ts
{
  id: "android",
  name: { he: "האנדרואיד", en: "The Android" },
  file: new URL("../../assets/characters/android.glb", import.meta.url).href,
  face: new URL("../../assets/faces/android.webp", import.meta.url).href,
  power: { kind: "pulse", color: "#ffb020" },
},
```

- The first in the list is the default.
- `face` is a square picture of the face, 128 px and under 8 KB, for the menu where one chooses.
- A character's file is 450 KB at most, and who helps it 200 KB (`budgets.json`, checked by `npm run budget`).
- `power` is its own move: a kind from `packages/world/src/characters/powers/`, and its colour. A character may share a kind with another. `helper` is the file of who helps it, like the builder's robot in `assets/helpers/`.
- `voice` is how it sounds and how it is spoken of, `her` or `him`. Its pictures for the talk in the street of words are made by `node packages/world/model/moods.mjs <id>`, and get one line in `town/words/talk.ts`. A test stops a character without them.
- `more` is the list of its other powers, from `packages/world/src/characters/tricks/`. Whoever plays chooses between them and its own in the arc round the action button, which has room for four. Leave it out for a character that has only its own.
  - A new one is one file with a class on `Trick`: when it is there and when it is over (`hit`, `end`), what the body does (`pose`), where the hands go (`hold`) and what is drawn (`draw`, with the kit, which keeps what it made). The street and the ground both use it, so try it on both. Then one line in `tricks/index.ts` and one drawing in `tricks/drawings.tsx`.
  - Import it only from `tricks/index.ts`, and there only with `import()`: the powers load after the game has opened, and only those of whoever plays.
- The kinds that exist: `draw` (draws the shape and pushes it), `kick` (a spin and a kick), `robot` (builds a robot and sends it), `pulse` (three beats from the palm), `surf` (rides a board of light).
- Sparks: few, thin, quick, no two alike, in uneven bunches, thrown off the running point, gone within a third of a second. `tools/characters/view/sparks.js` does it (`emit` off a point, `pull` in to a point). Many equal dashes look clumsy.
- Only when the move is really new, four small things. The type check fails until all of them are there:
  1. One file in `powers/`, a class on `Move`. It says what happens in the air (`send`) and what the body does (`pose`, degrees over standing). `this.strokes`, or `air` in a move, draws lines, rings, balls and sparks of light. It must call `land` within about two seconds, and end by itself. With less motion asked for: no sparks, no spinning and no flying.
  2. One line in `powers/index.ts`, with `import()`, so that the move is loaded only with whoever has it. The same in `charges/index.ts`.
  3. One file in `charges/`, a class on `Charge`: how the body sets an amount of light and pours it. The number, the dial and the ray are the same for everyone. When `this.stands` is true it pours on something that stands up, like the pump in the fields, so nobody goes over it.
  4. One entry in `powers/actions.tsx`: three drawings for the action button (answer, set, pour), each with a name in Hebrew and in English. The button shows only the drawing, and the name is for screen readers.
- The camera of a game stands still, because the angles must be seen as they are. A move happens around the character and in the air, and never turns the picture.

**Playing an instrument, or holding anything:** `packages/world/src/characters/hands.ts` brings a hand to a place with the way of its fingers and its palm (`hold`), closes a finger until its tip lies on a string or a key (`touch`), and lays the thumb (`lay`). The moves in `characters/play/` and the watch in `characters/charges/watch.ts` work for everyone on the shared skeleton. A new player in the band is one entry in `packages/world/src/band/index.ts`. The band uses the same file as the game.

Nothing else changes. The street and the screen where one chooses read the list, and only the chosen character is loaded. If you find yourself touching the engine, the logic of a game or another character, stop: the list is missing something, and that is a change of its own. `tools/sides.mjs` keeps the looks apart from the logic.

## 10. Check, and what needs a yes

- `npm run check` and `npm run e2e`. Play a round with the new character at 360 x 780, upright and sideways, and on a computer.
- Speed: at least 30 frames a second on a real Galaxy A16. The cloud has no graphics card, so say plainly that it wasn't measured until someone ran it on the phone.
- Update the spec, write the log, save the picture beside the drawing for the owner.
- **Needs an owner's yes, every time:** the drawing, showing the character to players, merging to `main`, every upload to Google Play, and anything that costs money or needs an account.

## Mistakes we made, and how to spot them

| What you see | Why | What to do |
| --- | --- | --- |
| A doll beside the drawing | Built first, dressed later. Soft light, real skin, thin hairs | Start again from the drawing's angle. Flat colour, hard shade, ink |
| Alike from the drawing's angle, strange from the side | Only the traced side was looked at | Always look at the four sides before going on |
| Blurry on the phone though sharp on the computer | Too few dots drawn | Step 8: 2.5 when close |
| Plastic face up close | Skin colours blurred too much | Blur about 5, shapes of shade on top |
| Brown or skin-coloured stains in the hair or on the ear | The background or the neighbour was taken as its colour | Tighten `hair_ok`, `skin_ok`, and add the polygon |
| A strip of hair across the ear or the face | A lock that should pass behind starts in front | `base` moves the whole lock back. `lift` grows only from its root on. Find it with `hide=` in `shot.mjs` |
| A notch in the chin | The fitted jaw goes up and down | The jaw only rises from the chin to the ear. Look at the fitted numbers |
| Black patches on the side that isn't drawn | The colours didn't reach there | `fillout` fills the rest with the middle colour. Give the lock `both=1` to have it on both sides |
| Torn cloth or hair | The weights of a point don't add up to exactly 1 after rounding | `write` fixes it. Don't write weights another way |
| Collar, seam or strap floats in the game | It was lifted from the drawing's pose | Build it at rest: `flap`, `neck2`, `rail3` |
| A sleeve collapses at the elbow | One joint can't bend that far | The skeleton has two helpers in the elbow and one in the knee. Use `limb` |
| Swollen arms while running | The sleeve was gathered in the drawing's bent arm | A tighter sleeve for the game |
| Stripes along the side of a garment | The drawing was stretched around the edge | `spread` in `limb` and `wrap`, or a picture of ours |
| A dark smear beside the nose | The nose gets its own shade | The face is lit like a smooth ball. Keep it so |
| Crooked glasses, or anything that should be even | Each side was traced on the tilted drawing and laid on the skin | Take the middle of the two sides, build one side at rest and mirror it, as real thin bars. Then check that it still sits right at the angle of the drawing |
| Too low or too small at the back of the head, though the points are right | The picture was taken with the body's strong perspective | `look.py` shows the head from far away (`far=6`). Compare the head only so |
| Neck like a pole | The drawing stretches or tilts the neck, and its length went into the skeleton. Hair, hood and collar only hide it | `prop` with `neck` below 1. Judge it standing straight, running, from the side and with the head turned, never only at the angle of the drawing. From chin to collar about a quarter of the head |
| A nose that is gone, or a face that is soft up close | It was painted into the skin, and the paint is blurred | `nose_lines`, `jawline` and the other lines. Keep them thin: a nose line as thick as the lashes looks pasted on |
| A thick black line around each lock over the eyes, in the game | The line of the body was used for the hair | `LINE.hair` in `paint.ts` |
| Dotted noise in the hair in motion | Lines thinner than a dot | Fade fine lines by distance, as the shader does |
| Hair like rope, or striped | Strong strands and colours far from each other | `fine` near .4, close colours, half as many locks and twice as wide |
| Brown shade on orange or red hair | The shade only darkens | `dark` with less green and blue than red |
| A bare patch behind the ear | The scalp under the locks is behind the skin | Let `cap` come down behind the ear, right on the skin |
| Streaks at the side of the head, and a seam | The picture was stretched where the drawing sees the hair edge on | Lay locks of the back over that side too |
| A hole at the toe | The shoe's rings weren't closed | `boot` closes them now. Look from the front, low |
| The logo of a page is cut at the bottom | An svg `use` without a place, on a drawing that starts above zero | Give `use` the same `x`, `y`, `width` and `height` as the `viewBox` |
| A hand on an object reads as a lump | It covers the object, or its back is flat to the camera | Let it come from the side, bend each finger differently, show the gap to the thumb, and look at it from 1 metre |
| A thing on the wrist faces away though the hand is right | The forearm takes only a part of the turn | `share` 1 in `hold` for that arm |
| Everything looks fine in a test, wrong for the owner | A different page or size was checked | Open the exact thing you send, in both sizes |

## Leave it better

Use this on the next character, and when a step was missing, wrong or slow, fix it here in the same branch. One source: steps here, reasons and measurements in `docs/characters-3d.md`, decisions in the spec.
