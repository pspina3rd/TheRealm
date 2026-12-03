'use strict';

/**
 * Runs the writer's list from src/cards/said.js over the customers' lines in
 * the 24 November baggage runs, in the order they were written, and counts
 * how many lines it would have sent back: lines with a run of four words
 * written for at least two other callers within the last forty lines.
 *
 * Each caller's kept phrases are only their own name here; the sheets do not
 * yet list their words for things or their dialect habits.
 *
 * Usage: node scripts/repeatCheck.js
 */

const fs = require('fs');
const path = require('path');
const { UNWRITTEN, write, repeats } = require('../src/cards/said');

const DIR = path.join(__dirname, '..', 'logs', 'baggage-24-nov', 'multi');
const KEEP = { hob: ['Hob', 'Hob Tallis'], wren: ['Wren'], ilse: ['Ilse'], sella: ['Sella'] };

/** Each logged file as { caller, round, lines }, in the order written. */
function runs() {
  return fs.readdirSync(DIR)
    .map((f) => f.match(/^(hob|wren|ilse|sella)(-[a-z]+)?-round(\d+)\.md$/))
    .filter(Boolean)
    .map(([file, caller, kind = '', round]) => ({
      caller,
      order: `${kind ? 1 : 0}${kind}${String(round).padStart(3, '0')}`,
      lines: [...fs.readFileSync(path.join(DIR, file), 'utf8').matchAll(/"([^"\n]{3,})"\s*\[\d+/g)].map((m) => m[1]),
    }))
    .sort((a, b) => a.order.localeCompare(b.order) || a.caller.localeCompare(b.caller));
}

let writer = UNWRITTEN;
let total = 0;
let sentBack = 0;
const caught = {};
for (const run of runs()) {
  for (const line of run.lines) {
    const found = repeats(line, { writer, caller: run.caller, turn: 0, keep: KEEP[run.caller] });
    total += 1;
    if (found.length) sentBack += 1;
    for (const r of found) caught[r.phrase] = (caught[r.phrase] || 0) + 1;
    writer = write(writer, line, run.caller, KEEP[run.caller]);
  }
}

console.log(`${sentBack} of ${total} lines would be sent back.\n`);
console.log('Phrases caught most often:');
for (const [p, n] of Object.entries(caught).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${n}  ${p}`);
