'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { RETAIN, TAIL } = require('./answer');
const {
  PHRASE, REWRITES, WINDOW, CALLERS, EMPTY, UNWRITTEN, words, phrases, leanToMisremember, say, misremember, hear, believes, write, repeats, review,
} = require('./said');

const near = (a, b) => Math.abs(a - b) < 1e-9;
const SWEEP = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const rising = (list) => list.every((v, i) => i === 0 || v > list[i - 1]);
const falling = (list) => list.every((v, i) => i === 0 || v < list[i - 1]);
/** A writer's list with each line written for its caller, in order. */
const written = (...pairs) => pairs.reduce((w, [line, caller]) => write(w, line, caller), UNWRITTEN);
const ASK = 'I was wondering if you could help';

test('a repeat is four words in a row', () => {
  assert.strictEqual(PHRASE, 4);
  assert.deepStrictEqual(phrases('I sent it out'), ['i sent it out']);
  assert.deepStrictEqual(phrases('I sent it'), []);
  assert.deepStrictEqual(phrases('I sent it out today'), ['i sent it out', 'sent it out today']);
});

test('case, curly apostrophes and punctuation inside a sentence do not hide a repeat', () => {
  assert.deepStrictEqual(phrases('I’ve the SLIP, here now'), phrases("i've the slip here now"));
});

test('a run never crosses a sentence end', () => {
  assert.deepStrictEqual(phrases('It went out. I want it back'), ['i want it back']);
});

test('a kept phrase breaks a run, so names and her own words never count', () => {
  assert.deepStrictEqual(phrases('I asked Greta next door about it', ['Greta next door']), []);
  assert.deepStrictEqual(phrases('can you transfer it to Pell please', ['transfer']), ['it to pell please']);
});

test('a kept phrase matches whole words only', () => {
  // "order" kept must not cut "ordered" in half.
  assert.deepStrictEqual(words('I ordered it', ['order']), ['i', 'ordered', 'it']);
});

test('a kept phrase with regex characters in it is matched literally', () => {
  assert.deepStrictEqual(words('the (blue) pack is late', ['(blue)']), ['the', null, 'pack', 'is', 'late']);
});

test('the longer kept phrase wins where two overlap', () => {
  assert.deepStrictEqual(words('ask Greta next door', ['Greta', 'Greta next door']), ['ask', null]);
});

test('say returns a new list and leaves the old one alone', () => {
  const one = say(EMPTY, { turn: 1, line: 'It went out on Monday.', facts: ['sent-monday'] });
  assert.strictEqual(EMPTY.said.length, 0);
  assert.strictEqual(one.said.length, 1);
  const two = say(one, { turn: 2, line: 'Where is it?' });
  assert.strictEqual(one.said.length, 1);
  assert.deepStrictEqual(two.said[1].facts, []);
});

test('what she believes she has said fades at her own-words rate', () => {
  const list = say(EMPTY, { turn: 1, line: 'It went out on Monday.', facts: ['sent-monday'] });
  assert.ok(near(believes(list, 1).facts[0].degree, 1));
  assert.ok(near(believes(list, 4).facts[0].degree, RETAIN.ownWords ** 3));
  assert.ok(near(believes(list, 4).lines[0].degree, RETAIN.ownWords ** 3));
});

test('a fact given twice is held at its latest giving, not its first', () => {
  const list = say(say(EMPTY, { turn: 1, line: 'a', facts: ['f'] }), { turn: 5, line: 'b', facts: ['f'] });
  const [fact] = believes(list, 6).facts;
  assert.ok(near(fact.degree, RETAIN.ownWords));
});

test('belief is a degree, never cut to yes or no', () => {
  const list = say(EMPTY, { turn: 1, line: 'a', facts: ['f'] });
  const degrees = [2, 3, 6, 12].map((t) => believes(list, t).facts[0].degree);
  assert.ok(degrees.every((d, i) => d > 0 && d < 1 && (i === 0 || d < degrees[i - 1])));
});

test('a turn before the line was said does not raise her belief above 1', () => {
  const list = say(EMPTY, { turn: 3, line: 'a', facts: ['f'] });
  assert.strictEqual(believes(list, 1).facts[0].degree, 1);
});

test('the writer\'s list keeps only the last WINDOW lines, and leaves the old list alone', () => {
  assert.strictEqual(WINDOW, 40);
  const one = write(UNWRITTEN, ASK, 'hob');
  assert.strictEqual(UNWRITTEN.lines.length, 0);
  assert.strictEqual(one.lines.length, 1);
  let w = one;
  for (let i = 0; i < WINDOW + 5; i += 1) w = write(w, `line ${i}`, 'ilse');
  assert.strictEqual(w.lines.length, WINDOW);
  assert.strictEqual(w.lines[0].caller, 'ilse');
});

test('a phrase from one other caller does not count: that is ordinary speech, not drift', () => {
  assert.strictEqual(CALLERS, 2);
  assert.deepStrictEqual(repeats('I was wondering if it came', { writer: written([ASK, 'hob']), caller: 'wren', turn: 1 }), []);
});

test('a phrase from one other caller written twice still counts as one caller', () => {
  const writer = written([ASK, 'hob'], [ASK, 'hob']);
  assert.deepStrictEqual(repeats('I was wondering if it came', { writer, caller: 'wren', turn: 1 }), []);
});

test('a phrase from two other callers counts, with how many', () => {
  const writer = written([ASK, 'hob'], [ASK, 'ilse']);
  assert.deepStrictEqual(repeats('I was wondering if it came', { writer, caller: 'wren', turn: 1 }),
    [{ phrase: 'i was wondering if', from: 'writer', callers: 2 }]);
});

test('the caller\'s own earlier use is not counted among the other callers', () => {
  const writer = written([ASK, 'hob'], [ASK, 'wren']);
  assert.deepStrictEqual(repeats('I was wondering if it came', { writer, caller: 'wren', turn: 1 }), []);
});

test('a phrase older than the window no longer counts', () => {
  let writer = written([ASK, 'hob'], [ASK, 'ilse']);
  for (let i = 0; i < WINDOW - 1; i += 1) writer = write(writer, `filler ${i}`, 'sella');
  assert.strictEqual(repeats('I was wondering if', { writer, caller: 'wren', turn: 1 }).length, 0);
  // One filler line fewer and both callers are still inside the window.
  let near40 = written([ASK, 'hob'], [ASK, 'ilse']);
  for (let i = 0; i < WINDOW - 2; i += 1) near40 = write(near40, `filler ${i}`, 'sella');
  assert.strictEqual(repeats('I was wondering if', { writer: near40, caller: 'wren', turn: 1 }).length, 1);
});

test('her list catches her own earlier words, with how strongly she believes she said them', () => {
  const her = say(EMPTY, { turn: 1, line: 'The pack went out on Monday.' });
  const [r] = repeats('Like I said, the pack went out on Monday', { her, turn: 3 });
  assert.strictEqual(r.from, 'her');
  assert.ok(near(r.degree, RETAIN.ownWords ** 2));
});

test('her repeat takes the strongest of the earlier lines it matches', () => {
  const her = say(say(EMPTY, { turn: 1, line: 'the pack went out' }), { turn: 4, line: 'the pack went out' });
  const [r] = repeats('the pack went out', { her, turn: 5 });
  assert.ok(near(r.degree, RETAIN.ownWords));
});

test('review speaks a line with no repeats', () => {
  assert.deepStrictEqual(review('Where is it now?', { turn: 1 }), { verdict: 'speak', avoid: [], hers: [] });
});

test('review never sends back her own repeat: it is spoken, and marked with her belief', () => {
  const her = say(EMPTY, { turn: 1, line: 'the pack went out on Monday' });
  const out = review('the pack went out on Monday', { her, turn: 2 });
  assert.strictEqual(out.verdict, 'speak');
  assert.deepStrictEqual(out.hers.map((h) => h.phrase), ['the pack went out', 'pack went out on', 'went out on monday']);
  assert.ok(out.hers.every((h) => near(h.degree, RETAIN.ownWords)));
});

test('review sends a writer repeat back, and still reports her own repeats in the same line', () => {
  const her = say(EMPTY, { turn: 1, line: 'I was wondering if' });
  const writer = written([ASK, 'hob'], [ASK, 'ilse']);
  const out = review('I was wondering if', { her, writer, caller: 'wren', turn: 2 });
  assert.strictEqual(out.verdict, 'rewrite');
  assert.deepStrictEqual(out.avoid, ['i was wondering if']);
  assert.strictEqual(out.hers.length, 1);
});

test('after one rewrite a failing line is kept and logged, not sent back for ever', () => {
  assert.strictEqual(REWRITES, 1);
  const lists = { writer: written([ASK, 'hob'], [ASK, 'ilse']), caller: 'wren', turn: 1 };
  assert.strictEqual(review('I was wondering if', lists, { attempt: 0 }).verdict, 'rewrite');
  assert.strictEqual(review('I was wondering if', lists, { attempt: 1 }).verdict, 'keep-and-log');
});

test('her lean to misremember rises with each of the three, wherever the others sit', () => {
  for (const others of [0.1, 0.5, 0.9]) {
    const at = (field, v) => leanToMisremember({ knows: others, inSystem: others, accuracy: 0, [field]: v });
    assert.ok(rising(SWEEP.map((v) => at('knows', v))), `knows, others at ${others}`);
    assert.ok(rising(SWEEP.map((v) => at('inSystem', v))), `inSystem, others at ${others}`);
    assert.ok(falling(SWEEP.map((v) => at('accuracy', v * 6 - 3))), `accuracy, others at ${others}`);
  }
});

test('raising a weak reason never lowers her lean, as a self-weighted average would', () => {
  const weak = leanToMisremember({ knows: 0.9, inSystem: 0.9, accuracy: 3 });
  const less = leanToMisremember({ knows: 0.9, inSystem: 0.9, accuracy: 2.5 });
  assert.ok(less > weak);
});

test('the strongest reason counts most, and her lean never passes 1', () => {
  const strong = leanToMisremember({ knows: 0.9, inSystem: 0, accuracy: 10 });
  assert.ok(strong >= 0.9 && strong < 1);
  assert.ok(leanToMisremember({ knows: 1, inSystem: 1, accuracy: -50 }) <= 1);
  assert.ok(near(leanToMisremember({ knows: 0, inSystem: 0, accuracy: -TAIL }), 0.5));
});

test('accuracy never stops moving her lean, even far out on her curve', () => {
  const far = [-8, -5, -3, 3, 5, 8].map((z) => leanToMisremember({ knows: 0, inSystem: 0, accuracy: z }));
  assert.ok(falling(far));
});

test('out-of-range sheet values are held between 0 and 1', () => {
  assert.ok(near(leanToMisremember({ knows: 5, inSystem: -5, accuracy: 0 }), 1));
  assert.ok(near(leanToMisremember({ knows: -5, inSystem: -5, accuracy: -TAIL }), 0.5));
});

test('she can believe she gave a fact she has and never gave, held at her lean', () => {
  const list = misremember(EMPTY, { turn: 2, fact: 'order-date', has: ['order-date'], lean: 0.6 });
  assert.strictEqual(EMPTY.said.length, 0);
  const [fact] = believes(list, 2).facts;
  assert.deepStrictEqual(fact, { id: 'order-date', degree: 0.6 });
  assert.ok(near(believes(list, 4).facts[0].degree, 0.6 * RETAIN.ownWords ** 2));
  assert.deepStrictEqual(believes(list, 2).lines, []);
});

test('she never misremembers giving a fact she does not have', () => {
  const list = misremember(EMPTY, { turn: 2, fact: 'order-date', has: ['bag-number'], lean: 0.9 });
  assert.strictEqual(list, EMPTY);
});

test('a fact she really gave is not misremembered on top', () => {
  const gave = say(EMPTY, { turn: 1, line: 'It was the third.', facts: ['order-date'] });
  assert.strictEqual(misremember(gave, { turn: 2, fact: 'order-date', has: ['order-date'], lean: 0.9 }), gave);
});

test('a lean of 0 changes nothing', () => {
  assert.strictEqual(misremember(EMPTY, { turn: 1, fact: 'f', has: ['f'], lean: 0 }), EMPTY);
  assert.strictEqual(hear(EMPTY, { turn: 1, line: 'shall I transfer it', lean: 0, fits: 1, often: 1 }), EMPTY);
  assert.strictEqual(hear(EMPTY, { turn: 1, line: 'shall I transfer it', lean: 1, fits: 0, often: 0 }), EMPTY);
});

test('a misremembered fact she then really gives is held at the real giving', () => {
  const list = say(misremember(EMPTY, { turn: 1, fact: 'f', has: ['f'], lean: 0.3 }), { turn: 3, line: 'x', facts: ['f'] });
  assert.strictEqual(believes(list, 3).facts[0].degree, 1);
});

test('the agent\'s words taken as hers fade faster than her own, and give no facts', () => {
  const said = say(EMPTY, { turn: 1, line: 'the pack went out on Monday' });
  const heard = hear(EMPTY, { turn: 1, line: 'the pack went out on Monday', lean: 1, fits: 1, often: 0 });
  assert.ok(believes(heard, 3).lines[0].degree < believes(said, 3).lines[0].degree);
  assert.ok(near(believes(heard, 3).lines[0].degree, RETAIN.dialogue ** 2));
  assert.deepStrictEqual(believes(heard, 3).facts, []);
});

test('the agent\'s words she has taken as hers come back as her own repeat when she says them', () => {
  const her = hear(EMPTY, { turn: 1, line: 'send it back to the depot', lean: 0.5, fits: 1, often: 0 });
  const out = review('I said send it back to the depot', { her, turn: 2 });
  assert.strictEqual(out.verdict, 'speak');
  assert.ok(out.hers.length > 0 && out.hers.every((h) => near(h.degree, 0.5 * RETAIN.dialogue)));
});

test('how strongly she takes the agent\'s words on is her lean times either reason, the stronger counting most', () => {
  const taken = (fits, often, lean = 0.8) => {
    const list = hear(EMPTY, { turn: 1, line: 'shall I transfer it', lean, fits, often });
    return list === EMPTY ? 0 : believes(list, 1).lines[0].degree;
  };
  assert.ok(near(taken(0.5, 0), 0.4));
  assert.ok(near(taken(0.5, 0.5), 0.8 * 0.75));
  assert.ok(rising(SWEEP.map((v) => taken(v, 0.3))));
  assert.ok(rising(SWEEP.map((v) => taken(0.3, v))));
  assert.ok(rising(SWEEP.map((v) => taken(0.5, 0.5, v))));
});

test('carelessness alone gives only a small push on an ordinary answer', () => {
  const ordinary = leanToMisremember({ knows: 0, inSystem: 0, accuracy: 0 });
  assert.ok(ordinary > 0.1 && ordinary < 0.15);
  assert.ok(leanToMisremember({ knows: 0, inSystem: 0, accuracy: -1 }) < 0.5);
  assert.ok(leanToMisremember({ knows: 0, inSystem: 0, accuracy: -3 }) > 0.5);
});
