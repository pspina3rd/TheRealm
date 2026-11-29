# Baggage tests, one run per customer, three rounds — 24 November

Phil, 24 November: *"3"*, meaning one run per customer, repeated. Each run
writes one customer only, without seeing the others, under all five
conditions (Profile A, Profile B, Profile B with *knowing a lot* worked
out, Mix C, Mix D) and both categories: 10 responses. That is four
customers × three rounds = 12 Sonnet runs and 120 responses. The prompt is
the lean prompt (`docs/baggage-lean-24-nov.md`).

The measure was fixed before reading: across customers, in the same round,
category and condition, how many responses share a phrase of four or more
words with another customer, and how often the items that recurred earlier
come up. `scripts/baggageOverlap.js`, output in
`logs/baggage-24-nov/multi/overlap.txt`. Lines that failed my read are
footnoted in each run file.

## What it shows

**Shared phrases are now the language of the request.** 41 of 120 share
four words with another customer. Almost all are what any tracking call
says: *"can you tell me where it is"*, *"and it hasn't come"*, *"where it's
got to"*.

**The recurring items follow the person, round after round.**

*Offering a reference* when they know a lot:
- Wren, every round.
- Ilse, most rounds.
- Hob, one round in three (a repair slip).
- Sella, never.

*Saying they don't know* when they know little:
- Mostly Wren (certainty low) and Sella (unsure why).
- Hob, once.

*Opening with their name:* only Wren and Sella, in one round each.

*Asking what the agent needs:* Sella under Mix D, in all three rounds.

**Wren apologises in 20 of her 30 responses.** Her sheet says *"How she
talks: quick, apologetic, explains more than she needs to, thinks out
loud."* In four responses across two rounds, the apology tipped into
running herself down, and they were removed:
- *"Sorry, I'm rambling."*
- *"I know that's not much to go on."*
- *"I'd guess I'm probably not allowed."*
- *"I know it's only one order, out of a lot of them."*

**Two of Ilse's responses rest on a notebook line not yet ruled on:** the
dug-up street (one of her four flagged lines).

**Phil, 24 November:** *hesitant* replaces my *apologetic* in Wren's sheet.
The note saying why is kept here, not on her sheet, so that writers reading
her sheet are not steered by it.

## Wren with *hesitant* — 25 November

Three rounds, Wren alone, same prompt, with *hesitant* on her sheet
(`logs/baggage-24-nov/multi/wren-hesitant-round*.md`):
- **Apologies:** 10 of 30 responses, down from 20 of 30.
- **Running herself down:** one line, removed and footnoted, down from
  four.
- **A new pattern, under feeling not much valued (Profile A and Mix D):**
  four responses say *"I'm only one of the contacts on it, so I hope I'm
  allowed to ask"* or close to it. That is the position spoken aloud,
  which the prompt says it never is.

**Phil, 25 November:** the sharing-counts test is dropped (*"Sharing counts
drop it"*). What a customer offers up front is rule 53 instead.

## Wren with the tightened prompt — 25 November

Phil: *"Use solution 2"*. The prompt now says that how valued a customer
feels shows only in how they ask, never in a remark about their own
standing or whether they are allowed to ask. Results, three rounds of Wren
alone, in `logs/baggage-24-nov/multi/wren-valued-round*.md`:
- **Remarks about her standing:** 0, down from 4.
- **Apologies:** 3 of 30.
- **Running herself down:** one line, removed and footnoted.

**Ten more rounds** (Phil: three is not enough to decide), 13 in all, 130
responses:

| Measure | Apologetic (3 rounds) | Hesitant (3 rounds) | Hesitant + tightened prompt (13 rounds) |
|---|---|---|---|
| Responses | 30 | 30 | 130 |
| Remarks about her standing | — | 4 | 0 |
| Apologies | 20 | 10 | 10 (8%) |
| Running herself down | 4 | 1 | 2 (both removed) |

The count of 0 for remarks about her standing comes from a search for the
phrasings seen before, plus my read of every line flagged by it. One
regional line (*"I'm after…"*) was also fixed.
