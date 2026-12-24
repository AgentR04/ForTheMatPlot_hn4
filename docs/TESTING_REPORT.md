# Testing report

Last run on 24 December 2026, Windows 11, Python 3.12, PostgreSQL 17. Every figure here came from a command
you can repeat.

## Backend

| Check | Command (in `backend/`) | Result |
| --- | --- | --- |
| Tests on SQLite | `python -m pytest` | 113 passed |
| Tests on PostgreSQL | `TEST_DATABASE_URL=postgresql://… python -m pytest` | 113 passed |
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
- **The shared demo.** People and places are locked, one visitor's chat is hidden from the next, and nothing a visitor
  does stops the demo from starting again.
- **WhatsApp.** Forged signatures, repeated delivery, and a late YES that must not confirm a newer draft.

## Web app

The browser tests start the production build with a new example plant and use it as people would.

| Check | Command (in `frontend/`) | Result |
| --- | --- | --- |
| Types and lint | `npm run build`, `npm run lint` | No findings |
| Unit tests | `npm test` | 32 passed |
| Journeys and screens | `npm run e2e` | 107 passed in 4 min 36 s |
| Known problems in packages | `npm audit` | None |

- **Journeys.** A load goes from a scan on a phone to a passport that a stranger checks and fails to forge. A buyer
  makes and withdraws a request, and the plant declines one. The assistant writes nothing until someone confirms. A manager adds a bin and a worker,
  sends one to the other, and downloads the report.
- **No connection.** A pickup is saved offline on a page opened offline, and is sent exactly once when the connection
  returns. Signing out clears the plant's data from the phone.
- **Scanning.** Chromium's fake camera shows a printed bin label, and the app reads it and opens that bin.
- **Server failures.** Each main screen says that it could not load, and recovers when the server does.
- **Every screen, for every role**, at 1440 px, 768 px and 375 px, in light and dark: no accessibility findings from axe
  (WCAG 2.2 AA), no sideways scrolling, and nothing in the browser's error log.
- **What a reviewer ran into**, each as its own test: an address that does not exist, a sign-in that ran out, a double
  click at the gate, words overlapping on narrow screens, very long names, and a report that printed only its first page
  of batches.
- **Keyboard**, checked by script on twelve main pages, not part of the suite: Tab reaches every control, and each one shows
  where the focus is.

## Installing and restoring

| Check | Result |
| --- | --- |
| `python run.py setup` in a new clone | Ready in 2 min 13 s |
| `docker compose up --build` in a new clone | Healthy on PostgreSQL 17 |
| Back up, delete every container and volume, restore with the README steps | An old passport has the same hash and key, and passes every check |

## The public demo image

Run with the limits of Render's free plan, a tenth of a processor and 512 MB of memory:

| Measure | Result |
| --- | --- |
| Ready after starting | 41 s |
| First sign-in, then the next | 1.0 s, 0.2 s |
| The overview's data | 0.2 s |
| Memory in use | 157 MB |

It was run on a laptop with those limits. It has not been deployed to Render.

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

`recovered.jsonl` holds 12 messages from the original project's own tests. The rules first read 6 of them fully, and read
all 12 after they were extended, so that set now guards against going backwards and says nothing about new messages.

All the sets are small and written by the project's authors, not collected from workers. Repeat with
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
| The production build blocked every map picture, which the development server hid | The map server is now on the allowed list |
| On a shared phone, one worker's unsent pickup could be sent under another's name if they signed in at that moment | The server compares the two and refuses |
| A second browser tab kept showing the last person's data after someone else signed in | All fetched data is dropped when the person changes |
| Work done between midnight and 5:30 am in India was counted on the day before, and sometimes in the month before | Days, months and batch numbers follow the plant's clock |
| Bin labels were unreadable in dark mode | Labels are always black on white |

## Problems a review of the finished product found

A reviewer used every role in the running app and tried to break it. The main problems, all fixed:

| Problem | Fix |
| --- | --- |
| Two people, or two quick clicks, could weigh in the same pickup twice | The server lets one request claim a pickup, and the form sends once |
| Any visitor to a shared demo could rename vendors, add accounts or leave rude notes for the next | People and places are locked in the public demo, and notes are not kept |
| Visitors who shared a demo account saw each other's chats | A chat belongs to one sign-in there |
| When a sign-in ran out, every page showed an error that trying again could not fix | The app goes to the sign-in page, then back |
| An address that does not exist showed an empty page | It says so, and offers a way on |
| Printing a report gave 25 of 256 batches | All of them print |
| A target of 0 kg, 31 February, or a pickup planned for yesterday was accepted | Each is refused, in plain words |
| Weights on a passport were rounded, so they did not add up | The exact weights are shown |
| The menus, the assistant's buttons and refused pickups stayed in English for workers who chose Hindi or Marathi | Translated. The assistant's answers are still in English, and it says so |

## Not tested

- **WhatsApp against Meta's servers.** It needs a business account. Signed payloads in Meta's format are tested.
- **Real plant data.** None exists for this project.
- **Real phones.** Phone screens, the camera page and the offline queue ran in Chromium at phone sizes, not on devices.
  Voice input was not tested.
- **Other browsers and screen readers.** Only Chromium was used. Safari, Firefox and screen readers were not tried.
- **Translations.** The Hindi and Marathi wording has not been checked by a native speaker.
- **CI.** The workflow runs on pull requests and on `main`, and had not run when this was written. Its steps were run by
  hand.
