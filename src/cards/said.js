'use strict';

const { RETAIN, TAIL } = require('./answer');

/**
 * What has been said, kept two ways, and the check a written line goes
 * through before it is spoken.
 *
 * Her list is what one customer has said in this call, as she remembers it.
 * It fades the way her memory does in answer.js: what she said is her own
 * words, so it is held at RETAIN.ownWords a turn. What it gives back is what
 * she believes she has said — the facts she believes she has given, and the
 * lines she believes she has spoken — each as a degree, never a yes or no.
 * Her belief can be wrong both ways: she can forget she said something, and
 * she can believe she said what she never did — a fact she has but has not
 * given, or the agent's words taken as hers (Phil, 3 December).
 *
 * The writer's list is the phrases the generator has written lately, and who
 * they were written for. It is there to catch one writer drifting into its own
 * phrasing across customers, which the baggage tests of 24 November found. A
 * phrase counts against a line only when it was written for at least
 * CALLERS other callers within the last WINDOW lines: kept for ever and
 * counted from one caller, it sent back 215 of the 280 baggage-test lines,
 * mostly ordinary speech (docs/repeats-3-dec.md). Phil, 3 December.
 *
 * Her own repeats are never sent back. They go to the generator marked as
 * repeats, with how strongly she believes she said them, so that her belief
 * shapes how she says it again. Phil, 3 December.
 *
 * A repeat is a run of PHRASE or more words shared with an earlier line.
 * Kept phrases never count: names, the facts of the case, her own word for
 * things, her dialect habits. They are cut out before matching, so no run can
 * cross one. Phil, 3 December, items 1–6.
 *
 * Nothing here is wired into prompt.js: item three is held. How a repeat is
 * put to the generator is part of that wiring and is not written here.
 */

/** Words in a row that make a repeat. Phil, 3 December, item 4. */
const PHRASE = 4;

/** Rewrites before a failing line is kept and logged. Phil, 3 December, item 6. */
const REWRITES = 1;

/** Her list at the start of a call. */
const EMPTY = Object.freeze({ said: Object.freeze([]) });

/** How many recent lines the writer's list holds. Phil, 3 December. */
const WINDOW = 40;

/** Other callers a phrase must have been written for to count. Phil, 3 December. */
const CALLERS = 2;

/** The writer's list before anything is written. */
const UNWRITTEN = Object.freeze({ lines: Object.freeze([]) });

/**
 * A line's words, lowercased, with each kept phrase replaced by a break.
 *
 * @param {string} text
 * @param {string[]} keep  phrases that never count as a repeat
 * @returns {string[]} words, with null where a kept phrase or a sentence end was
 */
function words(text, keep = []) {
  let s = ` ${text.toLowerCase().replace(/[’‘]/g, "'")} `;
  for (const k of [...keep].sort((a, b) => b.length - a.length)) {
    const plain = k.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').trim();
    if (!plain) continue;
    const pattern = plain.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^a-z0-9\']+');
    s = s.replace(new RegExp(`(^|[^a-z0-9'])${pattern}(?=[^a-z0-9']|$)`, 'g'), '$1 | ');
  }
  s = s.replace(/[.!?;:]+/g, ' | ').replace(/[^a-z0-9'| ]/g, ' ');
  return s.split(/\s+/).filter(Boolean).map((w) => (w === '|' ? null : w));
}

/**
 * Every run of PHRASE words in a line that does not cross a kept phrase or a
 * sentence end.
 *
 * @param {string} text
 * @param {string[]} [keep]
 * @returns {string[]} the runs, each once, in the order they occur
 */
function phrases(text, keep = []) {
  const w = words(text, keep);
  const out = new Set();
  for (let i = 0; i + PHRASE <= w.length; i += 1) {
    const run = w.slice(i, i + PHRASE);
    if (run.every(Boolean)) out.add(run.join(' '));
  }
  return [...out];
}

const clamp = (n) => Math.max(0, Math.min(1, n));

/**
 * Degrees combined so that any one of them can push her: each is a separate
 * reason, a rise in any raises the result, and the strongest counts most.
 * No weights: how much each counts comes from how strong it is on her sheet
 * (Phil, 3 December, 1b).
 *
 * @param {number[]} degrees  each 0 to 1
 * @returns {number} 0 to 1
 */
const anyOf = (degrees) => 1 - degrees.reduce((left, d) => left * (1 - clamp(d)), 1);

/**
 * How far below her usual her accuracy landed, as a degree that never stops
 * moving: an S-shaped curve rising as accuracy falls (Phil, 3 December, 2a).
 * It starts near nothing on an ordinary answer, about 0.12, and reaches half
 * where her accuracy enters the low tail of her own curve, TAIL spreads
 * below her usual (Phil, 4 December: "1, I think"), so "I already told you"
 * from carelessness alone is uncommon unless she is having a careless moment.
 * Accuracy arrives in spreads of her own curve, so a customer who usually
 * varies widely is already moved less by a big swing. The curve's steepness,
 * one spread per unit, is Claude's guess.
 */
const inaccuracyOf = (accuracy) => 1 / (1 + Math.exp(accuracy + TAIL));

/**
 * How far she leans towards believing she has said something she has not.
 *
 * A degree, never a switch: any of three reasons can push her, and the
 * strongest counts most — what she knows going in, because what is plain to
 * her she assumes she has said; her belief that it is already in the system
 * or easily found (card rule 53), because then it hardly needs saying; and
 * how far below her usual her accuracy has landed on this answer.
 *
 * @param {object} sheet
 * @param {number} sheet.knows  what she knows going in, 0 to 1 (baggage, rule 48)
 * @param {number} sheet.inSystem  how strongly she believes it is in the system
 *   or found by name, account or order date, 0 to 1 (rule 53)
 * @param {number} sheet.accuracy  her accuracy count this answer, in spreads
 *   from her usual, as drawn in answer.js
 * @returns {number} 0 to 1
 */
function leanToMisremember({ knows, inSystem, accuracy }) {
  return anyOf([knows, inSystem, inaccuracyOf(accuracy)]);
}

const entry = (fields) => Object.freeze({ line: null, facts: Object.freeze([]), degree: 1, rate: 'ownWords', ...fields });
const add = (list, e) => Object.freeze({ said: Object.freeze([...list.said, e]) });

/**
 * Her list with one more thing she has said.
 *
 * @param {{said: object[]}} list  her list so far
 * @param {{turn: number, line: string, facts?: string[]}} said  the turn, the
 *   words she spoke, and the ids of the facts the line gave
 * @returns {{said: object[]}} a new list; the old one is not changed
 */
function say(list, { turn, line, facts = [] }) {
  return add(list, entry({ turn, line, facts: Object.freeze([...facts]) }));
}

/**
 * Her list with a fact she believes she gave and never did.
 *
 * It comes up when the agent asks for the fact, or when she would otherwise
 * give it; the caller decides that moment. Only a fact she has can be
 * misremembered — a generator may not invent a fact, and nor may her memory —
 * and one she really gave needs no false belief. From then on she holds it as
 * she holds what she really said, starting at her lean and fading at
 * RETAIN.ownWords (Phil, 3 December).
 *
 * @param {{said: object[]}} list
 * @param {{turn: number, fact: string, has: string[], lean: number}} what
 *   the turn, the fact, the facts she has, and her lean from `leanToMisremember`
 * @returns {{said: object[]}} a new list, or the same one where nothing changes
 */
function misremember(list, { turn, fact, has, lean }) {
  const gave = list.said.some((e) => e.source !== 'misremembered' && e.source !== 'agent' && e.facts.includes(fact));
  if (!has.includes(fact) || gave || lean <= 0) return list;
  return add(list, entry({ turn, facts: Object.freeze([fact]), degree: clamp(lean), source: 'misremembered' }));
}

/**
 * Her list with something the agent said, which she may come to believe she
 * said herself.
 *
 * How strongly she takes them on is her lean times any of two reasons, the
 * stronger counting most (Phil, 3 December, 3c): how closely the words fit
 * what she already believes, and how often the agent has said them. Both
 * come from the call, and item three is held, so the caller gives them as
 * degrees. The third reason, how soon after she speaks, is the fade itself:
 * the entry fades at RETAIN.dialogue a turn, faster than her own words,
 * because exactly what was said to her is what fades fastest. It gives no
 * facts: it is the agent's words she half-owns, not something she told them.
 *
 * @param {{said: object[]}} list
 * @param {{turn: number, line: string, lean: number, fits: number, often: number}} heard
 *   `fits` and `often` each 0 to 1
 * @returns {{said: object[]}} a new list, or the same one where nothing is taken on
 */
function hear(list, { turn, line, lean, fits, often }) {
  const degree = clamp(lean) * anyOf([fits, often]);
  if (degree <= 0) return list;
  return add(list, entry({ turn, line, degree, rate: 'dialogue', source: 'agent' }));
}

/** How strongly she still holds an entry at `now`. */
const held = (e, now) => e.degree * RETAIN[e.rate] ** Math.max(0, now - e.turn);

/**
 * What she believes she has said, at a turn.
 *
 * Each fact she believes she gave, and each line she believes she spoke, with
 * how strongly: what she really said starts at 1 and fades at
 * RETAIN.ownWords a turn; what she misremembers starts at her lean; the
 * agent's words she has taken as hers start at her lean and fade at
 * RETAIN.dialogue. Each is held at its strongest. This is her belief, not the
 * transcript: she may no longer know she gave something, and so say it again,
 * or believe she gave what she never did, and so not — which is her, not a
 * fault.
 *
 * @param {{said: object[]}} list
 * @param {number} turn  the turn being answered
 * @returns {{facts: {id: string, degree: number}[], lines: {line: string, turn: number, degree: number}[]}}
 */
function believes(list, turn) {
  const facts = new Map();
  for (const e of list.said) {
    for (const id of e.facts) facts.set(id, Math.max(facts.get(id) || 0, held(e, turn)));
  }
  return {
    facts: [...facts].map(([id, degree]) => ({ id, degree })),
    lines: list.said.filter((e) => e.line !== null).map((e) => ({ line: e.line, turn: e.turn, degree: held(e, turn) })),
  };
}

/**
 * The writer's list with one more line written into it, for one caller.
 *
 * Only the last WINDOW lines are kept; older ones have no say.
 *
 * @param {{lines: object[]}} list
 * @param {string} line
 * @param {string} caller  whose line it is
 * @param {string[]} [keep]  that caller's kept phrases
 * @returns {{lines: {caller: string, phrases: string[]}[]}} a new list
 */
function write(list, line, caller, keep = []) {
  const entry = Object.freeze({ caller, phrases: Object.freeze(phrases(line, keep)) });
  return Object.freeze({ lines: Object.freeze([...list.lines, entry].slice(-WINDOW)) });
}

/** The other callers a phrase was written for, in the writer's list. */
const othersWith = (writer, phrase, caller) =>
  new Set(writer.lines.filter((l) => l.caller !== caller && l.phrases.includes(phrase)).map((l) => l.caller));

/**
 * The repeats in a written line, before it is spoken.
 *
 * From her list, each repeat carries how strongly she believes she said the
 * earlier line. From the writer's list, a repeat is a phrase written for at
 * least CALLERS other callers in the last WINDOW lines, and carries how many.
 *
 * @param {string} line  the line the generator wrote
 * @param {object} lists
 * @param {{said: object[]}} [lists.her]
 * @param {{lines: object[]}} [lists.writer]
 * @param {string} [lists.caller]  whose line it is
 * @param {number} lists.turn
 * @param {string[]} [lists.keep]
 * @returns {{phrase: string, from: 'her'|'writer', degree?: number, callers?: number}[]}
 */
function repeats(line, { her = EMPTY, writer = UNWRITTEN, caller, turn, keep = [] }) {
  const out = [];
  const remembered = believes(her, turn).lines;
  for (const phrase of phrases(line, keep)) {
    const earlier = remembered.filter((l) => phrases(l.line, keep).includes(phrase));
    if (earlier.length) out.push({ phrase, from: 'her', degree: Math.max(...earlier.map((l) => l.degree)) });
    const others = othersWith(writer, phrase, caller).size;
    if (others >= CALLERS) out.push({ phrase, from: 'writer', callers: others });
  }
  return out;
}

/**
 * What to do with a written line: speak it, send it back once, or keep it and
 * log it — and which of her own words it says again.
 *
 * Only the writer's repeats send a line back: no sheet excuses the writer.
 * After REWRITES attempts a failing line is kept and logged, so failures show
 * in the measurements rather than disappearing (Phil, 3 December, item 6).
 * Her own repeats never send it back; they are returned as `hers`, each with
 * how strongly she believes she said it, for the generator to be told.
 *
 * @param {string} line
 * @param {object} lists  as for `repeats`
 * @param {{attempt?: number}} [options]  rewrites already made of this line
 * @returns {{verdict: 'speak'|'rewrite'|'keep-and-log', avoid: string[], hers: {phrase: string, degree: number}[]}}
 *   `avoid` is the phrases to name to the writer when sending it back
 */
function review(line, lists, { attempt = 0 } = {}) {
  const found = repeats(line, lists);
  const avoid = found.filter((r) => r.from === 'writer').map((r) => r.phrase);
  const hers = found.filter((r) => r.from === 'her').map(({ phrase, degree }) => ({ phrase, degree }));
  if (!avoid.length) return { verdict: 'speak', avoid, hers };
  return { verdict: attempt < REWRITES ? 'rewrite' : 'keep-and-log', avoid, hers };
}

module.exports = {
  PHRASE, REWRITES, WINDOW, CALLERS, EMPTY, UNWRITTEN,
  words, phrases, leanToMisremember, say, misremember, hear, believes, write, repeats, review,
};
