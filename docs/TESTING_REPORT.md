# Testing report

Last run on 23 December 2026, Windows 11, Python 3.12, PostgreSQL 17. Every figure here came from a command
you can repeat.

## Backend

| Check | Command (in `backend/`) | Result |
| --- | --- | --- |
| Tests on SQLite | `python -m pytest` | 92 passed |
| Tests on PostgreSQL | `TEST_DATABASE_URL=postgresql://… python -m pytest` | 87 passed, before the five newest access tests |
| Lint and security rules | `ruff check .` | No findings |
| First run on an empty folder | `python -m app.prepare` | Tables, models and example plant in 38 s; a second run changes nothing |

What the tests cover:

- **The whole journey** from a scan at the bin to a passport anyone can check, including a split into two materials.
- **Tampering.** The database refuses edits. With its triggers removed, a changed weight, a removed step and a forged
  passport are each detected, in the audit and on the public page.
- **Access.** One test walks the published API and fails if any route outside a short public list answers without an
  account.
- **Mistakes and bad timing.** Wrong order, impossible weights, the same scan sent twice, four people recording one step
  at once.
- **WhatsApp.** Forged signatures, repeated delivery, and a late YES that must not confirm a newer draft.

## Reading messages

The rules reader was tuned on `messages.jsonl` (62 messages). `heldout.jsonl` (25 messages) was written afterwards,
scored, and not tuned against, so it is the figure to trust. A message counts only if every labelled fact is right.

| Reader | Tuned set | Held-out set |
| --- | --- | --- |
| Rules only | 100% | 60% |
| qwen2.5:3b only | 48% | 44% |
| Both, model asked every time | not re-run after tuning | 76% |
| **As shipped, model asked only when a fact is missing** | not re-run after tuning | **68%** |

As shipped, 18 of the 25 held-out messages were answered without the model. The others took a median of 5.6 s on a
laptop processor with no graphics card. Asking the model every time would read two more messages correctly and make
every message wait. A misread message does not become a record: a person sees the draft first.

Both sets are small and written by the project's author, not collected from workers. Repeat with
`python -m evals.run --model --set heldout.jsonl`. The run stops if the model leaves any message unanswered.

## Yield and fault models

Trained and tested on **simulated** runs (4,200 to fit, 900 to calibrate, 900 to test). These figures show that the
method works on data shaped like the simulator. They say nothing yet about a real plant.

| Measure | Result |
| --- | --- |
| Yield error, model | 1.19 points |
| Yield error, always guessing the material's average | 1.80 points |
| Real outcome inside the predicted range (target 80%) | 77.8% |

| Fault detection | Precision | Recall | False alarms |
| --- | --- | --- | --- |
| Rules | 0.820 | 0.859 | 2.0% |
| Isolation forest | 0.782 | 0.506 | 1.5% |
| Together | 0.816 | 0.941 | 2.2% |

## Problems the tests found

| Problem | Fix |
| --- | --- |
| Four people recording one step at once: one succeeded, but others often saw a server error | They now see "Someone else changed this batch just now". 25 of 25 repeated rounds pass |
| "Bought PET from Rajan Traders" was read as a question | Read as a purchase, and asks for the weight |
| Demo accounts kept working after demo mode was switched off | Refused at sign-in and on every request |
| A buyer or brand with a phone number could query plant records over WhatsApp | Refused in the shared handler, for every channel |
| Flooding the sign-in limiter reset everyone's count | Only expired entries are dropped |

## Not tested

- **WhatsApp against Meta's servers.** It needs a business account. Signed payloads in Meta's format are tested.
- **Real plant data.** None exists for this project.
