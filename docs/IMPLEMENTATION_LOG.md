# Implementation log

Newest first. What changed, and why where it is not obvious.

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
