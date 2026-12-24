# Implementation log

Newest first. What changed, and why where it is not obvious.

## 24 December 2026

**Review of the finished product.** Someone used every role and tried to break it. What they found, and the fixes, are in
the [testing report](TESTING_REPORT.md#problems-a-review-of-the-finished-product-found). Choices worth knowing:

- *A shared demo is locked, not reset on a timer.* Loads, sales and passports stay open to try, because they are the point.
  Names, accounts and notes are closed, because the next visitor reads them.
- *Any refused sign-in asks once who is signed in.* That answer moves the whole app to the sign-in page, so no screen needs
  its own handling.
- *Dates on screen use the plant's clock too*, so a reader abroad sees the same day as the batch number.

**Public demo.** One image with the models and example plant built in, and a Render blueprint. The plant catches up on the
days it slept through, so it never looks abandoned.

**Original query agent merged, then replaced.** Its source arrived on `main` during this work. Its example questions became
an evaluation set, and the assistant learned the three kinds it could not answer: vendor scores, batch counts and sealed
batches.

**New web app.** Built around weight: every bar is drawn to one kilogram scale, yellow straps mean sealed, and red
hatching means lost. [DESIGN.md](DESIGN.md) has the rules.

- *The passport page checks the seal in the visitor's browser* and invites them to forge the weight, because a green tick
  from the seller's own server proves little.
- *Workers' scans are saved on the phone before anything is sent.* Closing the browser halfway cannot lose one, and the
  server records each scan once.
- *Map pins do not take keyboard focus.* The list beside the map holds the same facts in reading order.

**Browser tests** on the production build, covering the main journeys and every screen. They found the blocked map tiles
that development never showed.

**Days follow the plant's clock.** Dates were counted in UTC, so a load weighed in at 2 am in India landed on the day
before. Times are still stored in UTC; `domain.local` converts them wherever a day or month is counted.

**Restore steps tested.** The README had no step for putting the signing key back. It does now.

## 23 December 2026

**Tests, evaluation and release files.** Backend suite on SQLite and PostgreSQL. Labelled message sets with a runner.
`run.py` for one-command development, a container image, a Compose file and CI.

- *The model is asked only when the rules leave a gap.* The 3B model alone read 44% of unseen messages correctly and took
  5.6 s; it helps when a fact is missing and only adds waiting when none is.

**Security review.** Fixed: a late WhatsApp YES could confirm a newer draft; a crafted path could make Windows contact
another host; passports signed by an unknown key were not refused; sign-in limits could lock out a victim, or be reset by
flooding; demo accounts outlived demo mode.

**Backend rebuilt as one service.** Replaces four unconnected pieces.

| Decision | Reason |
| --- | --- |
| One process and one database | The four pieces each had their own schema. Nothing here needs a second service |
| Hash chain and signatures instead of a blockchain | Gives detection of changes without a network to run. Its limits are in the architecture document |
| The model never writes SQL or answers | A small model can state a correct number with the wrong meaning |
| Local model instead of hosted ones | The specification asks for about 3B parameters, and plant messages stay in the plant |
| Simulated training data, labelled | The old "predictions" were typed in by hand. No real data exists |

**Removed**, with the reason:

| Removed | Reason |
| --- | --- |
| Community feed | Invented posts, unrelated to custody |
| Online payment | Called a payment provider from the browser with no server check. Buyers now send a request and the manager sells |
| n8n, BigQuery, Vertex, MongoDB, LangGraph | Extra services for work a function or a query does |
| Plotly, Spline, GSAP, Radix | Several megabytes for one chart, one scene and a few menus |

**Audit.** See [PROJECT_AUDIT.md](PROJECT_AUDIT.md).
