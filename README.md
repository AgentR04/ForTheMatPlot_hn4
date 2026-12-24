# CircuLens

**Follow recycled material from the street bin to the factory that buys it, and prove that nobody changed the record.**

Recycled plastic and metal pass through many hands. Weights are written on paper, some of the material goes missing, and
a buyer has only the seller's word for where a bale came from. CircuLens records each hand-over as it happens, points
out weights that do not add up, and gives every sold batch a passport that anyone can check in their own browser.

![The landing page: a strapped bale of PET bottles with its tag](docs/screenshots/landing.png)

| Where every kilogram went | A passport that catches a forged weight |
| --- | --- |
| ![The manager's overview, with flows from vendors to sold material](docs/screenshots/overview.png) | ![A passport after its weight was changed: three checks fail](docs/screenshots/forged.png) |
| **A loss that does not add up** | **Pickups in Hindi, with or without a connection** |
| ![A flag showing 35.4% lost against a normal 13.4%](docs/screenshots/flag.png) | <img src="docs/screenshots/worker-pickups.png" alt="A worker's pickups on a phone, in Hindi" width="260"> |

It began as a hackathon project in four unconnected pieces. This version is one working product.

## Try it

You need Python 3.12 or newer and Node 20.19 or newer.

```bash
python run.py
```

The first start installs everything, trains the models and loads an example plant, which takes a few minutes. Then open
<http://localhost:5173> and choose one of the people on the sign-in page.

Or with Docker, which uses PostgreSQL:

```bash
docker compose up --build
```

Then open <http://localhost:8000>.

The example plant, its people and all its weights are simulated.

### A five-minute tour

1. **Sign in as the worker**, choose a bin, and log a pickup. It also works without a connection and sends later.
2. **Sign in as the plant manager** and weigh that pickup in.
3. Process the batch, but enter far too little output. A flag explains what is wrong, and the sale stays blocked until
   you review it.
4. Grade it, choose a buyer from the ranked matches, and dispatch it.
5. **Open its passport**, signed out. Your browser recalculates the hash and checks the signature itself.
6. Back as the manager, tell the assistant `Rajan se 250 kilo botal kharida`. It drafts a purchase and waits for your
   yes.

## What it does

| For | It gives |
| --- | --- |
| Field workers | Bin scanning with position, offline queue, English, Hindi and Marathi |
| Plant managers | Intake, sorting, processing, grading and sale, with a live picture of where every kilogram went |
| Quality checks | Eight rules and a fault model. Each flag shows the numbers behind it |
| Planning | Expected output as a range, before a load is processed |
| Buyers | Lots that fit their needs, and requests to buy |
| Brands | Carbon and EPR reports built from sealed batches |
| Anyone | Passport checks without an account |

## How the proof works

Each step stores a hash of its own facts and of the step before it, so a changed or missing step breaks the chain. When
a batch is sold, its history is signed with the plant's key. The passport page repeats both checks in the browser.

This shows that the record was not changed. It cannot show that a weight was typed correctly in the first place, which is
what the checks and flags are for. [Architecture](docs/ARCHITECTURE.md) explains the limits.

## Optional: the language model

The assistant reads messages by rules and works without a model. For messages that the rules cannot fully read, install
[Ollama](https://ollama.com) and run:

```bash
ollama pull qwen2.5:3b
```

On 25 unseen messages this raised fully correct readings from 60% to 68%. The model only reads. It never writes a record
or an answer. [How this was measured](docs/TESTING_REPORT.md#reading-messages)

## Put a demo online

[render.yaml](render.yaml) describes a public demo that runs on Render's free plan:

1. Sign in at <https://dashboard.render.com> and choose **New**, then **Blueprint**.
2. Pick this repository and the branch, then **Apply**. The first build takes several minutes.

It sleeps after 15 idle minutes, and the next visitor waits about a minute. It then starts with a clean example plant,
which also clears whatever earlier visitors did, **passports included**. While it runs, vendors, bins, buyers and accounts
are locked, because every visitor shares them. Any host that runs containers works too. Build the same image with
`docker build --build-arg CIRCULENS_IMAGE=demo -t circulens-demo .`

## Run it for a real plant

1. Set `CIRCULENS_DEMO=false`, `POSTGRES_PASSWORD`, `CIRCULENS_PUBLIC_URL` and `CIRCULENS_SECURE_COOKIES=true` in a
   `.env` file next to `compose.yaml`. Start with an empty database: one that has held the example plant is refused.
2. Put a proxy with HTTPS in front of port 8000, and set `FORWARDED_ALLOW_IPS` to its address.
3. Run `docker compose up --build -d`, then create the first manager:
   `docker compose exec app python -m app.seed admin you@example.com "Your Name"`
4. Set the plant's name and position, and the CO₂e factors your assessor approves, in `backend/app/domain.py`.

**Back up two things:** the database and the signing key. Without the key, new passports cannot be linked to old ones.

```bash
docker compose exec -T db pg_dump -U circulens -Fc circulens > plant.dump
docker compose cp app:/data/signing_key.pem signing_key.pem
```

To restore on a new machine, load both before the app first starts:

```bash
docker compose up -d --wait db
docker compose exec -T db pg_restore -U circulens -d circulens < plant.dump
docker compose run --rm -T -u root app sh -c \
  'cat > /data/signing_key.pem && chown plant /data/signing_key.pem && chmod 600 /data/signing_key.pem' < signing_key.pem
docker compose up -d
```

Then open any old passport: it should still pass all four checks.

The interactive API reference at `/api/docs` is public and loads its page from a CDN. Block that path in the proxy if you
do not want it.

All settings are described in [backend/.env.example](backend/.env.example).

## Work on it

| Task | Command |
| --- | --- |
| Backend tests | `cd backend`, then `.venv/bin/python -m pytest` (Windows: `.venv\Scripts\python -m pytest`) |
| Frontend checks | `cd frontend`, then `npm run lint`, `npm test`, `npm run build` |
| Browser tests | `cd frontend`, then `npm run build` and `npm run e2e`. The first time, also `npx playwright install chromium` |
| Score the message reader | `cd backend`, then `python -m evals.run` |
| API reference | <http://localhost:8000/api/docs> |

```
backend/app       API, custody steps, ledger, checks, models, assistant
backend/evals     labelled messages and the script that scores them
backend/tests     tests, run on SQLite and PostgreSQL
frontend/src      web app
docs              architecture, design, testing report, audit and plan
ai                the original specification
```

## Limits to know about

- The yield and fault models are trained on simulated runs. Retrain on your own records once there are 400:
  `python -m app.ml train --plant`.
- WhatsApp is built and tested with signed messages in Meta's format, but has not been connected to a live account.
- One deployment serves one plant.
- Carbon factors are indicative and not certified.
