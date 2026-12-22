// Writes the LaTeX edition of the book to ../latex from the same source files as the web page.
const fs = require('fs'), path = require('path');
const { units, openers, review, parts, read, tables, tableTitles } = require('./full.cjs');
const { layout, tall } = require('./layout.cjs');
const figures = require('./figures.cjs');
const out = path.join(__dirname, '../latex');
fs.mkdirSync(out, { recursive: true });

const escape = s => s.replace(/[&%#_]/g, '\\$&').replace(/~/g, '\\textasciitilde{}');
// Inline math stays inline. Long or closing equations use display math, as on the web page.
function tex(source, { block = false, big = false } = {}) {
  return layout(source, block).map(({ kind, s }) => kind === 'text' ? escape(s)
    : kind === 'display' ? '\n\\[ ' + s + ' \\]\n' : '$' + (big && tall(s) ? '\\displaystyle ' : '') + s + '$').join('').trim();
}
const block = s => tex(s, { block: true }), head = s => tex(s, { big: true });
const env = (name, body, arg = '') => `\\begin{${name}}${arg}\n${body}\n\\end{${name}}\n`;
const steps = list => env('enumerate', list.map(s => '\\item ' + block(s)).join('\n'));

const checks = {}, sparks = {};
for (const row of read('checks').trim().split('\n').filter(Boolean)) { const [id, ...v] = parts(row); checks[id] = v }
for (const row of read('spark').trim().split('\n')) { const [id, ...v] = parts(row); sparks[id] = v }

function grid(rows, spec) {
  return `\\begin{center}\n\\renewcommand{\\arraystretch}{1.7}\n\\begin{tabular}{${spec}}\n\\toprule\n`
    + rows.map((r, i) => r.map(c => i ? head(c) : '\\textbf{' + tex(c) + '}').join(' & ') + ' \\\\' + (i ? '' : '\n\\midrule')).join('\n')
    + '\n\\bottomrule\n\\end{tabular}\n\\end{center}\n';
}

units.forEach(({ title, rules, topics }, ui) => {
  const u = ui + 1, [hook, goals, puzzle, puzzleAnswer] = openers[ui];
  let body = `\\chapter{${tex(title)}}\n\\label{ch:${u}}\n\n` + env('lead', block(hook))
    + env('puzzle', head(puzzle) + '\n\n\\hfill\\emph{Answer at the end of the unit.}')
    + env('goals', env('itemize', goals.split('~').map(g => '\\item ' + tex(g)).join('\n')));
  let hints = '', solutions = '', answers = '';
  topics.forEach(([name, idea, r1, r2, cue, recipe, e1, e2, trap, p1, p2, p3, link], ti) => {
    const id = u + '.' + (ti + 1), [ask, reveal, lines, bad, fix] = sparks[id], [question, ...rest] = checks[id];
    const why = rest.pop(), at = (u * 7 + (ti + 1) * 2) % 3;
    rest.splice(at, 0, rest.shift());
    body += `\n\\section{${tex(name)}}\n\\label{sec:${id}}\n${block(idea)}\n\n` + env('think', head(ask));
    if (figures[id]) body += figures[id] + '\n';
    body += env('keyresult', [r1, r2].filter(Boolean).map(block).join('\n\n'));
    body += `\\subsection*{When to use it}\n${block(cue)}\n\\subsection*{Method}\n` + steps(parts(recipe));
    if (u === 1 && (ti === 6 || ti === 9)) body += grid(tables(ti), ti === 6 ? 'lll' : 'p{.5\\textwidth}p{.42\\textwidth}');
    [e1, e2].forEach((e, i) => {
      const [prompt, ...work] = parts(e);
      body += env('example', head(prompt) + '\n\\tcblower\n' + steps(work), `{${i ? 'Exam level' : 'Foundations'}}`);
      if (u === 1 && ti === 3 && !i) body += `\\subsection*{${tableTitles[3]}}\n` + grid(tables(3), 'cll');
    });
    body += env('quickcheck', head(question) + '\n' + env('enumerate', rest.map(c => '\\item ' + head(c)).join('\n'), '[label=(\\Alph*)]'));
    body += env('trap', block(trap));
    body += env('slip', 'One line of this solution is wrong. Which one?\n' + env('enumerate', lines.split('~').map(l => '\\item ' + head(l)).join('\n')));
    body += `\\subsection*{Practice}\n` + env('enumerate', [p1, p2, p3].map((p, i) => `\\item \\level{${['Warm-up', 'Standard', 'Challenge'][i]}} ` + head(parts(p)[0])).join('\n'), `[label=\\textbf{${id}.\\arabic*}, leftmargin=*]`);
    body += `\\subsection*{Connections}\n${block(link)}\n`;
    const heading = `\\subsection*{${id}\\quad ${tex(name)}}\n`;
    const each = k => env('enumerate', [p1, p2, p3].map(p => '\\item ' + block(parts(p)[k])).join('\n'), `[label=\\textbf{${id}.\\arabic*}, leftmargin=*]`);
    hints += heading + each(1);
    solutions += heading + each(2);
    answers += heading + `\\textbf{Think first.} ${block(reveal)}\n\n\\textbf{Quick check.} (${'ABC'[at]}). ${block(why)}\n\n\\textbf{Spot the slip.} Line ${bad}. ${block(fix)}\n\n`;
  });
  body += `\n\\section*{Which method fits?}\n\\markright{Which method fits?}\n\\addcontentsline{toc}{section}{Which method fits?}\n\\begin{center}\\small\n\\renewcommand{\\arraystretch}{1.5}\n\\begin{longtable}{p{.42\\textwidth}p{.4\\textwidth}l}\n\\toprule\n\\textbf{Problem cue} & \\textbf{First move} & \\textbf{Topic} \\\\\n\\midrule\\endhead\n`
    + rules.map(([a, b, , d]) => `${tex(a)} & ${tex(b)} & \\hyperref[sec:${u}.${d}]{${u}.${d}} \\\\`).join('\n') + '\n\\bottomrule\n\\end{longtable}\n\\end{center}\n';
  const back = (t, s) => `\n\\section*{${t}}\n\\markright{${t}}\n\\addcontentsline{toc}{section}{${t}}\n${s}`;
  body += back('Hints', hints) + back('Solutions', solutions) + back('Answers to checks and slips', `\\subsection*{Opening puzzle}\n${block(puzzleAnswer)}\n` + answers);
  fs.writeFileSync(path.join(out, `unit${u}.tex`), body);
});

const levels = { 0: 'Foundations', 5: 'Intermediate', 13: 'Advanced', 18: 'Cumulative challenges' };
let mixed = '\\chapter{Mixed review}\n\\label{ch:review}\nThese problems do not say which method they need. Try each one before you turn to the solutions.\n\n\\section*{Problems}\n\\begin{enumerate}\n';
review.forEach(([p], i) => { mixed += (levels[i] ? `\\end{enumerate}\n\\subsection*{${levels[i]}}\n\\begin{enumerate}[start=${i + 1}]\n` : '') + '\\item ' + head(p) + '\n' });
mixed = mixed.replace('\\begin{enumerate}\n\\end{enumerate}\n', '') + '\\end{enumerate}\n\n\\section*{Worked solutions}\n';
review.forEach(([, ...lines], i) => { mixed += `\\subsection*{Problem ${i + 1}}\n` + steps(lines) });
fs.writeFileSync(path.join(out, 'review.tex'), mixed);

fs.writeFileSync(path.join(out, 'mat187-calculus-ii.tex'), String.raw`% Generated by src/latex.cjs. Edit the files in src/ and rebuild with: npm run book
\documentclass[11pt,openany]{book}
\input{preamble}
\title{Calculus II\\[6pt]\Large MAT187 study guide}
\author{}
\date{}
\begin{document}
\frontmatter
\maketitle
\chapter{How to use this book}
Each lesson starts with a question to answer before you read the theory. Make a guess and write it down. Then read the key result, cover the worked examples and try to produce each step yourself.

Every lesson ends with a quick check, a solution that contains one mistake, and three practice problems. Hints come before solutions at the end of each unit, so you can take one without seeing the other. The last chapter mixes all nine units.

An interactive version with graphs, answer checking, endless drills and timed tests is at \url{https://stevenqqian.github.io/mat187-calculus-ii/}.

This is an independent study guide. Check the outline against your official MAT187 syllabus.
\tableofcontents
\mainmatter
${units.map((_, i) => `\\include{unit${i + 1}}`).join('\n')}
\include{review}
\end{document}
`);
fs.writeFileSync(path.join(out, 'preamble.tex'), String.raw`% Generated by src/latex.cjs.
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{lmodern}
\usepackage{microtype}
\usepackage[letterpaper,margin=1in,headheight=14pt]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{enumitem,booktabs,longtable}
\usepackage[most]{tcolorbox}
\usepackage{pgfplots}
\pgfplotsset{compat=1.17}
\usepgfplotslibrary{fillbetween}
\usepackage{fancyhdr}
\usepackage[hidelinks]{hyperref}
\hypersetup{pdftitle={Calculus II: MAT187 study guide}}
\definecolor{rust}{HTML}{A44324}
\definecolor{tea}{HTML}{176659}
\definecolor{plum}{HTML}{5B4A8A}
\definecolor{ochre}{HTML}{86601A}
\setlength{\parindent}{0pt}
\raggedbottom
\renewcommand{\chaptername}{Unit}
\setlength{\parskip}{6pt plus 2pt}
\setlist{itemsep=4pt,topsep=4pt}
\allowdisplaybreaks
\emergencystretch=2em
\pagestyle{fancy}\fancyhf{}
\fancyhead[LE]{\small\nouppercase{\leftmark}}
\fancyhead[RO]{\small\nouppercase{\rightmark}}
\fancyfoot[C]{\thepage}
\newcommand{\level}[1]{{\small\bfseries\color{tea}#1.}}
\tcbset{studybox/.style={breakable,enhanced,sharp corners,boxrule=0pt,leftrule=3pt,colback=#1!5,colframe=#1,coltitle=#1!85!black,colbacktitle=#1!5,fonttitle=\bfseries\small,before skip=10pt,after skip=10pt,parbox=false}}
\newtcolorbox{puzzle}{studybox=plum,title=Opening puzzle}
\newtcolorbox{goals}{studybox=tea,title=By the end of this unit you can}
\newtcolorbox{think}{studybox=plum,unbreakable,title=Think first}
\newtcolorbox{keyresult}{studybox=tea,title=Key results and conditions}
\newtcolorbox{quickcheck}{studybox=tea,unbreakable,title=Quick check}
\newtcolorbox{trap}{studybox=rust,title=Exam traps}
\newtcolorbox{slip}{studybox=ochre,unbreakable,title=Spot the slip}
\newtcolorbox[auto counter,number within=section]{example}[1]{breakable,enhanced,sharp corners,boxrule=.5pt,colback=white,colframe=black!35,colbacktitle=black!4,coltitle=black,fonttitle=\bfseries\small,title={Example \thetcbcounter\quad #1},parbox=false,before skip=10pt,after skip=10pt}
\newenvironment{lead}{\large\itshape}{\par}
\pgfplotsset{book/.style={width=.62\textwidth,height=.36\textwidth,axis lines=middle,tick label style={font=\footnotesize},label style={font=\small},every axis plot/.append style={thick},samples=120}}
\newcommand{\figcaption}[1]{\par\smallskip{\small\color{black!70}#1}\par}
`);
console.log('LaTeX edition written to latex/');
