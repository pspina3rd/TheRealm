'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { RETAIN } = require('./answer');
const {
  PHRASE, REWRITES, EMPTY, UNWRITTEN, words, phrases, say, believes, write, repeats, review,
} = require('./said');

const near = (a, b) => Math.abs(a - b) < 1e-9;
const never = () => false;
const always = () => true;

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

test('the writer\'s list records who each phrase was written for, and leaves the old list alone', () => {
  const one = write(UNWRITTEN, 'I sent it out', 'hob');
  const two = write(one, 'I sent it out again', 'wren');
  assert.deepStrictEqual(UNWRITTEN.phrases, {});
  assert.deepStrictEqual(one.phrases['i sent it out'], ['hob']);
  assert.deepStrictEqual(two.phrases['i sent it out'], ['hob', 'wren']);
  assert.deepStrictEqual(write(two, 'I sent it out', 'hob').phrases['i sent it out'], ['hob', 'wren']);
});

test('the writer\'s list catches a phrase written for another caller, at full degree however old', () => {
  const writer = write(UNWRITTEN, 'I was wondering if you could help', 'hob');
  const found = repeats('Hi, I was wondering if it came', { writer, caller: 'wren', turn: 40 });
  assert.deepStrictEqual(found, [{ phrase: 'i was wondering if', from: 'writer', degree: 1 }]);
});

test('the writer\'s list does not catch a caller\'s own phrase: that is her list\'s business', () => {
  const writer = write(UNWRITTEN, 'I was wondering if you could help', 'hob');
  assert.deepStrictEqual(repeats('I was wondering if it came', { writer, caller: 'hob', turn: 2 }), []);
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
  assert.deepStrictEqual(review('Where is it now?', { turn: 1 }, { excused: never }), { verdict: 'speak', repeats: [], avoid: [] });
});

test('review sends a writer repeat back even when her sheet would excuse her own repeats', () => {
  const writer = write(UNWRITTEN, 'I was wondering if you could help', 'hob');
  const out = review('I was wondering if it came', { writer, caller: 'wren', turn: 1 }, { excused: always });
  assert.strictEqual(out.verdict, 'rewrite');
  assert.deepStrictEqual(out.avoid, ['i was wondering if']);
});

test('review lets her sheet excuse a repeat of her own words, and passes the degree to it', () => {
  const her = say(EMPTY, { turn: 1, line: 'the pack went out on Monday' });
  const seen = [];
  const excused = (r) => { seen.push(r.degree); return r.degree < 0.5; };
  assert.strictEqual(review('the pack went out on Monday', { her, turn: 2 }, { excused }).verdict, 'rewrite');
  assert.strictEqual(review('the pack went out on Monday', { her, turn: 9 }, { excused }).verdict, 'speak');
  assert.ok(seen.every((d) => d > 0 && d <= 1));
});

test('after one rewrite a failing line is kept and logged, not sent back for ever', () => {
  assert.strictEqual(REWRITES, 1);
  const writer = write(UNWRITTEN, 'I was wondering if you could help', 'hob');
  const lists = { writer, caller: 'wren', turn: 1 };
  assert.strictEqual(review('I was wondering if', lists, { excused: never, attempt: 0 }).verdict, 'rewrite');
  assert.strictEqual(review('I was wondering if', lists, { excused: never, attempt: 1 }).verdict, 'keep-and-log');
});

test('a phrase caught by both lists is named to the writer once', () => {
  const her = say(EMPTY, { turn: 1, line: 'I was wondering if' });
  const writer = write(UNWRITTEN, 'I was wondering if', 'hob');
  const out = review('I was wondering if', { her, writer, caller: 'wren', turn: 2 }, { excused: never });
  assert.strictEqual(out.repeats.length, 2);
  assert.deepStrictEqual(out.avoid, ['i was wondering if']);
});
