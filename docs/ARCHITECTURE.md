# Architecture

CircuLens records how recycled material moves from a street bin to a buyer, checks each step for
weights that do not add up, and seals the result in a passport anyone can verify.

One FastAPI process serves the JSON API and the built React app. State lives in one database:
SQLite for development, PostgreSQL in production. There is no queue, cache or second service to run.

```mermaid
flowchart LR
    W[Field worker<br>QR scan, offline queue] --> API
    M[Plant manager<br>web app] --> API
    B[Brand and buyer<br>web app] --> API
    WA[WhatsApp message] --> API
    P[Anyone<br>public passport page] --> API
    subgraph Process [One FastAPI process]
        API[Routes and roles] --> C[Custody steps]
        API --> R[Assistant]
        R -- draft, then a person confirms --> C
        C --> L[Hash chain and seal]
        C --> K[Rules and fault model]
        C --> Y[Yield model]
        AU[Auditor, every 4 h] --> L
    end
    L --> DB[(SQLite or PostgreSQL)]
    K --> DB
    R -. optional .-> O[Ollama<br>qwen2.5:3b]
```

## Following one load

| Step | What the server does | Where |
|---|---|---|
| A worker scans a bin | Records the time, place and estimated weight once, even if the phone sends it twice | `custody.collect` |
| The plant weighs it in | Opens a batch and compares it with the estimate, the bin's position and the vendor's usual quality | `custody.receive`, `checks.check_receipt` |
| It is sorted | Continues the batch, or splits it into one child per material. Children point to the parent's hash | `custody.segregate` |
| It is processed | Compares the output with the plant's own history, and settles the yield prediction | `custody.process` |
| It is graded | Makes it available to buyers whose profile it fits | `custody.grade`, `custody.match_partners` |
| It is sold | Refuses while a serious flag is unreviewed, then signs the passport | `custody.dispatch` |

Every step is one function and one transaction. The web app, the assistant and WhatsApp all call the
same functions, so no channel can skip a check.

**Pickups without a connection.** The phone saves each pickup before sending it, with an id that lets the server record it
once. It also carries the worker who made it. If someone else has signed in on that phone since, the server refuses it and
the phone keeps it until the first worker is back.

**Two people at one load.** A pickup is claimed by a single conditional update, so only one weigh-in can succeed.

**Time.** Times are stored in UTC. Days, months and batch numbers follow the plant's own clock, set as `PLANT_TZ` in
`domain.py`.

## The custody ledger

Each event stores the SHA-256 hash of its own facts and of the event before it. Changing, removing or
reordering an event breaks every hash after it.

- Database triggers refuse `UPDATE` and `DELETE` on events and passports.
- Someone who controls the database can remove the triggers. The hash chain then shows which step was
  changed, both in the plant's audit and on the public passport page.
- At dispatch the server writes the passport as one exact piece of text, signs it with Ed25519, and
  stores both. The browser hashes that text and checks the signature itself.
- A passport holds no vendor names, people or prices.

**What this does not prove.** It proves that records did not change after they were written. It does
not prove that a weight was typed correctly, and an operator who holds the signing key could write a
new history and sign that. Publishing the daily chain heads somewhere outside the plant would close
that gap. It is not built.

## Finding faults

Rules run first because they can explain themselves: weight that went up, loss beyond three spreads of
the plant's median, processing faster than the line allows, weight missing from sorting, a scan far
from its bin, a much lighter arrival, and a load dirtier than the vendor's usual.

An isolation forest runs after them and adds one low-severity flag for combinations of readings that
no single rule covers. Each flag stores the numbers that caused it. Serious flags block the sale until
a person reviews them with a note.

## Predicting yield

Three gradient-boosted quantile models give a low, middle and high estimate. A calibration step then
widens the range so that about 80% of real outcomes fall inside it.

**The models are trained on simulated runs**, because no real plant data exists for this project. The
simulator and its assumptions are in `app/simulator.py`. `python -m app.ml train --plant` retrains on
the plant's own records once there are 400. The app compares recent error with the expected error and
says when retraining is due.

## The assistant

1. A parser reads numbers, ids, names, dates and common words in English, Hindi, Marathi and
   romanised Hindi.
2. If something it needs is missing, a small local language model reads the message too. It returns
   JSON in a fixed schema.
3. Facts from the model are kept only if the message supports them. A weight that is not in the text
   is discarded.
4. Anything that would change a record becomes a draft. Nothing is saved until a person confirms.
5. Questions are answered by queries the code builds. The model never writes SQL and never writes an
   answer.

If the model is off or slow, step 1 is the whole reader, and the app says so.

## Access

| Role | Can |
|---|---|
| Worker | Scan bins, see their own pickups, message the assistant |
| Manager | Run every plant step, review flags, manage accounts and the network |
| Brand | Read passports, carbon and EPR reports |
| Buyer | See lots that are ready, request them, read passports of what they bought |
| Nobody signed in | Verify a passport by its number |

**The shared demo.** With `CIRCULENS_DEMO_LOCKED`, the server refuses changes to people and places and does not keep notes.
In any demo, a chat belongs to one sign-in rather than one account, because strangers share the accounts.

Passwords are hashed with Argon2. Sessions are random tokens in an `HttpOnly`, `SameSite=Lax` cookie,
stored hashed. Writes from another origin are refused. Failed sign-ins are limited per person and
address together, so a stranger cannot lock someone out.

## Known limits

| Limit | Holds until | Then |
|---|---|---|
| Sign-in limits are kept in process memory | One web process | Move the counters to the database |
| The auditor re-hashes every batch each run | About 100,000 events | Check recent batches, and all of them weekly |
| Reports load their period into memory | Tens of thousands of batches | Store daily totals |
| One plant per deployment | A second plant | Add a plant id to batches, users and bins |
| CO₂e factors are indicative, one per material | A certified claim | Use factors your assessor approves, in `app/domain.py` |
