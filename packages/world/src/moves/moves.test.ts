import { describe, expect, it } from "vitest";
import { Climb, LIMBS, REACH, type Wall } from "./climb";
import { FROM_WALL, HIPS, Moves } from "./index";
import { Leap, untilGround } from "./leap";

const DT = 1 / 60;
const wall: Wall = {
  x: 0,
  z: -10,
  turn: 0,
  holds: (u, v) => Math.abs(u) < 5 && v > 3 && v < 14,
  out: (_, v) => (v < 7 ? 1.2 : 0.1),
  ledge: 7,
  edge: 4,
  from: -5,
  to: 5,
};
/** Steps on until it is over, and gives what happened and how long it took. */
const until = (leap: Leap, speed: number, did: string) => {
  let t = 0;
  let top = 0;
  for (; t < 5; t += DT) {
    const now = leap.step(DT, 0, speed);
    top = Math.max(top, leap.high);
    if (now === did) return { t, top };
  }
  throw new Error(`no ${did}`);
};

describe("a jump", () => {
  it("is as high and as long as what was built for it expects", () => {
    const leap = new Leap();
    leap.step(DT, 0, 5.4);
    expect(leap.press()).toBe("jump");
    const { t, top } = until(leap, 5.4, "lands");
    expect(top).toBeGreaterThan(1);
    expect(top).toBeLessThan(1.25);
    expect(t * 5.4).toBeGreaterThan(3.1);
    expect(t * 5.4).toBeLessThan(3.9);
  });
  it("knows when it will be on the ground", () => {
    const leap = new Leap();
    leap.press();
    const guess = untilGround(leap.high, leap.up);
    expect(until(leap, 0, "lands").t).toBeCloseTo(guess, 1);
  });
  it("is a somersault with a second press, which is over before the ground, and then a roll", () => {
    for (const late of [0.05, 0.2, 0.35, 0.45]) {
      const leap = new Leap();
      leap.step(DT, 0, 5.4);
      leap.press();
      for (let t = 0; t < late; t += DT) leap.step(DT, 0, 5.4);
      expect(leap.press()).toBe("flip");
      expect(leap.press()).toBe(null);
      let high = 9;
      while (leap.flip) {
        high = leap.high;
        leap.step(DT, 0, 5.4);
      }
      expect(high).toBeGreaterThan(0.1);
      until(leap, 5.4, "rolls");
    }
  });
  it("counts a press right before the ground, and forgets an early one", () => {
    const leap = new Leap();
    leap.press();
    while (untilGround(leap.high, leap.up) > 0.1) leap.step(DT, 0, 0);
    expect(leap.press()).toBe(null);
    until(leap, 0, "jumps");
    while (leap.up > 0) leap.step(DT, 0, 0);
    leap.press();
    leap.press();
    until(leap, 0, "lands");
    for (let t = 0; t < 1; t += DT) expect(leap.step(DT, 0, 0)).toBe(null);
    expect(leap.busy).toBe(false);
  });
  it("walks down a step, and falls over an edge without a jolt", () => {
    const leap = new Leap();
    leap.step(DT, 1, 2);
    leap.step(DT, 0.8, 2);
    expect(leap.phase).toBe("ground");
    leap.step(DT, 0, 2);
    expect(leap.phase).toBe("air");
    expect(leap.high).toBeGreaterThan(0.7);
    until(leap, 2, "lands");
  });
  it("comes down from however high, and always onto the feet", () => {
    const leap = new Leap();
    leap.drop(15);
    expect(until(leap, 0, "lands").t).toBeLessThan(2.5);
    expect(leap.high).toBe(0);
  });
});

describe("a swipe", () => {
  const speeds = [0, 5.4, 7.2];
  it("is a somersault from the ground, over before one is down again", () => {
    for (const speed of speeds) {
      const leap = new Leap();
      leap.step(DT, 0, speed);
      expect(leap.somersaults()).toBe("flip");
      expect(leap.phase).toBe("air");
      let most = 0;
      for (let t = 0; t < 0.3; t += DT) {
        leap.step(DT, 0, speed);
        if (leap.flip) most++;
      }
      expect(most).toBeGreaterThan(5);
      expect(leap.flip?.back).toBe(speed === 0);
      expect(leap.somersaults()).toBe(null);
      while (leap.flip) leap.step(DT, 0, speed);
      expect(leap.high).toBeGreaterThan(0);
      until(leap, speed, speed ? "rolls" : "lands");
    }
  });
  it("is a roll that gets one on, also from standing, and then one is on one's feet", () => {
    const leap = new Leap();
    leap.step(DT, 0, 0);
    expect(leap.rolls()).toBe("rolls");
    expect(leap.rolls()).toBe(null);
    let far = 0;
    for (let t = 0; t < 1; t += DT) {
      far += leap.pushes * DT;
      leap.step(DT, 0, 0);
    }
    expect(far).toBeGreaterThan(1.3);
    expect(far).toBeLessThan(1.9);
    expect(leap.busy).toBe(false);
  });
  it("rolls with the landing when it was asked for in the air, and only then", () => {
    const leap = new Leap();
    leap.step(DT, 0, 0);
    leap.jumps();
    for (let t = 0; t < 0.2; t += DT) leap.step(DT, 0, 0);
    expect(leap.rolls()).toBe(null);
    until(leap, 0, "rolls");
    for (let t = 0; t < 1; t += DT) leap.step(DT, 0, 0);
    leap.jumps();
    until(leap, 0, "lands");
  });
  it("up never turns into a somersault", () => {
    const leap = new Leap();
    leap.step(DT, 0, 5.4);
    leap.jumps();
    leap.step(DT, 0, 5.4);
    expect(leap.jumps()).toBe(null);
    for (let t = 0; t < 0.3; t += DT) leap.step(DT, 0, 5.4);
    expect(leap.flip).toBe(null);
  });
});

describe("a climb", () => {
  const sticks = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
    [0.7, 0.7],
    [-0.4, 0.2],
  ] as const;
  it("keeps hands and feet where a body can reach, whichever way one goes", () => {
    for (const [x, y] of sticks) {
      const climb = new Climb(wall, 0, 5);
      for (let t = 0; t < 2.5; t += DT) {
        climb.step(DT, x, y);
        for (const l of LIMBS) {
          const { u, v } = climb.limbs[l];
          const far = Math.hypot(u - climb.u, v - climb.v);
          expect(far).toBeLessThan(REACH[l.endsWith("Hand") ? "Hand" : "Foot"] + 0.02);
        }
      }
    }
  });
  it("always holds on with a hand and a foot", () => {
    const climb = new Climb(wall, 0, 5);
    for (let t = 0; t < 4; t += DT) {
      climb.step(DT, 0.3, 1);
      const on = LIMBS.filter((l) => climb.limbs[l].k >= 1);
      expect(on.some((l) => l.endsWith("Hand"))).toBe(true);
      expect(on.some((l) => l.endsWith("Foot"))).toBe(true);
    }
  });
  it("stays on the wall, and the body never goes through the ledge", () => {
    for (const [x, y] of sticks) {
      const climb = new Climb(wall, 0, 5);
      for (let t = 0; t < 9; t += DT) {
        climb.step(DT, x, y);
        expect(wall.holds(climb.u, climb.v)).toBe(true);
        if (climb.v < 7) expect(climb.out).toBeCloseTo(1.2);
      }
    }
  });
  it("rests in the same way wherever one stops", () => {
    const climb = new Climb(wall, 0, 8);
    for (let t = 0; t < 1.3; t += DT) climb.step(DT, 1, 0.4);
    for (let t = 0; t < 1.5; t += DT) climb.step(DT, 0, 0);
    expect(climb.limbs.LeftHand.u).toBeLessThan(climb.u);
    expect(climb.limbs.RightHand.u).toBeGreaterThan(climb.u);
    expect(climb.limbs.LeftHand.v).toBeGreaterThan(climb.v + 0.8);
  });
});

describe("a jump that counts", () => {
  const at = { x: 0, z: 0, turn: Math.PI / 2, floor: 0, speed: 0, stick: { x: 0, y: 0 } };
  const lands = (moves: Moves, now: typeof at, ask: "tap" | "aside") => {
    moves.step(DT, now);
    moves.does(ask);
    expect(moves.leads).toBe(true);
    let did: string | null = null;
    for (let t = 0; t < 2 && !did; t += DT) {
      const to = moves.step(DT, now);
      did = to.did;
      Object.assign(now, { x: to.x, z: to.z, turn: to.turn });
    }
    expect(moves.leads).toBe(false);
    return did;
  };
  it("comes down exactly where the place says, also out of a run, and never rolls on", () => {
    for (const ask of ["tap", "aside"] as const)
      for (const speed of [0, 7]) {
        const moves = new Moves();
        moves.aims = ({ x, z }) => [x + 2.41, z + 0.1];
        const now = { ...at, speed };
        expect(lands(moves, now, ask)).toBe("lands");
        expect(now.x).toBeCloseTo(2.41);
        expect(now.z).toBeCloseTo(0.1);
        lands(moves, now, ask);
        expect(now.x).toBeCloseTo(4.82);
      }
  });
  it("ends on the mark itself, also where a picture takes long and the place only moves while it is led", () => {
    for (const dt of [1 / 60, 0.05]) {
      const moves = new Moves();
      moves.aims = ({ x, z }) => [Math.floor(x + 0.2) + 1, z];
      const now = { ...at };
      for (let i = 1; i <= 4; i++) {
        moves.step(dt, now);
        moves.does();
        for (let t = 0; t < 2; t += dt) {
          const to = moves.step(dt, now);
          if (to.leads) Object.assign(now, { x: to.x, z: to.z, turn: to.turn });
        }
        expect(now.x).toBeCloseTo(i, 5);
      }
    }
  });
  it("goes on the way one walked, also after one has turned round to look at something", () => {
    const moves = new Moves();
    const ways: number[] = [];
    moves.aims = (_, way) => {
      ways.push(way);
      return null;
    };
    for (let i = 0; i < 10; i++) moves.step(DT, { ...at, x: i * 0.05, speed: 3 });
    for (let i = 0; i < 10; i++) moves.step(DT, { ...at, x: 0.45, turn: Math.PI, speed: 0 });
    moves.does();
    expect(ways[0]).toBeCloseTo(Math.PI / 2);
    // The stick says it before the feet have turned.
    const quick = new Moves();
    quick.aims = moves.aims;
    quick.step(DT, { ...at, turn: 3, stick: { x: 1, y: 0 }, heads: -1.2 });
    quick.step(DT, { ...at, turn: 3, heads: null });
    quick.does();
    expect(ways[1]).toBe(-1.2);
  });
  it("is an ordinary one where the place says nothing, and a roll never counts", () => {
    const moves = new Moves();
    moves.aims = () => null;
    moves.step(DT, at);
    moves.does();
    expect(moves.leads).toBe(false);
    const other = new Moves();
    other.aims = () => [9, 9];
    other.step(DT, at);
    other.does("down");
    expect(other.leads).toBe(false);
  });
});

describe("the button", () => {
  const at = { x: 1, z: -8.2, turn: Math.PI, floor: 0, speed: 0, stick: { x: 0, y: 0 } };
  const run = (moves: Moves, now: typeof at, seconds: number) => {
    let did = "";
    for (let t = 0; t < seconds; t += DT) {
      const to = moves.step(DT, now);
      if (to.did) did += ` ${to.did}`;
      if (moves.leads) Object.assign(now, { x: to.x, z: to.z, turn: to.turn });
    }
    return did.trim();
  };
  it("is a jump anywhere, and before a wall the way up", () => {
    const moves = new Moves();
    moves.walls = [wall];
    run(moves, { ...at, z: 0 }, 0.1);
    expect(moves.near()).toBe(null);
    run(moves, { ...at, turn: 0 }, 0.1);
    expect(moves.near()).toBe(null);
    run(moves, { ...at }, 0.1);
    expect(moves.does()).toBe("climbs");
  });
  it("gets one onto the wall, off it again, and back onto one's feet where one can walk", () => {
    const moves = new Moves();
    moves.walls = [wall];
    const now = { ...at };
    run(moves, now, 0.1);
    moves.does();
    run(moves, now, 1.2);
    expect(moves.climb).not.toBe(null);
    run(moves, Object.assign(now, { stick: { x: 0, y: 1 } }), 4);
    expect(moves.leap.high + HIPS).toBeGreaterThan(7.5);
    expect(now.z).toBeCloseTo(-10 + 0.1 + FROM_WALL, 1);
    expect(moves.does()).toBe("off");
    expect(run(moves, Object.assign(now, { stick: { x: 0, y: 0 } }), 3)).toBe("lands");
    expect(moves.busy).toBe(false);
    expect(moves.leads).toBe(false);
    expect(now.z).toBeGreaterThan(-8.5);
  });
  it("lets go with a swipe down or to the side, and up is for the stick", () => {
    for (const ask of ["down", "aside"] as const) {
      const moves = new Moves();
      moves.walls = [wall];
      const now = { ...at };
      run(moves, now, 0.1);
      expect(moves.can).toBe("climbs");
      moves.does("up");
      expect(moves.does("aside")).toBe(null);
      run(moves, now, 1.2);
      expect(moves.can).toBe("off");
      run(moves, Object.assign(now, { stick: { x: 0, y: 1 } }), 3);
      expect(moves.does("up")).toBe(null);
      expect(moves.does(ask)).toBe("off");
      run(moves, Object.assign(now, { stick: { x: 0, y: 0 } }), 0.2);
      expect(!!moves.leap.flip).toBe(ask === "aside");
      expect(run(moves, now, 3)).toBe("lands");
      expect(moves.leads).toBe(false);
    }
  });
  it("lets one climb down to the ground as well", () => {
    const moves = new Moves();
    moves.walls = [wall];
    const now = { ...at };
    run(moves, now, 0.1);
    moves.does();
    run(moves, now, 1.2);
    run(moves, Object.assign(now, { stick: { x: 0, y: -1 } }), 4);
    expect(moves.busy).toBe(false);
  });
});
