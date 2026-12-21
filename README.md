# MAT187 · Calculus II

[Open the interactive textbook](https://stevenqqian.github.io/mat187-calculus-ii/)

An independent engineering calculus study guide with nine units, 107 lessons, 25 interactive graphs, 321 lesson exercises and 20 mixed review problems. Check the outline against the official syllabus for your term.

## Studying

Open a lesson, work through the examples, then select **Practice**. Use **Check answer** or press Enter. Each problem has two hints, feedback and a worked solution. **Practice insights** lists topics to revisit. Retry an exercise without help to clear it from the queue.

The checker accepts arithmetic, common functions, intervals and structured responses. Use explicit parentheses for function arguments and denominators. Function answers are checked at sample points, so a match does not establish a symbolic identity or prove a domain claim. For proof problems, compare your reasoning to the provided solution. The answer keys are included in the page for offline study.

All responses, notes and progress stay in the current browser on the current origin. They do not sync between devices or between the downloaded file and the published site.

## Build

GitHub Pages serves the self-contained file in `docs/index.html` from the main branch. Open the same file locally for offline use.

- Run `npm ci` and `npm run build` to regenerate the page from `src/`.
- Run `npm test` after a build with Chrome installed. The browser tests use an isolated context and synthetic practice history.
- Lesson content is in `src/topics` and `src/u2` through `src/u9`. Practice specifications are in `src/answers`, grading logic in `src/grade.js`, and tracking and practice controls in `src/practice.js`.

The generated file includes notices for KaTeX, Lucide, DM Sans and Source Serif 4.
