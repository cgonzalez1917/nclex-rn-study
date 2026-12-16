# Question and flashcard schema

Files live in `data/questions/`, `data/cases/`, and `data/flashcards/`. Each file is JSON. Add a new question file to `data/manifest.json` or the validator will fail. Copy an existing item of the same `type` and change the `id`. Run `node scripts/validate.mjs`.

Shared fields on every scored item:

- `id`: lowercase letters, numbers, and hyphens. Unique across questions, case items, and flashcards.
- `type`: one of `multiple-choice`, `sata`, `matrix-mc`, `matrix-mr`, `bowtie`, `dropdown-cloze`, `drag-cloze`, `highlight-text`, `highlight-table`, `ordered-response`, `numeric-entry`, `rhythm-strip`.
- `category` and `subcategory` must match:
  - `safe-effective-care` / `management-of-care`
  - `safe-effective-care` / `safety-infection`
  - `health-promotion` / `health-promotion`
  - `psychosocial` / `psychosocial`
  - `physiological` / `basic-care`
  - `physiological` / `pharmacology`
  - `physiological` / `reduction-of-risk`
  - `physiological` / `physiological-adaptation`
- `difficulty`: integer 1 (easier) through 5 (harder).
- `stem`: the question, in your own words.
- `rationale`: the overall teaching point.
- `lead` (optional): a sentence shown above an exhibit.
- `exhibit` (optional): `{ "title", "body" }`, `{ "title", "columns", "rows" }`, or `{ "title", "strip" }`. A strip is `{ "kind": "ecg", "pattern" }` or `{ "kind": "fhr", "pattern" }`. The page draws an original SVG from that spec. ECG patterns include `normal-sinus`, `sinus-bradycardia`, `sinus-tachycardia`, `atrial-fibrillation`, `atrial-flutter`, `first-degree-av-block`, `second-degree-type-i`, `second-degree-type-ii`, `third-degree`, `pvcs`, `ventricular-tachycardia`, `ventricular-fibrillation`, and `asystole`. Fetal patterns include `category-i`, `early-decelerations`, `late-decelerations`, `variable-decelerations`, `prolonged-deceleration`, and `category-iii`. The visible label does not name the pattern.
- `tags` (optional): lowercase words. Practice can filter with `practice.html?tag=` plus `sub`.
- `specialty` (optional): one of `med-surg`, `critical-care`, `peds`, `maternity`, `psych`, `community`, `fundamentals`. Practice can filter on it. Leave it off when a question is not tied to one of these areas.
- `sources` (optional): array of `{ "label", "url" }`. Shown under the rationale. Every URL must be `https` and must be a free official or open source: NCSBN, CDC, FDA or DailyMed, USPSTF, AHA or ASA, CMS, NIH or MedlinePlus, StatPearls or NCBI Bookshelf, OpenStax, WHO, or AHRQ. Do not cite a commercial textbook or a test-prep book. Cite a source only for a fact you checked in it.

Every choice needs its own `rationale` that says why it is right or wrong.

Type-specific shape:

- **multiple-choice** — `options` array of `{ id, text, rationale }`, at least 4. `correct` is one option id.
- **sata** — same options. `correct` is an array of the right ids, and at least one option is wrong.
- **matrix-mc** — `columns` are `{ id, text }`. `rows` are `{ id, text, rationale }`. `correct` maps each row id to one column id.
- **matrix-mr** — same, but `correct` maps each row id to an array of column ids. At least one row has two or more correct columns.
- **bowtie** — `actions`, `conditions`, and `parameters` are option lists. `correct` is `{ "actions": [two ids], "condition": "one id", "parameters": [two ids] }`.
- **dropdown-cloze** — `parts` mix `{ "kind": "text", "text" }` and `{ "kind": "blank", "id", "aria", "options" }`. `correct` maps each blank id to an option id. At least two blanks.
- **drag-cloze** — `sentence` uses the same text and blank parts, plus a shared `options` phrase bank. `correct` maps blank ids to phrase ids. Include at least one extra phrase.
- **highlight-text** — `segments` are `{ id, text, selectable, rationale }`. Non-selectable connectors can omit id and rationale. Put spaces inside the segment text. `correct` is an array of selectable ids.
- **highlight-table** — `columns` plus `rows` of `{ "cells": [...] }`. A selectable cell is `{ id, text, selectable: true, rationale }`. `correct` is an array of cell ids.
- **ordered-response** — `options` are the steps. `correct` is every option id in the order they should be done.
- **numeric-entry** — dosage or IV math. `answer` is a number. `tolerance` is how far from that number still counts (use `0` when the rounded answer must match exactly). `unit` is the label beside the box, such as `mL/hr`. `rounding` is the rule in words, and the stem must tell the learner to round. `work` is the worked solution shown after scoring.
- **rhythm-strip** — a multiple-choice or select-all item with a drawing. `mode` is `multiple-choice` or `sata`. `rhythm` is `{ "pattern", "rate" }`. `rate` is optional. Patterns: `normal-sinus`, `sinus-bradycardia`, `sinus-tachycardia`, `atrial-fibrillation`, `atrial-flutter`, `svt`, `ventricular-tachycardia`, `ventricular-fibrillation`, `asystole`, `first-degree-av-block`, `pvcs`. The page draws an inline picture from that spec. Options and `correct` follow the mode. The caption always says the drawing is illustrative.

## Study notes

Files in `data/notes/` are arrays. List each file in `data/manifest.json` under `notes`.

- `id`, `title`, `subcategory` (same ids as questions)
- `topics`: lowercase tags
- `paragraphs`: the note, 300 to 600 words together, in your own words
- `practice`: at least one `{ "label", "href" }` with `href` starting `practice.html?`
- `sources`: at least one `{ "label", "url" }`, same rules as questions

Link OpenStax and StatPearls. Summarize them. Do not paste or adapt their sentences.

## Cases

A case file is one object:

- `id`, `title`
- `specialty` (optional): same values as on a question. The practice case list shows it.
- `tabs`: at least two of `{ id, title, body }` and/or `{ id, title, columns, rows }`
- `items`: exactly six scored items, in this step order: `recognize-cues`, `analyze-cues`, `prioritize-hypotheses`, `generate-solutions`, `take-action`, `evaluate-outcomes`
- An item may include `update`: `{ "note": "One hour later.", "tabs": [ replacement tabs ] }`. A tab id that already exists is replaced.

## Flashcards

- `id`, `deck` (`meds`, `labs`, or `priority`), `title`
- `lines`: at least two `{ "label", "text" }`
- Medication cards need a line labeled with “class” and one with “use”.
- Lab cards need a line labeled with “range” or “reference”.
- `sources` (optional): same `{ "label", "url" }` array as on a question. The card shows them on the back.

Write original scenarios. Do not copy commercial question banks or the licensure exam’s sample items.
