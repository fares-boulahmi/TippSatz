// Pure-logic test of the typing state machine.  Run: npm test
import assert from "node:assert/strict";
import {
  computeStats,
  initTyping,
  typingReducer as r,
} from "../src/components/typing/typingEngine.js";

const tokens = [
  { target: "Haus" },
  { target: "der Tisch" },
  { target: "Auto" },
];
let t = 1000;
const fresh = () => initTyping(tokens);
const typeInto = (s, str) => {
  for (const ch of str)
    s = r(
      s,
      ch === " "
        ? { type: "space", now: (t += 100) }
        : { type: "char", ch, now: (t += 100) },
    );
  return s;
};
let n = 0;
const test = (name, fn) => {
  fn();
  n++;
  console.log("PASS ", name);
};

test("space on an empty word is ignored and does not start the timer", () => {
  const s = typeInto(fresh(), " ");
  assert.equal(s.current, 0);
  assert.equal(s.startedAt, null);
});
test("space moves to the next word", () =>
  assert.equal(typeInto(fresh(), "Haus ").current, 1));
test('a space inside a target ("der Tisch") is a normal character', () => {
  const s = typeInto(fresh(), "Haus der Tisch ");
  assert.equal(s.typed[1], "der Tisch");
  assert.equal(s.current, 2);
});
test("last word wrong -> not finished until space", () => {
  let s = typeInto(fresh(), "Haus der Tisch Autx");
  assert.equal(s.finishedAt, null);
  s = r(s, { type: "space", now: (t += 100) });
  assert.ok(s.finishedAt);
});
test("last word typed perfectly finishes immediately", () => {
  const s = typeInto(fresh(), "Haus der Tisch Auto");
  assert.ok(s.finishedAt);
  const st = computeStats(s);
  assert.equal(st.correctWords, 3);
  assert.equal(st.accuracy, 100);
  assert.deepEqual(st.chars, {
    correct: 19,
    incorrect: 0,
    extra: 0,
    missed: 0,
  });
});
test("accuracy is per keystroke: a corrected typo still counts", () => {
  let s = typeInto(fresh(), "Haux");
  s = r(s, { type: "backspace" });
  s = typeInto(s, "s der Tisch Auto");
  assert.ok(s.finishedAt);
  assert.ok(computeStats(s).accuracy < 100);
});
test("backspace steps back into a WRONG previous word", () => {
  let s = typeInto(fresh(), "Hous ");
  s = r(s, { type: "backspace" });
  assert.equal(s.current, 0);
  assert.equal(s.typed[0], "Hous");
});
test("backspace never steps back into a CORRECT previous word", () => {
  let s = typeInto(fresh(), "Haus ");
  s = r(s, { type: "backspace" });
  assert.equal(s.current, 1);
});
test("at most 10 extra letters per word", () => {
  const s = typeInto(fresh(), "H" + "x".repeat(30));
  assert.equal(s.typed[0].length, "Haus".length + 10);
});
test("ctrl+backspace clears the whole word", () => {
  const s = r(typeInto(fresh(), "Ha"), { type: "backspace", word: true });
  assert.equal(s.typed[0], "");
});
test("wpm counts only fully correct words", () => {
  const all = typeInto(fresh(), "Haus der Tisch Auto");
  const wrong = typeInto(fresh(), "Haux der Tisch Auto");
  assert.ok(computeStats(wrong).wpm < computeStats(all).wpm);
});
test("reset returns a clean state", () => {
  const s = r(typeInto(fresh(), "Haus "), { type: "reset", tokens });
  assert.deepEqual(s, fresh());
});

console.log(`\n${n} passed`);
