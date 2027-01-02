import { existsSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { characters } from "../../characters";
import { english } from "./pack";
import { inLines } from "./said";
import { FRIEND, onGround, places } from "./shots";
import { friendOf, pictures } from "./talk";
import clips from "./talk.json" with { type: "json" };
import { Chat, lines, type Reply, talking } from "./talks";

/** Every sentence of the talks. A new one is added here only after an owner has read it. */
const APPROVED = [
  // What he says.
  "Hello! How are you?",
  "Hello again! How are you?",
  "Hi! How are you today?",
  "Do you want an apple or milk?",
  "Do you want a banana or bread?",
  "Do you want an orange or cheese?",
  "Now you ask me!",
  "Bye! Will you come back?",
  "Sorry? Say it again, please!",
  "OK. Let's talk slowly.",
  "Good! I am happy too!",
  "Me too! Let's eat.",
  "Here you are!",
  "OK! No problem.",
  "My name is Sam. Hello!",
  "It is in the tree!",
  "Yes! I like this book.",
  "Yes! I have a cat.",
  "Yes! It is fun!",
  "Great! Bye!",
  "OK! Have a nice day!",
  // What whoever plays says.
  "I am tired.",
  "I am happy.",
  "I am hungry.",
  "An apple, please!",
  "Some milk, please!",
  "A banana, please!",
  "Some bread, please!",
  "An orange, please!",
  "Some cheese, please!",
  "No, thank you.",
  "What is your name?",
  "Where is your hat?",
  "Do you like books?",
  "Do you like cats?",
  "Do you like to play?",
  "Yes! See you!",
  "No. Bye!",
];
/** The few words that come only from a talk. */
const NEW =
  "again am are ask back bye come day do eat fun good great happy hello here hi how hungry in it let's like me name nice no now ok or play problem sam say slowly sorry talk thank this tired to today too want what will yes your".split(
    " ",
  );
/** Where a file of the app lies, from its address. */
const path = (url: string) =>
  new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
const split = (text: string) => text.toLowerCase().match(/[a-z']+/g) ?? [];
const all = lines();
const everyone = { has: () => true };
const nobody = { has: () => false };
const spoken = clips as unknown as Record<string, Record<string, [number, number]>>;

describe("what is said", () => {
  test("every sentence was read by an owner, and none is missing", () => {
    expect([...all.his, ...all.mine].map((l) => l.says).sort()).toEqual([...APPROVED].sort());
  });
  test("they are short, and made of words that are known", () => {
    const known = new Set([
      ...NEW,
      ...english.shelves.flatMap((shelf) =>
        shelf.words.flatMap((w) => [w.word, `${w.word}s`, ...split(w.ask)]),
      ),
    ]);
    for (const { says } of [...all.his, ...all.mine]) {
      expect(split(says).length, says).toBeLessThanOrEqual(8);
      for (const word of split(says)) expect(known, `${word} in ${says}`).toContain(word);
    }
  });
  test("every sentence has its Hebrew, and what he asks also piece by piece", () => {
    for (const { means, says } of [...all.his, ...all.mine]) expect(means, says).toMatch(/[א-ת]/);
    for (let n = 0; n < 6; n++) {
      const { turns, again } = talking(n, everyone);
      for (const { his } of [...turns, again]) {
        const pieces = his.parts?.map(([a]) => a).join(" ") ?? "";
        expect(split(pieces), his.says).toEqual(split(his.says));
      }
    }
  });
  test("nobody asks who one is or where one lives", () => {
    for (const { says } of all.his)
      expect(says).not.toMatch(
        /your (name|age|school|home|family|mother|father|phone)|how old|where do you/i,
      );
  });
  test("every sentence and every word has a clip in the voice of whoever says it, and the mouth moves with it", () => {
    const has = (part: string, clip: string) => {
      const [from = 0, to = 0] = spoken[part]?.[clip] ?? [];
      expect(to - from, clip).toBeGreaterThan(0.2);
      expect((clips.mouth as Record<string, string>)[clip]?.length, clip).toBeGreaterThan(3);
    };
    for (const { id } of all.his) has("en-talk", `his-${id}`);
    for (const who of ["her", "him"])
      for (const id of [...all.mine.map((l) => l.id), ...all.words]) has(`en-talk-${who}`, `${who}-${id}`);
  });
});

describe("how it goes", () => {
  /** Says this, and builds its sentence with a miss at each word. */
  const through = (chat: Chat, reply: Reply) => {
    chat.pick(reply);
    expect(chat.phase).toBe("mine");
    chat.said();
    if (reply.words) {
      expect(chat.builds).toBe(true);
      expect(chat.words.map((w) => w.id)).not.toEqual(reply.words.map((w) => w.id));
      expect(new Set(chat.words)).toEqual(new Set(reply.words));
      for (const [i, { id }] of reply.words.entries()) {
        const late = reply.words[i + 1];
        if (late) {
          expect(chat.word(late.id)).toBe("wrong");
          expect(chat.glows).toBeUndefined();
          expect(chat.word(late.id)).toBe("wrong");
          // Only where to begin shows itself. The rest one finds alone.
          expect(chat.glows).toBe(i ? undefined : id);
        }
        expect(chat.word(id)).toBe("right");
        if (late) expect(chat.word(id)).toBe("had");
      }
      expect(chat.phase).toBe("mine");
      chat.said();
    }
    expect(chat.phase).toBe("then");
    chat.next();
  };
  test("every answer leads to the end, in every talk", () => {
    for (let n = 0; n < 8; n++)
      for (const i of [0, 1, 2]) {
        const chat = new Chat(talking(n, n % 3 ? everyone : nobody));
        for (let turn = 0; turn < chat.talking.turns.length; turn++) {
          const { replies } = chat;
          through(chat, (replies[i] ?? replies[0]) as Reply);
        }
        expect(chat.phase).toBe("done");
      }
  });
  test("whoever leaves in the middle comes back to the same place, and isn't stuck", () => {
    const chat = new Chat(talking(0, nobody));
    const reply = chat.replies[1] as Reply;
    chat.pick(reply);
    chat.back();
    expect([chat.phase, chat.turn.id]).toEqual(["ask", "hello"]);
    chat.pick(reply);
    chat.said();
    chat.back();
    expect([chat.phase, chat.turn.id]).toEqual(["ask", "want"]);
    chat.pick(chat.replies[0] as Reply);
    chat.said();
    for (const { id } of chat.order) chat.word(id);
    chat.back();
    expect([chat.phase, chat.builds, chat.got]).toEqual(["ask", true, 0]);
  });
  test("the first talk is always the one that an owner saw, and the next one never opens like the one before", () => {
    const first = talking(0, everyone).turns;
    expect(first.map((t) => t.his.id)).toEqual(["hello", "want-apple-milk", "you-ask", "bye"]);
    expect(first[2]?.replies.map((r) => r.mine.id)).toEqual(["name", "where-hat", "like-books"]);
    for (let n = 0; n < 9; n++)
      expect(talking(n, everyone).turns[0]?.his.id).not.toBe(talking(n + 1, everyone).turns[0]?.his.id);
  });
  test("he offers only what was met at the stall", () => {
    for (let n = 1; n < 9; n++) {
      expect(talking(n, nobody).turns[1]?.his.id).toBe("want-apple-milk");
      const met = talking(n, { has: (id) => ["banana", "bread"].includes(id) });
      expect(met.turns[1]?.his.id).toBe("want-banana-bread");
      expect(met.shelf).toBe("food");
    }
  });
});

describe("where it is", () => {
  test("the friend is somebody of the world, and never the one who plays", () => {
    for (const { id } of characters) {
      expect(friendOf(id)).not.toBe(id);
      expect(characters.some((c) => c.id === friendOf(id))).toBe(true);
    }
  });
  test("everybody who can play has pictures for the circles", () => {
    for (const { id } of characters) expect(existsSync(path(pictures[id] ?? "none")), id).toBe(true);
  });
  test("the circles don't touch each other or the friend", () => {
    for (const up of [true, false])
      for (const words of [true, false]) {
        const all = [...places(up, words).map(onGround), FRIEND];
        all.forEach(([x, z], i) => {
          for (const [a, b] of all.slice(i + 1)) expect(Math.hypot(x - a, z - b)).toBeGreaterThan(1.04);
        });
      }
  });
  test("a long sentence is cut near its middle, and best after a full stop", () => {
    expect(inLines("Hello! How are you?", 19)).toEqual(["Hello! How are you?"]);
    expect(inLines("OK. Let's talk slowly.", 19)).toEqual(["OK. Let's", "talk slowly."]);
    expect(inLines("Good! I am happy too!", 19)).toEqual(["Good!", "I am happy too!"]);
    expect(inLines("Sorry? Say it again, please!", 19)).toHaveLength(2);
  });
});
