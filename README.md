# Harborlight

Harborlight is a calm practice site for a new graduate studying for the NCLEX-RN. It runs as plain HTML, CSS, and JavaScript. There is no build step and no account. Progress stays in the browser.

This is a study aid, not medical advice. It is not affiliated with or endorsed by NCSBN.

Right now the bank has 352 standalone questions, 19 unfolding cases (114 items), and 206 flashcards (151 medications, 30 lab values, 25 priority and delegation cards).

## What is included

- Practice questions with immediate feedback and a rationale for every option
- Next-generation item types: select-all-that-apply, matrix, bowtie, drop-down cloze, drag-and-drop cloze, highlight text, highlight table, and ordered response
- Nineteen unfolding case studies, six items each, across med-surg, critical care, pediatrics, maternity, mental health, and home care
- A timed mock exam that changes difficulty and can stop a full-length set early
- A progress page, a missed-question list, flashcards, and a week-by-week study plan

The mock exam is a practice approximation. It is not real NCLEX scoring and it cannot predict a pass.

## Try it

From this folder:

```bash
python3 -m http.server 8080
```

Open http://localhost:8080. Do not open the HTML files directly. The browser will block the question files.

Cloudflare Pages can serve the repository root with no build command. Pushing a branch creates a preview. Updating `main` updates production.

## Add a question

1. Open the matching file in `data/questions/`, or copy the shape of an item with the same `type`.
2. Give it a new `id` that is not used anywhere else.
3. Read `data/SCHEMA.md` for the fields.
4. If you add a new file, list it in `data/manifest.json`.
5. Run the validator.

Write original scenarios. Do not copy commercial question banks, textbooks, or sample licensure items.

## Check the content

```bash
node scripts/validate.mjs
node scripts/self-check.mjs
```

The validator checks ids, categories, answers, rationales, cases, and flashcards. It prints counts and exits with an error if something is wrong. GitHub Actions runs both commands on every push and pull request.
