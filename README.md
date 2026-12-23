# MAT187 · Calculus II

[Open the interactive textbook](https://stevenqqian.github.io/mat187-calculus-ii/) or [read the PDF](docs/mat187-calculus-ii.pdf), typeset from the LaTeX sources in `latex/`.

An independent engineering calculus study guide with nine units, 107 lessons, 25 interactive graphs, 321 lesson exercises and 20 mixed review problems. Check the outline against the official syllabus for your term.

## Studying

Each unit opens with a puzzle, goals and a study path. Each lesson asks a **Think first** question before the theory and ends with **Spot the slip**, a short solution with one wrong line to find.

Work through the examples, then select **Practice**. A typeset preview shows how your entry was read. Use **Check answer** or press Enter. Each problem has two hints, feedback and a worked solution. **Practice insights** lists topics to revisit. Retry an exercise without help to clear it from the queue.

The **Practice studio** has four modes:

- **Daily five** picks missed problems first, then older solved work, then new problems. It keeps a streak.
- **Endless drills** has 27 generators with fresh numbers, hints and solutions.
- **Method sprint** asks for the first move only, against the clock.
- **Mock test** is timed, gives no hints and grades at the end. Results feed Practice insights.

The checker accepts arithmetic, common functions, intervals and structured responses. Use explicit parentheses for function arguments and denominators. Function answers are checked at sample points, so a match does not establish a symbolic identity or prove a domain claim. For proof problems, compare your reasoning to the provided solution. The answer keys are included in the page for offline study.

Responses, notes and progress are kept in the current browser. The published site can also offer Discord sign-in, which copies them to an account and merges them across devices. See [`cloud/README.md`](cloud/README.md) for setup. The downloaded file never syncs.

## iPad and Apple Pencil

Every problem has a **Working space** for handwriting, including drills and mock tests. It opens by default on tablets.

- Apple Pencil writes with pressure while a finger scrolls the page. Tap the hand to draw with a finger instead.
- **Full screen** shows the question, a large page and the answer box together.
- A retry starts on a clean page. **Last attempt** brings the earlier one back.
- On touch screens, a row of math keys appears under the answer box.

Handwriting is stored in the browser (IndexedDB) on that device. It is not part of Discord sync. Drill work is not kept.

## Build

GitHub Pages serves the self-contained file in `docs/index.html` from the main branch. Open the same file locally for offline use.

- Run `npm ci` and `npm run build` to regenerate the page from `src/`.
- Run `npm run book` to regenerate `latex/` and `docs/mat187-calculus-ii.pdf`. This needs TeX Live with `latexmk`, `tcolorbox` and `pgfplots`.
- Run `npm test` after a build with Chrome installed. It also checks that every formula is valid LaTeX and verifies the drill answers numerically. The browser tests use an isolated context and synthetic practice history.
- Write math as LaTeX between single dollar signs. `src/layout.cjs` decides which formulas become display equations, for the page and the book alike. KaTeX typesets the page in the browser.
- Lesson content is in `src/topics` and `src/u2` through `src/u9`. Think first and Spot the slip are in `src/spark`, unit openers in `src/openers`, drills in `src/drills.js` and the studio in `src/studio.js`. Practice specifications are in `src/answers`, grading logic in `src/grade.js`, tracking and practice controls in `src/practice.js`, and the working space in `src/ink.js`.

The generated file includes notices for KaTeX, Lucide, DM Sans and Source Serif 4.
