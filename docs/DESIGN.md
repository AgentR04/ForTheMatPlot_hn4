# Design

CircuLens looks like the place it is used in: a galvanised steel floor, bottle green machinery, paper tags and yellow
strapping. The tokens live in [app.css](../frontend/src/styles/app.css) and the shared parts in
[ui/](../frontend/src/ui).

## The mass bar

One mark carries the product. **Width is kilograms, everywhere.**

- Bars that can be compared share a scale. A bar twice as long is twice as heavy.
- Lost weight stays in the bar as red hatching. It is never just missing.
- Grey hatching is a guess or a prediction, not a scale reading.
- Yellow straps appear only on a sealed batch.
- A 0.3 kg sliver is always at least 3 px wide, so it can be found beside a 900 kg load.

The same rule draws the flow on the overview, the narrowing journey of a batch, the bars in the batches list and the
bar under the bale on the landing page.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `steel` | `#ecefed` | `#14211d` | The page |
| `plate` | `#f8faf9` | `#1d2d28` | A tag or slip lying on it |
| `ink` | `#12211c` | `#e8eeeb` | Text and rules |
| `bottle` | `#0e3b2e` | `#0a2a20` | Navigation, the scale, the brand |
| `strap` | `#f5c400` | `#f0c216` | The one main action on a view, and the seal |
| `loss` | `#b92d18` | `#f58468` | Lost weight and errors |

Yellow is spent once per view. If two things are yellow, one of them is wrong.

Each material keeps one colour in both themes. Their fixed order (mixed, PET, cardboard, HDPE, aluminium, e-waste, oil)
was checked for colour-blind separation between neighbours, so keep it. A name or number always sits beside the colour.

## Type

Anek Latin, with Anek Devanagari for Hindi and Marathi. One family, with contrast from width and size.

- `.num`: condensed and heavy, for weights and the largest headings. Units are smaller than their numbers.
- `.head`: condensed headings.
- Everything else is normal width, 14 px or larger.

## Rules

1. Build each page around its one real object: the flow, the bale tag, the scale, the reading that does not add up.
2. Show the result of a form while it is being filled in, before it is saved.
3. Say what happened in plain words, with the number. "18 kg is not accounted for yet", not "Validation error".
4. Motion shows what changed and stops. All of it is off when the system asks for reduced motion.
5. Corners are square. Lines and space separate things; boxes and shadows do not.
6. An empty page says what will appear there and links to the first step.
7. Every control works from the keyboard, is at least 44 px tall on touch screens, and shows its focus.

## The bale

The landing page draws the bale in three.js from code, with no model files. [items.ts](../frontend/src/landing/items.ts)
shapes the bottles and stacks the piles. [scene.ts](../frontend/src/landing/scene.ts) lights and moves them.

- It loads after the page, on the landing page only, and draws only while something is moving and in view.
- Everything stays inside the canvas at every moment. Each view in `scene.ts` says how wide and tall its subject is.
- Phones get 60% of the items at a larger size, and the pixel ratio is capped at 1.5.
- Reduced motion, data saving and browsers without WebGL get the four pictures in `frontend/public/bale` instead. The
  sign-in page uses one of them too. If the bale changes, render those again from the same scene.
- The camera sees the front, the left end and the top. The other sides are thinly filled, so do not turn it round.
- Its weights are a worked example and have to add up: 180 kg in, 174 kg sorted, 6 kg thrown out, 120 kg of PET
  pressed to 104 kg.
