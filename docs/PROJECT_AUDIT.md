# Project audit

Audited 23 December 2026, on `main` at `2648c08`, plus every remote branch.

## What the project is

CircuLens tracks recycled material from the bin a worker scans, through a sorting and processing plant, to the
manufacturer who buys the output. It exists to make that chain *provable*: every kilogram accounted for, every loss
visible, and a public passport per batch that a buyer or regulator can check. The intent is in
[`ai/architecture/circulens.md`](../ai/architecture/circulens.md), which remains the reference for scope.

## What actually existed

The hackathon team built four pieces on four branches and never joined them.

| Branch | Contains | State |
| --- | --- | --- |
| `main` | React UI, ~15,700 lines | Builds. Every figure is a constant in `src/data/*.js`. |
| `harshil` | LangGraph NLP agent, anomaly rules, approval emails | Runs only with cloud keys, Postgres and Mongo. |
| `rutu` | FastAPI collection, segregation, recycling and sale endpoints, QR codes | Runs with Postgres. Different UI, different schema. |
| `Ayush` | Twilio WhatsApp and voice with Sarvam translation | Translates messages, then stops. Nothing is stored. |

`main` has no backend: `backend/main.py` and `backend/requirements.txt` are zero bytes.

## Baseline runs

| Check | Result |
| --- | --- |
| `npm run build` | Passes in 74 s. Main chunk 3.9 MB, Plotly 4.6 MB, Spline physics 2.0 MB. |
| `npm run lint` | Crashes. `eslint.config.js` imports `eslint-plugin-react`, which is not a dependency. |
| `npm audit` | 18 vulnerabilities: 2 critical, 11 high, 4 moderate, 1 low. |
| Tests on `main` | None exist. |
| `npm run dev` | Landing page and manager dashboard load. |

## Critical findings

1. **Credentials are committed and pushed.** `circulens_nlp_query_agent/.env` holds Gemini, Groq, Postgres and SMTP
   credentials. The file is now untracked, but it stays in history on GitHub. **Every one of those credentials must be
   rotated**; removing the file does not undo the exposure. None of them were used during this work.
2. **Nothing is recorded.** Scanning a bin waits one second and invents a batch number with `Math.random()`. "Refresh"
   picks one of four constants. "Live" labels are not live.
3. **Sign-in is decorative.** Accounts and the password are in the JavaScript bundle; the role is a value in
   `sessionStorage` that anyone can edit.
4. **The passport proves nothing.** It is the page making the product's central claim, and it renders a constant beside
   the words "cannot be modified". No hash, signature or lock exists on any branch.
5. **False claims in the UI.** "Blockchain Verified" lots, "99.8% purity", a payment button wired to a payment provider
   from the browser with no server-side order or verification.
6. **Screens disagree.** Vendors and trucks are in Delhi on one page and Mumbai on another.

## AI and ML findings

- The "ML predictions" are a hand-written array whose predictions match actuals to 0.1 points. No model exists.
- The agent branch asks a language model to **write SQL**, contradicting the specification's critical rule. An AST check
  limits statement types, but a wrong-but-valid query still returns a confident wrong number.
- `confidence_score` defaults to a constant 0.8.
- Anomaly checks fail open: an exception is logged and the operation is approved.
- Pending confirmations live in a process-local dictionary and vanish on restart.
- `/api/nlp/process` trusts the `role` sent in the request body, so any caller can be an admin.
- Provider calls are synchronous inside async handlers and block the server.
- The specification calls for a model of about 3B parameters or fewer; the code calls hosted Gemini Flash and Llama 8B.
- No evaluation set or accuracy figure exists.

## Backend and data findings (branches)

- No transactions: segregation inserts children, QR rows and lineage in separate statements, so a failure part-way
  leaves a half-split batch.
- No mass checks: children may weigh more than their parent.
- Handlers return `str(exception)` to the client; CORS is `*` with credentials.
- Status vocabularies differ between branches (`COLLECTED/SEGREGATED/RECYCLED` against the five in the specification).
- `/whatsapp/messages` is public and returns phone numbers; `/clear` deletes them on a GET. Webhook signatures are
  not verified.

## Frontend findings

- Styles are inline objects repeated per component, so nothing is reusable and hover or responsive states are ad hoc.
- Muted text is `#475569` on `#0B1120`, about 2.5:1. WCAG AA needs 4.5:1.
- The landing hero loads a third-party Spline scene unrelated to the subject.
- Worker copy in English, Hindi and Marathi is genuinely good.

## Keep, replace, drop

| Decision | Item | Reason |
| --- | --- | --- |
| Keep | Problem, roles, routes, partner scoring, five anomaly rules, emission factors | The specification is sound. |
| Keep | Trilingual worker copy, offline scan queue idea, confirm-before-write | Right for the people using it. |
| Replace | All mock data and simulated delays | They hide that nothing works. |
| Replace | LLM-written SQL | Filter JSON translated by code, as specified. |
| Replace | Marketplace checkout | Becomes real lots with purchase requests. Payment needs a merchant account and server. |
| Drop | Community feed | Likes and event posts unrelated to traceability; not in the specification. |
| Drop | n8n, BigQuery, Vertex AI, MongoDB, LangGraph | One process and one SQL database do the same work. |
| Drop | Plotly, Spline, GSAP, Radix, html5-qrcode | About 10 MB of JavaScript for two charts and a cube. |
| Flag | `ai/agents`, `ai/rules`, `.cursorrules` | Generic editor prompts, some describing another project. Left for the team to decide. |
