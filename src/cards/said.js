'use strict';

const { RETAIN } = require('./answer');

/**
 * What has been said, kept two ways, and the check a written line goes
 * through before it is spoken.
 *
 * Her list is what one customer has said in this call, as she remembers it.
 * It fades the way her memory does in answer.js: what she said is her own
 * words, so it is held at RETAIN.ownWords a turn. What it gives back is what
 * she believes she has said — the facts she believes she has given, and the
 * lines she believes she has spoken — each as a degree, never a yes or no.
 *
 * The writer's list is every phrase the generator has written, across every
 * caller. It never fades, because it is nobody's memory: it is there to catch
 * one writer drifting into its own phrasing across customers, which the
 * baggage tests of 24 November found.
 *
 * A repeat is a run of PHRASE or more words shared with an earlier line.
 * Kept phrases never count: names, the facts of the case, her own word for
 * things, her dialect habits. They are cut out before matching, so no run can
 * cross one. Phil, 3 December, items 1–6.
 *
 * Nothing here is wired into prompt.js: item three is held.
 */

/** Words in a row that make a repeat. Phil, 3 December, item 4. */
const PHRASE = 4;

/** Rewrites before a failing line is kept and logged. Phil, 3 December, item 6. */
const REWRITES = 1;

/** Her list at the start of a call. */
const EMPTY = Object.freeze({ said: Object.freeze([]) });

/** The writer's list before anything is written. */
const UNWRITTEN = Object.freeze({ phrases: Object.freeze({}) });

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

/**
 * Her list with one more thing she has said.
 *
 * @param {{said: object[]}} list  her list so far
 * @param {{turn: number, line: string, facts?: string[]}} entry  the turn, the
 *   words she spoke, and the ids of the facts the line gave
 * @returns {{said: object[]}} a new list; the old one is not changed
 */
function say(list, { turn, line, facts = [] }) {
  const entry = Object.freeze({ turn, line, facts: Object.freeze([...facts]) });
  return Object.freeze({ said: Object.freeze([...list.said, entry]) });
}

/** How strongly she still holds something she said on `then`, at `now`. */
const held = (then, now) => RETAIN.ownWords ** Math.max(0, now - then);

/**
 * What she believes she has said, at a turn.
 *
 * Each fact she gave, and each line she spoke, with how strongly she believes
 * she said it: 1 on the turn she said it, fading at RETAIN.ownWords a turn
 * after. A fact given more than once is held at its most recent giving. This
 * is her belief, not the transcript: a fact she gave long ago may be one she
 * no longer knows she gave, and so says again — which is her, not a fault.
 *
 * @param {{said: object[]}} list
 * @param {number} turn  the turn being answered
 * @returns {{facts: {id: string, degree: number}[], lines: {line: string, turn: number, degree: number}[]}}
 */
function believes(list, turn) {
  const facts = new Map();
  for (const e of list.said) {
    for (const id of e.facts) facts.set(id, Math.max(facts.get(id) || 0, held(e.turn, turn)));
  }
  return {
    facts: [...facts].map(([id, degree]) => ({ id, degree })),
    lines: list.said.map((e) => ({ line: e.line, turn: e.turn, degree: held(e.turn, turn) })),
  };
}

/**
 * The writer's list with one more line written into it, for one caller.
 *
 * Each phrase is kept with the callers it was written for, because what the
 * list catches is the writer's phrasing turning up in another person's mouth.
 * A caller saying her own words again is her list's business, not this one.
 *
 * @param {{phrases: Object<string, string[]>}} list
 * @param {string} line
 * @param {string} caller  whose line it is
 * @param {string[]} [keep]  that caller's kept phrases
 * @returns {{phrases: Object<string, string[]>}} a new list
 */
function write(list, line, caller, keep = []) {
  const next = { ...list.phrases };
  for (const p of phrases(line, keep)) {
    const by = next[p] || [];
    if (!by.includes(caller)) next[p] = Object.freeze([...by, caller]);
  }
  return Object.freeze({ phrases: Object.freeze(next) });
}

/**
 * The repeats in a written line, before it is spoken.
 *
 * Against her list, each repeat carries how strongly she believes she said
 * the earlier line; whether that, or her sheet, excuses it is not decided
 * here (see `review`). Against the writer's list a repeat is a phrase already
 * written for another caller, and carries degree 1: nothing fades there.
 *
 * @param {string} line  the line the generator wrote
 * @param {object} lists
 * @param {{said: object[]}} [lists.her]
 * @param {{phrases: Object<string, string[]>}} [lists.writer]
 * @param {string} [lists.caller]  whose line it is
 * @param {number} lists.turn
 * @param {string[]} [lists.keep]
 * @returns {{phrase: string, from: 'her'|'writer', degree: number}[]}
 */
function repeats(line, { her = EMPTY, writer = UNWRITTEN, caller, turn, keep = [] }) {
  const out = [];
  const mine = phrases(line, keep);
  const remembered = believes(her, turn).lines;
  for (const phrase of mine) {
    const earlier = remembered.filter((l) => phrases(l.line, keep).includes(phrase));
    if (earlier.length) out.push({ phrase, from: 'her', degree: Math.max(...earlier.map((l) => l.degree)) });
    if ((writer.phrases[phrase] || []).some((c) => c !== caller)) out.push({ phrase, from: 'writer', degree: 1 });
  }
  return out;
}

/**
 * What to do with a written line: speak it, send it back once, or keep it and
 * log it.
 *
 * A repeat of the writer's own phrasing always sends the line back: no sheet
 * excuses the writer. A repeat of her own earlier words is passed to
 * `excused`, which is where her sheet decides — she has forgotten saying it,
 * she wants things repeated, or the agent is pressing her on something she
 * barely answered (Phil, 3 December, item 5). After REWRITES attempts a
 * failing line is kept and logged, so failures show in the measurements
 * rather than disappearing (item 6).
 *
 * @param {string} line
 * @param {object} lists  as for `repeats`
 * @param {object} [options]
 * @param {number} [options.attempt]  rewrites already made of this line
 * @param {(r: {phrase: string, degree: number}) => boolean} options.excused
 *   whether her sheet excuses a repeat of her own words
 * @returns {{verdict: 'speak'|'rewrite'|'keep-and-log', repeats: object[], avoid: string[]}}
 *   `avoid` is the phrases to name to the writer when sending it back
 */
function review(line, lists, { attempt = 0, excused }) {
  const found = repeats(line, lists).filter((r) => r.from === 'writer' || !excused(r));
  if (!found.length) return { verdict: 'speak', repeats: [], avoid: [] };
  const avoid = [...new Set(found.map((r) => r.phrase))];
  return { verdict: attempt < REWRITES ? 'rewrite' : 'keep-and-log', repeats: found, avoid };
}

module.exports = { PHRASE, REWRITES, EMPTY, UNWRITTEN, words, phrases, say, believes, write, repeats, review };
