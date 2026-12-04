# Repeats: her list, the writer's list, and the check — 3 December

Working notes, not the record. Built on Phil's choice of 1 and 2 (3 December)
and his rulings on items 1–6.

## What was built

- `src/cards/said.js`. Not wired into `prompt.js`, because item three is held (item 1).
  - **Her list** (`say`, `believes`): what she has said in this call, and the
    facts she believes she has given (Phil, item 3). Each comes back as a
    degree that fades at `RETAIN.ownWords` a turn. The fixed kinds of sentence
    I proposed were dropped: Phil said they were too finite and would cause
    repetition themselves.
  - **The writer's list** (`write`): every phrase written, with who it was
    written for. It never fades (item 2).
  - **The check** (`repeats`, `review`): four words in a row (item 4).
    - Kept phrases break a run.
    - A writer repeat always sends the line back.
    - Her own repeat goes to her sheet to be excused (item 5).
    - One rewrite, then the line is kept and logged (item 6).
- `src/cards/said.test.js`: 22 tests.
- `scripts/repeatCheck.js`: runs the writer's list over the 280 lines from the
  24 November baggage runs, in the order they were written.

**Claude's, beyond the six rulings:**

- The writer's list counts a phrase only when it was written for *another*
  caller. A caller saying her own words again is her list's job. Without
  this, the writer's list would send back every repeat that her sheet excuses.
- A sentence end breaks a run, the same as a kept phrase.

## Measurements

The writer's list as ruled would send back **215 of 280 lines** (77%). Most
of what it catches is ordinary speech, not one writer's habits:

| Times | Phrase |
|---|---|
| 29 | could you tell me |
| 23 | can you tell me |
| 23 | where it's got to |
| 18 | you need from me |
| 18 | i'm not sure what |
| 15 | i have the order |
| 14 | to be able to |
| 12 | i don't know if |

These lines are not a fair sample of a live game. They come from tests in
which every caller faced the same two situations, round after round, so they
overstate the problem. They do not remove it.

The same lines counted under the alternatives put to Phil. Each cell is the
number of the 280 lines that would be sent back:

| A phrase counts once it has been written for | Over everything | Over the last 40 lines | Over the last 20 lines |
|---|---|---|---|
| 1 other caller | 215 | 82 | 57 |
| 2 other callers | 137 | 29 | 13 |
| 3 other callers | 64 | 8 | 0 |

## Phil's rulings on the two problems, and what changed — 3 December

- **The writer's list:** a phrase counts once it has been written for at
  least two other callers within the last 40 lines. This replaces "never
  fades" from item 2. It also settles my unraised rule that only *other*
  callers count. The script now gives **29 of 280** lines sent back, matching
  the table above. Still caught most: "can you tell me" (9), "you tell me
  where" (9), "where it's got to" (3).
- **Her own repeats:** never sent back. `review` now returns them as `hers`,
  each with how strongly she believes she said it. The generator is told it
  is a repeat, and her belief shapes how she says it. Putting that into words
  is part of the prompt wiring, which waits on item three.
- **Can she believe she said something she never did:** yes. Not built yet:
  the inventions it needs were put to Phil first.

## Her believing she said what she never did — built 3 December

Phil approved the five proposals ("Ok."):

1. Only a fact she has and has not given.
2. A degree from what she knows going in, rule 53's belief that it is in the
   system, and her accuracy count.
3. It comes up when the fact is asked for or she would give it. The caller
   decides that moment: wiring, held with item three.
4. Held and faded like what she really said.
5. The agent's words can become hers, fading at the dialogue rate.

`leanToMisremember`, `misremember` and `hear` in `src/cards/said.js`, with tests.

**Claude's guesses, as every number in `answer.js` is a guess:**

- The three parts of the lean weigh equally (`MISREMEMBER`).
- Accuracy counts fully at two spreads below her usual and not at all at two
  above.
- The agent's words taken as hers start at the same lean as a misremembered
  fact.

## The three guesses, ruled — 3 December

Phil asked why the guesses were global and binary. They were: one set of
weights for every customer, flat ends on accuracy, and one fixed strength for
every line the agent says. His rulings:

- **1b: any one reason can push her.** Lean = 1 − (1 − knows)(1 − in
  system)(1 − inaccuracy). No weights; the strongest reason counts most. The
  obvious reading, where each part weighs itself, was rejected before it was
  built: raising a weak part could lower her lean.
- **2a ("I guess"): an S-shaped curve for accuracy.** It is 0.5 at her
  usual. Accuracy already arrives in spreads of her own curve, which was 2c.
  2b could not avoid flat ends.
  **Claude's guess:** the curve's steepness, one spread per unit.
- **3c ("I think so"): agent's words taken as hers.** The starting strength is
  her lean × any of two reasons:
  - how closely the words fit what she already believes
  - how often the agent has said them

  Both are passed in as degrees until the engine can measure them (item
  three). "How soon after she speaks" is the dialogue fade itself, so it is
  not counted twice.

## The curve's starting point — 4 December

As first built, sloppiness alone gave her a 0.5 push on an ordinary answer:
far too often for something that should be unusual. On Phil's "1, I think",
the curve now starts near dark.

| Her accuracy, spreads from her usual | +2 | +1 | 0 | −1 | −2 | −3 | −4 |
|---|---|---|---|---|---|---|---|
| Push toward "I already told you" | 0.02 | 0.05 | 0.12 | 0.27 | 0.50 | 0.73 | 0.88 |

Half is placed at two spreads below her usual. That is `TAIL` in
`answer.js`, where the engine already says a count has gone into her tail,
so no new number was needed. The steepness is still Claude's guess and was
not ruled on.
