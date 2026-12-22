// Figures for the LaTeX edition, keyed by topic. Each one mirrors an interactive graph on the web page.
const plot = (options, body, caption) => String.raw`\begin{center}
\begin{tikzpicture}
\begin{axis}[book,${options}]
${body}
\end{axis}
\end{tikzpicture}
\figcaption{${caption}}
\end{center}`;
const R = String.raw;
const field = [];
for (let x = 0.2; x < 4; x += 0.4) for (let y = 0.2; y < 4; y += 0.45) {
  const m = 2 - y, h = 0.13 / Math.sqrt(1 + m * m), n = z => z.toFixed(3);
  field.push(`\\draw[black!45] (axis cs:${n(x - h)},${n(y - m * h)}) -- (axis cs:${n(x + h)},${n(y + m * h)});`);
}
module.exports = {
  '1.1': plot('xlabel=$t$,ylabel=$v$,xmin=0,xmax=3.2,ymin=-2.4,ymax=4.4', R`\addplot[draw=none,fill=rust!25,domain=0:1] {2*x-2} \closedcycle;
\addplot[draw=none,fill=tea!25,domain=1:3] {2*x-2} \closedcycle;
\addplot[tea,domain=0:3] {2*x-2};`, R`The graph of $v(t) = 2t-2$. Area below the axis counts as negative displacement.`),
  '2.1': plot('xlabel=$x$,xmin=0.6,xmax=8,ymin=0,ymax=1.1', R`\addplot[draw=none,fill=tea!20,domain=1:4] {1/x^2} \closedcycle;
\addplot[rust,domain=1:8] {1/x^2};
\draw[dashed,rust] (axis cs:4,0) -- (axis cs:4,0.55) node[above,font=\small] {$R$};`, R`The shaded area under $\frac{1}{x^2}$ from $1$ to $R$ is $1-\frac{1}{R}$. It approaches $1$.`),
  '3.1': plot('xlabel=$x$,xmin=0,xmax=1.15,ymin=0,ymax=1.15', R`\addplot[name path=a,rust,domain=0:1] {x};
\addplot[name path=b,tea,domain=0:1] {x^2};
\addplot[tea!15] fill between[of=a and b];
\draw[very thick,rust] (axis cs:0.6,0.36) -- (axis cs:0.6,0.6);`, R`A vertical strip between $y = x$ and $y = x^2$ has height $x-x^2$.`),
  '3.4': R`\begin{center}
\begin{tikzpicture}
\fill[tea!25,even odd rule] (0,0) circle (1.7) circle (0.9);
\draw[tea,thick] (0,0) circle (1.7) circle (0.9);
\draw[->] (-2.1,0) -- (2.2,0);\draw[->] (0,-1.9) -- (0,2);
\draw[rust,thick] (0,0) -- (30:1.7) node[right] {$R$};
\draw[rust,thick] (0,0) -- (120:0.9) node[above left] {$r$};
\end{tikzpicture}
\figcaption{One washer. Its area is $\pi(R^2-r^2)$, not $\pi(R-r)^2$.}
\end{center}`,
  '4.4': plot('xlabel=$t$,ylabel=$y$,xmin=0,xmax=4.2,ymin=0,ymax=4.2', field.join('\n') + R`
\addplot[rust,domain=0:4] {2+1.6*exp(-x)};
\addplot[rust,domain=0:4] {2-1.8*exp(-x)};
\addplot[tea,dashed,domain=0:4] {2};`, R`Slope field of $y' = 2-y$. Solutions approach the equilibrium $y = 2$ from both sides.`),
  '4.5': plot('xlabel=$t$,ylabel=$y$,xmin=0,xmax=1.1,ymin=0,ymax=1.1', R`\addplot[rust,domain=0:1] {exp(-2*x)};
\addplot[tea,mark=*,mark size=1.6pt] coordinates {(0,1) (.25,.5) (.5,.25) (.75,.125) (1,.0625)};`, R`Four Euler steps for $y' = -2y$, $y(0) = 1$, below the exact curve $e^{-2t}$.`),
  '4.10': plot('xlabel=$t$,ylabel=$P$,xmin=0,xmax=6.3,ymin=0,ymax=170', R`\addplot[rust,domain=0:6] {100/(1+9*exp(-x))};
\addplot[rust,domain=0:6] {100/(1-0.375*exp(-x))};
\addplot[tea,dashed,domain=0:6] {100};`, R`Solutions of $P' = P\left(1-\frac{P}{100}\right)$ starting at $10$ and at $160$.`),
  '5.1': plot('xlabel=$x$,ylabel=$y$,axis equal image,xmin=-3.6,xmax=3.6,ymin=-2.5,ymax=2.5,trig format plots=rad', R`\addplot[black!30,domain=0:2*pi] ({3*cos(x)},{2*sin(x)});
\addplot[rust,domain=0:2.2,-stealth] ({3*cos(x)},{2*sin(x)});`, R`The path $(3\cos t,2\sin t)$ starts at $(3,0)$ and runs counterclockwise.`),
  '5.8': plot('axis equal image,xmin=-1.2,xmax=1.2,ymin=-1.1,ymax=1.1,xtick=\\empty,ytick=\\empty,trig format plots=rad,samples=240', R`\addplot[draw=none,fill=tea!20,domain=-pi/6:pi/6] ({cos(3*x)*cos(x)},{cos(3*x)*sin(x)});
\addplot[rust,domain=0:pi] ({cos(3*x)*cos(x)},{cos(3*x)*sin(x)});`, R`The rose $r = \cos 3\theta$. The shaded petal lies between the zeros $\theta = \pm\frac{\pi}{6}$.`),
  '7.1': plot('xlabel=$N$,ylabel=$S_N$,xmin=0,xmax=10.5,ymin=0,ymax=2.3', R`\addplot[only marks,tea,mark size=1.8pt,samples at={1,...,10}] {2-2^(1-x)};
\addplot[rust,dashed,domain=0:10] {2};`, R`Partial sums of $1+\frac{1}{2}+\frac{1}{4}+\cdots$ approach $2$.`),
  '7.11': plot('xlabel=$N$,ylabel=$S_N$,xmin=0,xmax=10.6,ymin=0.4,ymax=1.08', R`\addplot[tea,mark=*,mark size=1.6pt,thin] coordinates {(1,1) (2,.5) (3,.8333) (4,.5833) (5,.7833) (6,.6167) (7,.7595) (8,.6345) (9,.7456) (10,.6456)};
\addplot[rust,dashed,domain=0:10] {ln(2)};`, R`Partial sums of the alternating harmonic series fall on alternate sides of $\ln 2$.`),
  '9.6': plot('xlabel=$x$,xmin=-6.6,xmax=6.6,ymin=-2.6,ymax=2.6,trig format plots=rad,restrict y to domain=-4:4', R`\addplot[black,domain=-6.28:6.28] {sin(x)};
\addplot[tea!50,domain=-2.6:2.6] {x};
\addplot[tea,domain=-3.6:3.6] {x-x^3/6};
\addplot[rust,domain=-4.2:4.2] {x-x^3/6+x^5/120};`, R`Sine with its Maclaurin polynomials of degree $1$, $3$ and $5$.`)
};
