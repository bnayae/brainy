import { alike } from "@brainy/game-sdk";
import type { Known } from "./rounds";

/**
 * Everything that is said in a talk. All of it is written here ahead, so a talk can't go anywhere else: nobody asks for
 * a name, an age or a place, and a "no" is met as warmly as a "yes". An owner reads every line before children hear it.
 */
export interface Line {
  /** Its clip, in `talk.json`. */
  id: string;
  says: string;
  /** The same in Hebrew, for whoever asks for help. `her`: when a girl plays. */
  means: string;
  her?: string;
  /** What he asks, piece by piece: each with the same in Hebrew. */
  parts?: readonly (readonly [string, string])[];
}
/** How somebody stands while they say or hear it (`act.ts`). */
export type Mood =
  "wave" | "scratch" | "belly" | "yawn" | "joy" | "stop" | "beat" | "chest" | "nod" | "point";
/** What stands over the circle: whoever plays, in a mood, the friend, a thing with a model, or only a word. */
export type Sight =
  { me: "happy" | "tired" | "hungry" | "no" } | { friend: true } | { thing: string } | { word: string };
export interface Reply {
  sight: Sight;
  /** What whoever plays says. */
  mine: Line;
  /** And what the friend says to that. */
  his: Line;
  /** How they do it. */
  do?: readonly [mine: Mood, his: Mood];
  /** The friend puts it in one's hand. */
  gives?: string;
  /** The words of it, one after another, as they are said again. Each says all that is there until then. */
  words?: readonly { word: string; id: string }[];
}
export interface Turn {
  id: "hello" | "want" | "again" | "ask" | "bye";
  /** What the friend says first. */
  his: Line;
  does: Mood;
  /** What one does now, in Hebrew. */
  name: string;
  text: string;
  replies: readonly Reply[];
}

const line = (id: string, says: string, means: string, more?: Pick<Line, "her" | "parts">): Line => ({
  id,
  says,
  means,
  ...more,
});

const greetings = [
  line("hello", "Hello! How are you?", "שלום! מה שלומך?", {
    parts: [
      ["Hello", "שלום"],
      ["How are you", "מה שלומך"],
    ],
  }),
  line("again-hello", "Hello again! How are you?", "שלום שוב! מה שלומך?", {
    parts: [
      ["Hello", "שלום"],
      ["again", "שוב"],
      ["How are you", "מה שלומך"],
    ],
  }),
  line("today", "Hi! How are you today?", "היי! מה שלומך היום?", {
    parts: [
      ["Hi", "היי"],
      ["How are you", "מה שלומך"],
      ["today", "היום"],
    ],
  }),
] as const;
const feelings: readonly Reply[] = [
  {
    sight: { me: "tired" },
    mine: line("tired", "I am tired.", "אני עייף.", { her: "אני עייפה." }),
    his: line("slowly", "OK. Let's talk slowly.", "בסדר. נדבר לאט."),
    do: ["yawn", "beat"],
  },
  {
    sight: { me: "happy" },
    mine: line("happy", "I am happy.", "אני שמח.", { her: "אני שמחה." }),
    his: line("happy-too", "Good! I am happy too!", "יופי! גם אני שמח!"),
    do: ["beat", "joy"],
  },
  {
    sight: { me: "hungry" },
    mine: line("hungry", "I am hungry.", "אני רעב.", { her: "אני רעבה." }),
    his: line("eat", "Me too! Let's eat.", "גם אני! בואו נאכל."),
    do: ["belly", "belly"],
  },
];

const here = line("here", "Here you are!", "הנה, בבקשה!");
/** Something one can ask for: how one asks for it, and the small word before it. */
const thing = (id: string, a: "A" | "An" | "Some", means: string): Reply => ({
  sight: { thing: id },
  mine: line(`${id}-please`, `${a} ${id}, please!`, `${means}, בבקשה!`),
  his: here,
  gives: id,
  words: [
    { word: a, id: a.toLowerCase() },
    { word: id, id: `${a.toLowerCase()}-${id}` },
    { word: "please", id: "please" },
  ],
});
const no: Reply = {
  sight: { me: "no" },
  mine: line("no-thanks", "No, thank you.", "לא, תודה."),
  his: line("no-problem", "OK! No problem.", "בסדר! אין בעיה."),
  do: ["stop", "nod"],
  words: [
    { word: "No", id: "no" },
    { word: "thank", id: "thank" },
    { word: "you", id: "you" },
  ],
};
/** What he offers. Each comes from one shelf of the stall, so one painting is enough. */
const offers = [
  {
    shelf: "first",
    his: line("want-apple-milk", "Do you want an apple or milk?", "רוצים תפוח או חלב?", {
      parts: [
        ["Do you want", "רוצים"],
        ["an apple", "תפוח"],
        ["or", "או"],
        ["milk", "חלב"],
      ],
    }),
    things: [thing("apple", "An", "תפוח"), thing("milk", "Some", "קצת חלב")],
  },
  {
    shelf: "food",
    his: line("want-banana-bread", "Do you want a banana or bread?", "רוצים בננה או לחם?", {
      parts: [
        ["Do you want", "רוצים"],
        ["a banana", "בננה"],
        ["or", "או"],
        ["bread", "לחם"],
      ],
    }),
    things: [thing("banana", "A", "בננה"), thing("bread", "Some", "קצת לחם")],
  },
  {
    shelf: "food",
    his: line("want-orange-cheese", "Do you want an orange or cheese?", "רוצים תפוז או גבינה?", {
      parts: [
        ["Do you want", "רוצים"],
        ["an orange", "תפוז"],
        ["or", "או"],
        ["cheese", "גבינה"],
      ],
    }),
    things: [thing("orange", "An", "תפוז"), thing("cheese", "Some", "קצת גבינה")],
  },
] as const;

const questions = {
  name: {
    sight: { friend: true },
    mine: line("name", "What is your name?", "איך קוראים לך?"),
    his: line("sam", "My name is Sam. Hello!", "קוראים לי סם. שלום!"),
    do: ["beat", "chest"],
  },
  hat: {
    sight: { thing: "hat" },
    mine: line("where-hat", "Where is your hat?", "איפה הכובע שלך?"),
    his: line("in-tree", "It is in the tree!", "הוא על העץ!"),
    do: ["beat", "point"],
  },
  book: {
    sight: { thing: "book" },
    mine: line("like-books", "Do you like books?", "אתה אוהב ספרים?"),
    his: line("this-book", "Yes! I like this book.", "כן! אני אוהב את הספר הזה."),
    do: ["beat", "nod"],
  },
  cat: {
    sight: { thing: "cat" },
    mine: line("like-cats", "Do you like cats?", "אתה אוהב חתולים?"),
    his: line("have-cat", "Yes! I have a cat.", "כן! יש לי חתול."),
    do: ["beat", "nod"],
  },
  ball: {
    sight: { thing: "ball" },
    mine: line("like-play", "Do you like to play?", "אתה אוהב לשחק?"),
    his: line("fun", "Yes! It is fun!", "כן! זה כיף!"),
    do: ["beat", "joy"],
  },
} satisfies Record<string, Reply>;

const byes: readonly Reply[] = [
  {
    sight: { word: "Yes" },
    mine: line("yes", "Yes! See you!", "כן! להתראות!"),
    his: line("great", "Great! Bye!", "יופי! ביי!"),
    do: ["beat", "wave"],
  },
  {
    sight: { word: "No" },
    mine: line("no-bye", "No. Bye!", "לא. ביי!"),
    his: line("nice-day", "OK! Have a nice day!", "בסדר! שיהיה יום נעים!"),
    do: ["beat", "wave"],
  },
];

/** One talk, from the hello to the bye. */
export interface Talking {
  /** The shelf of the stall that has its things, beside the first one. */
  shelf: "first" | "food";
  turns: readonly Turn[];
  /** What he says when he didn't hear. The words come from what one has just said. */
  again: Omit<Turn, "replies">;
}
const AGAIN = {
  id: "again",
  his: line("sorry", "Sorry? Say it again, please!", "סליחה? עוד פעם, בבקשה!", {
    parts: [
      ["Sorry", "סליחה"],
      ["Say it", "להגיד את זה"],
      ["again", "שוב"],
      ["please", "בבקשה"],
    ],
  }),
  does: "scratch",
  name: "איך אומרים את זה?",
  text: "הולכים אל המילים לפי הסדר.",
} as const;

/**
 * The talk number `n`, from 0. The first one is always the same. Later ones greet otherwise, offer what is known from the
 * stall, and have other questions: his name one knows already.
 */
export function talking(n: number, known: Pick<Known, "has">, random: () => number = Math.random): Talking {
  const first = n === 0;
  const any = <A>(all: readonly A[]) => all[Math.floor(random() * all.length)] as A;
  const met = offers.filter((o) => o.things.every(({ gives }) => gives && known.has(gives)));
  // Something else than the last time, as far as one knows more.
  const offer = first ? offers[0] : (met[n % Math.max(1, met.length)] ?? offers[0]);
  const later = [questions.hat, questions.book, questions.cat, questions.ball] as const;
  const out = Math.floor(random() * later.length);
  const asks: readonly Reply[] = first
    ? [questions.name, questions.hat, questions.book]
    : later.filter((_, i) => i !== out);
  const [a, b] = offer.things;
  return {
    shelf: offer.shelf,
    again: AGAIN,
    turns: [
      {
        id: "hello",
        his: first ? greetings[0] : (greetings[2 - (n % 2)] ?? any(greetings)),
        does: "wave",
        name: "מה עונים?",
        text: "הולכים אל תשובה. כולן טובות.",
        replies: feelings,
      },
      {
        id: "want",
        his: offer.his,
        does: "beat",
        name: "מה בא לך?",
        text: "בוחרים, ומבקשים יפה.",
        replies: [a, b, no],
      },
      {
        id: "ask",
        his: line("you-ask", "Now you ask me!", "עכשיו התור שלך לשאול!", {
          parts: [
            ["Now", "עכשיו"],
            ["you ask", "השאלה שלך"],
            ["me", "אליי"],
          ],
        }),
        does: "chest",
        name: "עכשיו שואלים",
        text: "הולכים אל שאלה.",
        replies: asks,
      },
      {
        id: "bye",
        his: line("bye", "Bye! Will you come back?", "ביי! נתראה שוב?", {
          parts: [
            ["Bye", "ביי"],
            ["Will you", "האם"],
            ["come back", "לחזור"],
          ],
        }),
        does: "wave",
        name: "נפרדים",
        text: "אפשר לחזור, ואפשר שלא.",
        replies: byes,
      },
    ],
  };
}

/** Another thing that one asks for, to see how such a sentence is built. Never with the word that one has to begin with. */
export function askedLike(reply: Reply, turn = 0): Reply | null {
  const all = offers.flatMap((o) => o.things).map((t) => ({ ...t, id: t.mine.id }));
  const first = (r: Reply) => r.words?.[0]?.id ?? "";
  type Asked = (typeof all)[number];
  const own: Asked = { ...reply, id: reply.mine.id };
  return alike<Asked>(
    all,
    own,
    { among: () => all, tells: (r) => [first(r)], answer: first, size: () => 0 },
    turn,
  );
}
/** How one builds such a sentence. It is never said which word comes now. */
export const buildsOf = (reply: Reply) =>
  reply.gives ? "המילה הקטנה באה לפני הדבר. ומתי מבקשים יפה?" : "מה אומרים קודם: את התשובה, או את התודה?";

/** How many misses it takes until the word glows with which one begins. The others one finds alone. */
const MISSES = 2;
/**
 * A talk as it goes, without how it looks: who speaks now, what was said, and which words of the sentence are there.
 * `ask`: he speaks, and then one chooses. `mine`: one says it. `then`: he answers. `done`: they said goodbye.
 */
export class Chat {
  phase: "ask" | "mine" | "then" | "done" = "ask";
  reply: Reply | null = null;
  /** Where the words of the sentence lie, from left to right, and how many of them are in their place. */
  words: readonly { word: string; id: string }[] = [];
  got = 0;
  missed = 0;
  readonly talking: Talking;
  readonly #random: () => number;
  #k = 0;
  #again = false;

  constructor(talking: Talking, random: () => number = Math.random) {
    this.talking = talking;
    this.#random = random;
  }
  get turn(): Omit<Turn, "replies"> {
    return this.#again ? this.talking.again : this.#now;
  }
  get #now() {
    return this.talking.turns[this.#k] as Turn;
  }
  /** One builds the sentence now, word after word. */
  get builds() {
    return this.#again;
  }
  get replies(): readonly Reply[] {
    return this.#again ? [] : this.#now.replies;
  }
  /** The sentence that one builds, in its order. */
  get order() {
    return this.reply?.words ?? [];
  }
  /** Where to begin shows itself after some misses. */
  get glows() {
    return this.#again && !this.got && this.missed >= MISSES ? this.order[0]?.id : undefined;
  }
  /** It is said to him now. */
  pick(reply: Reply) {
    if (this.phase !== "ask" || this.#again) return;
    this.reply = reply;
    this.phase = "mine";
  }
  /** Somebody stands at a word: it is the next one, or it has to wait. */
  word(id: string): "right" | "wrong" | "had" {
    const i = this.order.findIndex((w) => w.id === id);
    if (i < this.got) return "had";
    if (i > this.got) {
      this.missed++;
      return "wrong";
    }
    this.got++;
    this.missed = 0;
    if (this.got === this.order.length) this.phase = "mine";
    return "right";
  }
  /** It was said. He answers, or he didn't hear and one says it again. */
  said() {
    if (this.phase !== "mine") return;
    if (!this.reply?.words || this.#again) {
      this.phase = "then";
      return;
    }
    this.#again = true;
    this.phase = "ask";
    this.got = this.missed = 0;
    // Never in their right order from the beginning.
    const all = [...this.reply.words];
    const turns = 1 + Math.floor(this.#random() * (all.length - 1));
    this.words = [...all.slice(turns), ...all.slice(0, turns)];
    if (this.#random() < 0.5 && turns === 1) this.words = [...all].reverse();
  }
  /** Somebody went away in the middle and is back: what was being said begins again. */
  back() {
    if (this.phase === "then") return this.next();
    if (this.phase !== "mine") return;
    this.phase = "ask";
    if (this.#again) this.got = 0;
    else this.reply = null;
  }
  /** On to what comes after. */
  next() {
    if (this.phase !== "then") return;
    this.#again = false;
    this.reply = null;
    if (this.#k + 1 < this.talking.turns.length) {
      this.#k++;
      this.phase = "ask";
    } else this.phase = "done";
  }
}

/** Everything that the friend can say, and everything that whoever plays can. */
export function lines(): { his: readonly Line[]; mine: readonly Line[]; words: readonly string[] } {
  const replies: readonly Reply[] = [
    ...feelings,
    ...offers.flatMap((o) => o.things),
    no,
    ...Object.values(questions),
    ...byes,
  ];
  const once = (all: readonly Line[]) => [...new Map(all.map((l) => [l.id, l])).values()];
  const turns = talking(0, { has: () => true }).turns.map((t) => t.his);
  return {
    his: once([...greetings, ...offers.map((o) => o.his), ...turns, AGAIN.his, ...replies.map((r) => r.his)]),
    mine: once(replies.map((r) => r.mine)),
    words: [
      ...new Set(
        replies.flatMap((r) => [
          ...(r.words?.map((w) => w.id) ?? []),
          ...(r.gives ? [`only-${r.gives}`] : []),
        ]),
      ),
    ],
  };
}
