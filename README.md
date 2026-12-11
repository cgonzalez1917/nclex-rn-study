# Harborlight

Harborlight is a calm practice site for a new graduate studying for the NCLEX-RN. It runs as plain HTML, CSS, and JavaScript. There is no build step and no account. Progress stays in the browser.

This is a study aid, not medical advice. It is not affiliated with or endorsed by NCSBN.

Right now the bank has 560 standalone questions, 27 unfolding cases (162 items), 330 flashcards (211 medications, 55 lab and diagnostic cards, 64 priority and delegation cards), and 46 study notes.

## What is included

- Practice questions with immediate feedback and a rationale for every option
- Next-generation item types: select-all-that-apply, matrix, bowtie, drop-down cloze, drag-and-drop cloze, highlight text, highlight table, ordered response, numeric entry, and rhythm-strip drawings
- Twenty-seven unfolding case studies, six items each, across med-surg, critical care, pediatrics, maternity, mental health, home care, and a delegation assignment
- A timed mock exam that changes difficulty and can stop a full-length set early
- A progress page, a missed-question list, flashcards, study notes, a sources page, and a week-by-week study plan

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

Write original scenarios. Do not copy commercial question banks, textbooks, or sample licensure items. Do not commit PDFs or copied tables. Every option needs a rationale that says why it is right or why it is wrong.

If a fact is a specific number or a guideline, check it in a free official or open source and add a `sources` link. Allowed hosts are NCSBN, CDC, FDA and DailyMed, USPSTF, the American Heart Association and American Stroke Association, CMS, NIH and MedlinePlus, NCBI Bookshelf (including StatPearls), OpenStax, WHO, and AHRQ. OpenStax is CC BY-NC-SA and StatPearls is CC BY-NC-ND: link them and summarize in your own words. Do not paste or adapt their text. A value checked in a print edition may cite that book by title, edition, and ISBN. Do not quote it.

The public exam outline describes topics. Do not copy its sample items. Where hospitals disagree, leave the fact general. That includes a troponin cutoff, newborn glucose, restraint renewal times, tube-feed residuals, time lying flat after a lumbar puncture, LPN or LVN intravenous scope, and a vancomycin trough. A therapeutic aPTT on unfractionated heparin is about 1.5 to 2.5 times the control, often around 60 to 80 seconds, and the seconds still depend on the lab.

Skip outdated teaching: letter pregnancy categories, Homan's sign, nitrofurazone, and meperidine for pancreatitis. See `sources.html` for the same rules.

## Check the content

```bash
node scripts/validate.mjs
node scripts/self-check.mjs
```

The validator checks ids, categories, answers, rationales, cases, and flashcards. It prints counts and exits with an error if something is wrong. GitHub Actions runs both commands on every push and pull request.
