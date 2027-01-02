// Everything that is reviewed, one row for each item. The id of an item is what the table keeps, so it never changes.
// basis: what a position was built on. image: compared with MRI pictures in articles. measure: from published measurements. words: from descriptions only. draft: nobody compared it yet.
import { WORDS } from "./kit/words.js";
const S = (k, sign, ipa, hear, view, basis, en, ask = null) => ({ id: `sound-${k}`, type: "sound", pose: k, sign, ipa, hear, view, basis, en, ask });
export const SOUNDS = [
  S("th", "th", "θ", "think", "throat", "image", "The tongue is flat and relaxed, and only its tip lightly touches the teeth. The throat is silent."),
  S("dh", "th", "ð", "this", "throat", "image", "Exactly the same mouth as in think, and the throat hums."),
  S("s", "s", "s", "sip", "throat", "image", "The tip rests low behind the lower teeth, the blade behind it rises close to the ridge, and the teeth are closed.", ["We show the s with the tip down. Many speakers say it with the tip up. Which one should children learn from?", "אנחנו מראים s עם קצה למטה. הרבה דוברים אומרים אותה עם קצה למעלה. ממה כדאי שילדים ילמדו?"]),
  S("z", "z", "z", "zip", "throat", "words", "The same mouth as s, and the throat hums."),
  S("sh", "sh", "ʃ", "ship", "throat", "image", "The tongue is close to the roof, a little behind the ridge. The lips are rounded."),
  S("ch", "ch", "tʃ", "chip", "throat", "words", "The tongue closes behind the ridge, and then opens into sh."),
  S("j", "j", "dʒ", "jet", "throat", "draft", "The same movement as ch, and the throat hums."),
  S("f", "f", "f", "fan", "throat", "words", "The lower lip lightly touches the upper teeth, and the throat is silent."),
  S("v", "v", "v", "van", "throat", "image", "The lower lip lightly touches the upper teeth, and the throat hums."),
  S("p", "p, b", "p b", "pen", "turn", "measure", "The lips close and stop the air. b has the same mouth here, and the difference between the two is only heard.", ["p and b look the same here. Is that right, or should something be seen?", "p ו-b נראות כאן אותו דבר. זה נכון, או שצריך לראות הבדל?"]),
  S("t", "t, d", "t d", "cat", "turn", "measure", "The tip touches behind the upper teeth and stops the air. d has the same mouth."),
  S("k", "k, g", "k ɡ", "cat", "throat", "measure", "The back of the tongue closes on the roof of the mouth, and the tip stays down. g has the same mouth."),
  S("m", "m", "m", null, "throat", "draft", "The lips are closed, and the air leaves through the nose."),
  S("n", "n", "n", "win", "throat", "draft", "The tip is where it is in t, but the air leaves through the nose."),
  S("ng", "ng", "ŋ", "wing", "throat", "draft", "The back of the tongue closes as in k, and the air leaves through the nose."),
  S("l", "l", "l", "light", "turn", "draft", "The tip stays on the ridge, and the air passes at the sides."),
  S("r", "r", "ɹ", "right", "turn", "image", "The tip rises, curls back and touches nothing.", ["We show only the r with the curled tip, not the bunched one. Is that enough?", "אנחנו מראים רק r עם קצה מתעגל, ולא את זו שבה הלשון מקומרת. זה מספיק?"]),
  S("w", "w", "w", "wet", "turn", "words", "The lips close almost completely to a small circle, and don't touch the teeth."),
  S("y", "y", "j", "yet", "throat", "words", "The tongue comes very close to the roof, never touches it, and glides on."),
  S("h", "h", "h", "hat", "throat", "words", "The mouth is already that of the next sound, and only a breath comes from the throat."),
  S("ee", "ee", "iː", "sheep", "throat", "measure", "The tongue is high and forward, very close to the roof, and the throat behind it is open. The lips smile."),
  S("i", "i", "ɪ", "ship", "throat", "measure", "The tongue is a little lower and looser, and its back part moves back slightly."),
  S("e", "e", "ɛ", "pen", "throat", "measure", "The jaw drops a little, and the tongue is at middle height."),
  S("a", "a", "æ", "bag", "throat", "measure", "The jaw drops further, the front of the tongue is low, and its back part is close to the throat."),
  S("u", "u", "ʌ", "bug", "throat", "measure", "The tongue is low and far from the teeth, and its back is the closest to the throat."),
  S("o", "o", "ɑ", "light", "throat", "measure", "The mouth is open, and the tongue is low and far back, close to the throat."),
  S("oa", "oa", "oʊ", "coat", "throat", "measure", "The lips round, and the back of the tongue rises.", ["This is one still position for a sound that glides. In the words coat and goat it moves between two other positions, which are drafts.", "זה מנח אחד לצליל שגולש. במילים coat ו-goat הוא זז בין שני מנחים אחרים, שהם טיוטה."]),
  S("ook", "oo", "ʊ", "pull", "throat", "measure", "The lips are slightly rounded and loose, and the tongue is back."),
  S("oo", "oo", "uː", "pool", "throat", "measure", "The lips round to a small opening, and the back of the tongue is high."),
  S("easy", "", "", null, "turn", "draft", "The mouth at rest, before and after a word."),
];
// what a word is there to show
const TEACH = {
  sheep: ["the long ee: a smile, and a high tongue", "ה-ee הארוכה: חיוך, ולשון גבוהה"], ship: ["the short i: a loose mouth, and a lower tongue", "ה-i הקצרה: פה רפוי, ולשון נמוכה יותר"], three: ["from th to r to ee, without a second roll", "מ-th ל-r ול-ee, בלי גלגול נוסף"],
  pen: ["the short e", "ה-e הקצרה"], pan: ["the a of pan: a lower jaw", "ה-a של pan: לסת נמוכה יותר"], cat: ["the same a between two stops", "אותה a בין שתי עצירות"], beg: ["the short e, with an open throat", "ה-e הקצרה, עם גרון פתוח"], bag: ["the a, with the lowest jaw", "ה-a, עם הלסת הכי נמוכה"], bug: ["the short u, far back", "ה-u הקצרה, רחוק מאחור"],
  pool: ["the long oo, and the l at the end", "ה-oo הארוכה, וה-l בסוף"], pull: ["the short, loose oo", "ה-oo הקצרה והרפויה"], win: ["n at the end: the tip closes", "n בסוף: הקצה סוגר"], wing: ["ng at the end: the back closes", "ng בסוף: הגב סוגר"], think: ["the silent th", "ה-th השקטה"], this: ["the humming th", "ה-th המזמזמת"],
  light: ["l: the tip stays on the ridge", "l: הקצה נשאר על הרכס"], right: ["r: the tip touches nothing", "r: הקצה לא נוגע בכלום"], vet: ["v: lip and teeth", "v: שפה ושיניים"], wet: ["w: two round lips", "w: שתי שפתיים בעיגול"], fan: ["f, silent", "f, שקטה"], van: ["v, humming", "v, מזמזמת"], sip: ["s, silent", "s, שקטה"], zip: ["z, humming", "z, מזמזמת"],
  chip: ["ch: first closed, then sh", "ch: קודם סגור, ואז sh"], jet: ["j: the tongue closes", "j: הלשון נסגרת"], yet: ["y: the tongue never closes", "y: הלשון אף פעם לא נסגרת"], at: ["a word that begins with the vowel", "מילה שמתחילה בתנועה"], hat: ["h: only a breath before the vowel", "h: רק נשיפה לפני התנועה"],
  tree: ["t to r: the tip on the roof, not the teeth", "מ-t ל-r: הקצה בחיך ולא בשיניים"], sink: ["s, in place of the th of think", "s, במקום ה-th של think"], coat: ["k with a breath, and the glide of oa", "k עם נשיפה, והגלישה של oa"], goat: ["g: the throat hums at once, no breath", "g: הגרון מזמזם מיד, בלי נשיפה"],
};
const IPA = { sheep: "ʃiːp", ship: "ʃɪp", three: "θɹiː", pen: "pɛn", pan: "pæn", cat: "kæt", beg: "bɛɡ", bag: "bæɡ", bug: "bʌɡ", pool: "puːl", pull: "pʊl", win: "wɪn", wing: "wɪŋ", think: "θɪŋk", this: "ðɪs", light: "laɪt", right: "ɹaɪt", vet: "vɛt", wet: "wɛt", fan: "fæn", van: "væn", sip: "sɪp", zip: "zɪp", chip: "tʃɪp", jet: "dʒɛt", yet: "jɛt", at: "æt", hat: "hæt", tree: "tɹiː", sink: "sɪŋk", coat: "koʊt", goat: "ɡoʊt" };
const word = (w) => ({ id: `word-${w}`, type: "word", word: w, ipa: IPA[w], view: WORDS[w].stand ?? "turn", teach: TEACH[w] });
export const WORD_ITEMS = Object.keys(IPA).map(word);
// at: the part of the word that is compared. lay: whether it is the tongues that differ
const B = "#8fd0ff", A = "#ffc06a", U = "#ff8a6a";
const G = (w, at, view, lay, en, he) => ({ id: `group-${w.replaceAll(" ", "-")}`, type: "group", words: w.split(" "), at, view, lay, tones: [B, A, U], say: [en, he] });
export const GROUPS = [
  G("beg bag bug", 1, "throat", true, "From beg to bag to bug the tongue moves back, and the throat behind it becomes narrower.", "מ-beg ל-bag ול-bug הלשון זזה אחורה, והגרון מאחוריה נעשה צר יותר."),
  G("pen pan cat", 1, "throat", true, "In pan the jaw is lower than in pen and the tongue moves back. cat has exactly the a of pan.", "ב-pan הלסת נמוכה יותר מב-pen, והלשון זזה אחורה. ב-cat יש בדיוק ה-a של pan."),
  G("sheep ship", 1, "throat", true, "In ship the tongue is lower and a little further back, and the lips no longer smile.", "ב-ship הלשון נמוכה יותר וזזה קצת אחורה, והשפתיים כבר לא מחייכות."),
  G("pool pull", 1, "throat", true, "In pull the lips are looser and the tongue is a little lower.", "ב-pull השפתיים רפויות יותר, והלשון נמוכה יותר."),
  G("win wing", 2, "throat", true, "At the end of win the tip closes, and at the end of wing the back does. In both the air leaves through the nose.", "בסוף win סוגר קצה הלשון, ובסוף wing סוגר הגב שלה. בשתיהן האוויר יוצא מהאף."),
  G("think this", 0, "throat", false, "The same mouth. In think the throat is silent, and in this it hums.", "אותו פה. ב-think הגרון שקט, וב-this הוא מזמזם."),
  G("light right", 0, "turn", true, "In light the tip touches the ridge and stays. In right it touches nothing.", "ב-light הקצה נוגע ברכס ונשאר שם. ב-right הוא לא נוגע בכלום."),
  G("vet wet", 0, "turn", false, "In vet the lower lip touches the teeth. In wet the lips make a circle.", "ב-vet השפה התחתונה נוגעת בשיניים. ב-wet השפתיים בעיגול."),
  G("fan van", 0, "throat", false, "The same mouth. In van the throat hums from the start.", "אותו פה. ב-van הגרון מזמזם כבר מההתחלה."),
  G("sip zip", 0, "throat", false, "The same mouth. In zip the throat hums from the start.", "אותו פה. ב-zip הגרון מזמזם כבר מההתחלה."),
  G("ship chip", 0, "throat", true, "chip begins with the tongue closed on the roof, and then opens into the sh of ship.", "chip מתחילה בלשון שסגורה על החיך, ואז נפתחת ל-sh של ship."),
  G("jet yet", 0, "throat", true, "In jet the tongue closes and lets go. In yet it only comes near and glides on.", "ב-jet הלשון נסגרת ומשחררת. ב-yet היא רק מתקרבת וגולשת הלאה."),
  G("at hat", 0, "throat", false, "In at the throat hums at once. In hat there is first only a breath.", "ב-at הגרון מזמזם מיד. ב-hat יש קודם רק נשיפה."),
];
const M = (want, got, pic, at, view, en, he) => ({ id: `mistake-${want}-${got}`, type: "mistake", words: [want, got], pic, at: [at].flat(), view, lay: true, tones: [B, A], say: [en, he] });
export const MISTAKES = [
  M("three", "tree", "tree", 0, "turn", "The tongue touches another place: the teeth in three, the roof of the mouth in tree.", "הלשון נוגעת במקום אחר: בשיניים ב-three, ובחיך ב-tree."),
  M("think", "sink", "sink", 0, "turn", "The tongue moved, and the teeth opened a little for it.", "הלשון זזה, והשיניים נפתחות לה קצת."),
  M("pen", "pan", "pan", 1, "throat", "The tongue moves at the back, towards the throat, and the jaw drops.", "הלשון זזה מאחור, אל הגרון, והלסת יורדת."),
  M("coat", "goat", "goat", 0, "throat", "In both the tongue closes on the roof. What changed is the throat, which already hums in goat.", "הלשון נצמדת לחיך בשתיהן. הגרון השתנה: ב-goat הוא כבר מזמזם."),
  M("ship", "sheep", "sheep", 1, "throat", "The tongue and the lips moved, and the sound is longer.", "הלשון והשפתיים זזו, והצליל ארוך יותר."),
];
// The listening race: four voices say the same eight words, each with "a" before it. [from, to] in race.mp3, in seconds
const V = [["1", "am_fenrir"], ["2", "af_sarah"], ["3", "af_heart"], ["4", "am_puck"]];
const C = { ship: [[0.35, 1.055], [13.397, 14.202], [27.565, 28.305], [41.125, 41.887]], sheep: [[1.305, 2.039], [14.452, 15.268], [28.555, 29.341], [42.137, 42.895]], cap: [[3.607, 4.338], [16.96, 17.786], [30.946, 31.721], [44.504, 45.289]], cup: [[4.589, 5.307], [18.037, 18.831], [31.971, 32.736], [45.539, 46.292]], ball: [[6.888, 7.608], [20.502, 21.283], [34.324, 35.054], [47.889, 48.641]], bowl: [[7.858, 8.595], [21.533, 22.37], [35.304, 36.073], [48.891, 49.622]], bag: [[10.147, 10.883], [24.025, 24.861], [37.726, 38.498], [51.169, 51.955]], bug: [[11.133, 11.848], [25.111, 25.914], [38.748, 39.501], [52.205, 52.994]] };
const R = (a, b, en, he) => ({ id: `race-${a}-${b}`, type: "race", words: [a, b], clips: [a, b].flatMap((w) => V.map(([n, v], i) => ({ id: `${w}-${n}`, word: w, n, voice: v, at: C[w][i] }))), say: [en, he] });
export const RACE = [
  R("ship", "sheep", "In sheep the sound is long, with a smile. In ship it is short and loose.", "ב-sheep הצליל ארוך, עם חיוך. ב-ship הוא קצר ורפוי."), R("cap", "cup", "In cap the mouth opens wide. In cup it opens only a little.", "ב-cap הפה נפתח לרווחה. ב-cup הוא נפתח רק קצת."),
  R("ball", "bowl", "In bowl the lips close to a small circle. In ball they stay open.", "ב-bowl השפתיים נסגרות לעיגול קטן. ב-ball הן נשארות פתוחות."), R("bag", "bug", "In bag the mouth opens wide. In bug it opens only a little.", "ב-bag הפה נפתח לרווחה. ב-bug הוא נפתח רק קצת."),
];
export const FILM = [{ id: "film-round", type: "film", src: "./pics/round.mp4" }];
export const LAST = [{ id: "overall", type: "overall" }];
// The second round. Which positions were corrected, and how: an item that uses one of them says so.
const FIXED = { v: "lip", f: "lip", th: "tip", dh: "tip", i: "low", e: "low", a: "low", h: "low", y: "low" };
const posesOf = (i) => (i.pose ? [i.pose] : ["word", "group", "mistake"].includes(i.type) ? (i.words ?? [i.word]).flatMap((w) => WORDS[w].keys.map((k) => k[1])) : []);
const FIRST = ["word-vet", "word-fan", "word-van", "word-this", "word-yet", "word-think", "sound-v", "sound-f", "sound-th", "sound-dh"]; // what the comments were about comes first, with a picture of before and now
const REST = [["sounds", SOUNDS], ["words", WORD_ITEMS], ["groups", GROUPS], ["mistakes", MISTAKES], ["race", RACE], ["film", FILM], ["overall", LAST]].map(([s, l]) => [s, l.map((i) => ({ ...i, fixed: [...new Set(posesOf(i).map((p) => FIXED[p]).filter(Boolean))], pair: FIRST.includes(i.id) }))]);
const ALL = REST.flatMap((x) => x[1]);
export const SECTIONS = [["changed", FIRST.map((id) => ALL.find((i) => i.id === id))], ...REST.map(([s, l]) => [s, l.filter((i) => !i.pair)])];
export const ITEMS = SECTIONS.flatMap(([s, l]) => l.map((i) => ({ ...i, section: s })));
