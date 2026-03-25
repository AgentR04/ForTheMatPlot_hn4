CIRCULENS
Complete End-to-End Implementation Plan
Intelligent Traceability Management System for Recycled Materials
Problem Statement
Intelligent Traceability
Management and
Visualization for
Recycled Materials
(PS1)
Tech Stack
React · FastAPI · GCP
BigQuery · Vertex AI
(Gemma 2B) · n8n
Cloud · WhatsApp
Business API
SLM Constraint
≤ 3B parameters · Lowresource deployable ·
Prompt-engineering first
1. System Overview
CIRCULENS is a compound AI system that tracks every kilogram of recyclable material from the
moment a picker scans a bin on the street, through every stage of processing at a facility, to the
moment it is sold to a manufacturing partner. The system proves the chain of custody is real, unbroken,
and trustworthy.
The Three Planes
The system is organized into three planes. Each feature lives in exactly one plane. Keep this separation
clean and the architecture will never become confusing.
Plane Responsibility Technologies
Input Plane How data enters the system from
any channel
WhatsApp, Web Chat, QR Scan,
Voice IVR, Manual Form
Intelligence Plane How data is understood, validated,
stored, and analyzed
Gemma 2B, n8n, FastAPI, BigQuery,
XGBoost, Isolation Forest
Trust Plane How data is presented to prove
credibility
React Dashboard, Material Passport,
Carbon Report, EPR PDF
One-Sentence Architecture
Flow
A message arrives in any channel → n8n routes it → SLM extracts structured JSON →
Pydantic validates it → BigQuery stores it → ML models analyze it → the dashboard
shows it → a passport proves it.
2. Complete Tech Stack
Layer Technology Notes
SLM Gemma 2B Vertex AI Model Garden, 4-bit quantized,
under 2 GB RAM
Agent Orchestrator n8n Cloud AI Agent Node with LangChain community
nodes
Inference Engine GCP Vertex AI Model Garden endpoint — use GCP credits
here
Data Warehouse GCP BigQuery Single dataset: circulens_db, region: asiasouth1
ML Models Scikit-learn / XGBoost Deployed as GCP Cloud Functions
(serverless)
ML Monitoring Vertex AI Model Monitoring Tracks prediction drift automatically
Backend API FastAPI (Python) Hosted on GCP Cloud Run, serverless
containers
Frontend React + Vite + Tailwind SPA with React Router for role-based
navigation
Charts Recharts + Plotly.js Recharts for KPIs; Plotly for the Sankey
diagram
WhatsApp Meta Business Cloud API Free tier — no review needed for hackathon
demo
Voice IVR Twilio Voice → Speech-to-Text → NLP pipeline
QR Generation qrcode.js Client-side QR PNG generation
PDF Export jsPDF Client-side EPR compliance PDF generation
Schema Validation Pydantic v2 (Python) Runs inside FastAPI before every BigQuery
write
Prompt Versioning Git JSON file All system prompts versioned as
circulens_prompts.json
3. Database Schema (BigQuery — dataset: circulens_db)
All tables live in one dataset: circulens_db. The schema is designed for immutability — once a batch is
dispatched, its passport is locked and no record can be modified.
Table: collection_events
Populated when a QR bin is scanned or a pickup is logged. This is the first-mile event.
Field Type Purpose
batch_id STRING
PRIMARY Format: COL-YYYYMMDD-XXXX
bin_id STRING Unique ID of the physical collection bin
worker_id STRING Worker who scanned the QR
gps_lat / gps_lng FLOAT Captured from browser Geolocation API
timestamp TIMESTAMP Auto-set on record creation
material_type STRING PET / HDPE / MIXED / EWASTE / OIL /
CARDBOARD
estimated_weight FLOAT kg — estimated at scan, confirmed at intake
vendor_id STRING Scrap dealer or collector identity
channel STRING WHATSAPP / WEBCHAT / QR_SCAN / VOICE /
MANUAL
raw_input STRING Original message exactly as received — never
modified
confidence_score FLOAT 0.0 to 1.0 — SLM extraction confidence
Table: batches
Master record. One row per batch. Created at intake. All child records link here. The central table of the
entire system.
Field Type Purpose
batch_id STRING
PRIMARY Format: B-YYYYMMDD-XXXX
parent_batch_id STRING NULL for first-gen; set for post-segregation splits
intake_weight FLOAT kg — confirmed on weighbridge. All loss %
anchors to this
material_type STRING Material classification
status STRING INTAKE / SEGREGATED / PROCESSING / QC /
DISPATCHED
trust_score FLOAT 0–100, calculated by Trust Scorer ML tool
carbon_saved_kg FLOAT Calculated at dispatch, locked with passport
passport_url STRING Public URL: circulens.app/passport/{batch_id}
passport_locked BOOLEAN TRUE once dispatched — immutable after this
Table: process_events
One row per processing step. Covers segregation, washing, shredding, baling, QC, and dispatch.
Field Type Purpose
event_id STRING
PRIMARY Unique event identifier
batch_id STRING FK Links to batches table
event_type STRING SEGREGATION / PROCESSING / QC /
DISPATCH
input_weight /
output_weight FLOAT kg at each stage transition
loss_pct FLOAT Calculated: (input − output) / input × 100
processing_time_min FLOAT Used by anomaly detector for speed checks
anomaly_flag BOOLEAN Set by rule engine or Isolation Forest
anomaly_reason STRING LLM-generated plain English explanation
Table: ml_predictions
Stores every ML model output for Vertex AI Model Monitoring. The actual_value column is updated
post-process, enabling drift detection.
Field Type Purpose
batch_id STRING FK Links to batches table
model_name STRING YIELD_PREDICTOR / ANOMALY_DETECTOR /
TRUST_SCORER
predicted_value FLOAT Model output at prediction time
actual_value FLOAT NULL until confirmed — updated post-process
model_version STRING Enables comparison across prompt / model
versions
4. Environment Setup
GCP Project Setup
• Create a new GCP project named circulens-hack
• Enable APIs in one command: BigQuery, Vertex AI, Cloud Run, Cloud Functions, Cloud Build, Secret
Manager
• Create Service Account named circulens-sa with roles: BigQuery Data Editor, Vertex AI User, Cloud Run
Invoker
• Download the service account JSON key — this is your credentials file for all GCP calls
• Create BigQuery dataset circulens_db in region asia-south1 (Mumbai — closest to your use case)
• Load the Kaggle dataset CSV files via BigQuery Console upload
Vertex AI SLM Deployment
• Go to Vertex AI → Model Garden → search for Gemma 2B → Deploy to Endpoint
• Machine type: n1-standard-4 (sufficient for 2B model at 4-bit quantization)
• Endpoint name: circulens-slm. Note the Endpoint ID — used in every n8n and FastAPI call
• Verify with one curl test before proceeding
n8n Cloud Setup
• Create n8n Cloud instance using your credits
• Install community nodes: @n8n/n8n-nodes-langchain and n8n-nodes-bigquery
• Create credential: Google BigQuery OAuth2 using the service account JSON
• Create credential: HTTP Header Auth for Vertex AI endpoint
• Set environment variables: VERTEX_ENDPOINT_URL, WHATSAPP_TOKEN, WHATSAPP_PHONE_ID
FastAPI Backend Structure
Module / File Responsibility
main.py FastAPI app entry point
routers/nlp.py NLP endpoint — calls Vertex AI SLM
routers/batches.py CRUD operations for batch data
routers/ml.py ML model tool endpoints
routers/passport.py Passport generation and retrieval
routers/dispatch.py Partner matching and dispatch logic
models/schemas.py All Pydantic validation schemas
utils/bigquery.py BigQuery client wrapper
utils/carbon.py Carbon calculation logic
ml_models/yield_model.pkl Trained XGBoost regressor
ml_models/anomaly_model.pkl Trained Isolation Forest
PART A
Core Features
Must-Have for Demo · Priority P0
The following five features form the non-negotiable foundation of CIRCULENS. Every other capability is
built on top of these. Without these working end-to-end, the demo cannot proceed.
Feature 01 · Smart Collection Node (QR Bin Scan) P0 · CORE
Every physical waste collection bin has a unique QR code printed and laminated on it. When a pickup
worker scans it with their phone, the system logs the first-mile event — the moment that currently has
zero data in any recycling ERP.
Implementation Steps
• Bin Registration: Create a bins lookup table in BigQuery with fields: bin_id, gps_lat, gps_lng,
location_name, expected_material_type, assigned_vendor_id
• QR Generation: Pre-generate QR codes as PNG files using qrcode.js. Each QR encodes the URL:
https://circulens.app/scan/{bin_id}. Print and laminate physically.
• PWA Scan Page: Build a React route at /scan/:bin_id. On page load, read bin_id from URL params. Use
browser Geolocation API to get GPS. Show simple form: material type dropdown, weight estimate, photo
upload, and a large LOG PICKUP button.
• Backend POST: Submit to /api/collection with bin_id, worker_id, GPS coords, material type, weight
category, and channel=QR_SCAN. Backend generates batch_id, writes to collection_events, and returns
confirmation.
• Live Map: Dashboard shows a Leaflet.js map with colored markers — Blue = Scanned, Yellow = In Transit,
Green = Delivered. Status updates via subsequent entries.
Feature 02 · NLP Data Entry (Web Chat) P0 · CORE
A chat interface on the facility dashboard where operators type in plain English and the system
converts it to structured database records via a two-step SLM pipeline.
The Two-Step SLM Pipeline
This is the core intelligence of the entire system. Two sequential calls to Gemma 2B.
Step Description
Call 1
Intent Classification — Classifies input into exactly one of: PURCHASE,
PROCESSING, DISPATCH, QUERY, SIMULATION, OTHER. Temperature: 0.0
(fully deterministic). Response must be only the intent word.
Call 2
Entity Extraction (only if intent is PURCHASE, PROCESSING, or DISPATCH)
— Extracts structured JSON fields: event_type, material_type, quantity_kg,
vendor_id, date, quality_grade, contamination_pct, notes. Temperature: 0.1.
Null for any unmentioned field.
Self-Correction Loop
• SLM returns JSON → Pydantic validator checks the schema
• If validation fails, send the error back to SLM: 'Your response had this error: {error}. Correct only the
invalid fields and return the full JSON.'
• Re-validate. Maximum 2 retries.
• After 2 failures, return to user: 'I could not understand some details. Could you clarify the quantity and
material type?'
• Log retry_count and full trace to agent_traces table — this is your MLOps evaluation data
Confirmation
Reply
Logged: Purchase of 300 kg PET from Vendor Rajan on 2026-03-25. Predicted yield:
258 kg (86% based on Rajan's history). Estimated carbon saving: 540 kg CO2 if
processed. Batch ID: B-20260325-0087
Feature 03 · Conversational Reporting & Querying P0 · CORE
When intent is QUERY, the system runs a query parameter extraction step, builds a BigQuery SQL
query deterministically in Python, and narrates the result. The SLM never writes SQL directly.
Query Extraction
The SLM extracts a structured JSON filter object with fields: metric, material_type, vendor_id,
date_from, date_to, and group_by. Your Python code translates this JSON to SQL — the SLM never
touches SQL syntax.
Critical Rule The SLM produces a JSON filter object. Python code translates it to SQL. The SLM
never writes SQL directly. This separation is what makes the system reliable.
Narrative Generation
After the query returns results, pass the numbers back to the SLM with a prompt that instructs: write 2–
3 sentences in plain English — include the key number, whether it is good or bad vs typical
benchmarks, and one actionable observation.
Feature 04 · Visual Dashboard P0 · CORE
Dashboard Routes
Route Purpose
/ Overview: Summary KPIs + Sankey diagram
/batches Batch list with detail modal
/anomalies Anomaly management and review
/carbon Carbon Impact page with trend
/epr EPR compliance page and export
/passport/:id Public passport (no auth required)
/scan/:bin_id Collection node PWA
Key Components
• KPI Header Bar: Four cards — Total Material Processed (kg), Overall Yield %, Carbon Saved (kg CO2),
EPR Tonnage Verified. Auto-refresh every 60 seconds.
• Sankey Diagram (Most Important Visual): Built with Plotly.js using source-target-value triplets. Left nodes =
Vendors / Collection Points; Middle nodes = Sorting, Segregation, Processing; Right nodes = Final outputs
(PET Flakes, HDPE Pellets); Red branch = Rejected / Waste. Node widths are proportional to weight in
kg.
• Batch Timeline: Chronological card list showing Batch ID, material type chip, status progress bar, trust
score dot (green/yellow/red), and anomaly flag badge. Clicking a card opens a detail modal with the full
process event timeline.
• Prediction vs Actual Chart: A dual-line Recharts LineChart. When the predicted yield line and actual yield
line diverge, it signals model drift — your MLOps story made visible.
Feature 05 · Stakeholder-Specific Trust Views P0 · CORE
Role What They See Key Components
Field Worker Only their own collection tasks for
today. No charts, no analytics.
Task cards, Mark as Done button,
simple PWA interface
Plant Manager
Full dashboard — all KPIs, Sankey,
batch list, anomaly alerts, vendor
scorecard
Everything — the power user view
Brand / Regulator
Clean verified summary only. Total
tonnage, credibility indicators, no raw
data.
Verification badge, EPR export,
QR scanner
Implementation
• Mock Auth: 3 pre-set accounts (worker@, manager@, brand@), all with password 'demo'. Store role in
React Context. No real JWT needed for the demo.
• Role Guard: Wrap routes in a RoleGuard component that checks context and redirects unauthorized
users.
• Brand View: Prominent 'VERIFIED MATERIAL' headline, data completeness progress bar, verification
badge for ESG screenshots. No vendor names or prices exposed.
• EPR Export: jsPDF generates a compliance PDF with total tonnage, carbon summary, declaration text,
and a QR code linking to the live dashboard.
PART B
Additional Features
Strong Differentiators · Priority P1 & P2
These features elevate CIRCULENS from a working demo to a complete, production-minded system.
Each one adds a layer of real-world value — for regulators, brands, operations managers, and the
wider EPR compliance ecosystem.
Feature 06 · WhatsApp Logging P1 ·
DIFFERENTIATOR
Field workers and scrap dealers send WhatsApp messages to your business number exactly as they
would text anyone. The processing pipeline is identical to web chat — same backend, same SLM,
same database.
Implementation Steps
• Create Meta Developer App (Business type). Add WhatsApp product. Get test phone number from Meta
(free, no review needed). Set webhook URL to your n8n cloud instance.
• Subscribe to messages webhook event. Handle Meta's GET verification in n8n using an IF node that
returns the hub.challenge parameter.
• n8n Workflow — WhatsApp Handler: Node 1 = Webhook receives all incoming messages. Node 2 =
Function Node extracts message body and sender phone. Node 3 = HTTP Request POSTs to FastAPI
/api/nlp/process. Node 4 = Function Node formats the response into a WhatsApp reply. Node 5 = HTTP
Request calls WhatsApp Send Message API.
• The FastAPI /api/nlp/process endpoint is shared between web chat and WhatsApp — only the channel
field differs.
• Format replies using WhatsApp bold (*asterisks*) and emojis for readability.
Demo Tip
Have a teammate send a WhatsApp message from a real phone during the
presentation. The judge watches the dashboard update in real time. Rehearse this
sequence at least 10 times before presenting.
Feature 07 · Voice Input (IVR) P2 ·
SUPPLEMENTARY
Voice input for workers who cannot type. Twilio handles call reception and transcription. The
transcription feeds into the identical NLP pipeline used by every other channel.
• Create Twilio account. Buy a phone number. Set webhook for incoming calls to /api/voice/incoming.
• TwiML response plays a greeting (Hindi/English) and records up to 30 seconds. Twilio handles
transcription.
• Transcription is POSTed to /api/voice/transcription — feeds into the identical NLP pipeline.
• Call worker back with TTS confirmation using Twilio outbound call API.
Demo
Approach
Record a 15-second audio clip. Play it during presentation. Show transcription
appearing on screen. Show dashboard updating. This avoids all live call failure points.
Feature 08 · Digital Material Passport P1 ·
DIFFERENTIATOR
Every dispatched batch gets a unique, public, read-only URL that proves its full chain of custody. No
login required. A buyer, regulator, or brand can scan the QR and verify the entire journey in 5 seconds.
Implementation Steps
• Trigger: When batch status changes to DISPATCHED, trigger passport generation in the backend.
• Data Assembly: Gather from BigQuery — collection event, all process events in order, vendor details, final
output weight and quality grade, trust score with explanation, carbon savings, partner/buyer.
• JSON Snapshot: Serialize the complete passport as JSON. Store in batches.passport_json. Set
passport_locked = TRUE. This is immutable from this point.
• URL Generation: Public URL is https://circulens.app/passport/{batch_id}. Store in batches.passport_url.
• QR Code: Generate QR PNG (base64) using qrcode.js. Send to operator WhatsApp.
Passport Page Sections
Section Content
Header Batch ID, material type, 'Verified by CIRCULENS' badge, Trust Score as
circular progress, dispatch date
Chain of Custody Vertical timeline with stage icons, timestamps, input/output weights per
stage
Mass Balance Input X kg → Output Y kg → Loss Z kg (Z%) as horizontal bar
Carbon Impact 'This batch avoided X kg CO2 — equivalent to planting X trees'
Credibility Notes If trust score < 70: list specific flags. If > 85: show 'All checks passed'
Immutability Footer 'This passport was sealed on {date} and cannot be modified'
Feature 09 · Anomaly Detection & Fraud Flagging P2 ·
DIFFERENTIATOR
The Rule Engine (5 Rules)
Rule Trigger Condition Flag
Excessive Loss loss_pct > (baseline_avg + 2 × std_dev) EXCESSIVE_LOSS
Impossible Weight
Gain output_weight > input_weight IMPOSSIBLE_WEIGHT_GAIN
Impossible Speed processing_time_min <
baseline_min_time PROCESSING_TOO_FAST
Segregation
Mismatch
sum(child_weights) < parent_weight ×
0.90 SEGREGATION_MISMATCH
Vendor Outlier vendor_contamination > historical_avg
× 2 VENDOR_QUALITY_ANOMALY
Isolation Forest (ML Layer)
Train an Isolation Forest on Kaggle dataset features: [loss_pct, processing_time_min,
contamination_pct, yield_pct]. Deploy as a Cloud Function. Call it after every process event alongside
the rule engine. Catches subtle statistical outliers that rules miss.
LLM Explanation Prompt
After flagging, the SLM is prompted: 'You are a recycling operations analyst. A batch has been flagged
as suspicious. Write 2–3 sentences explaining what is suspicious and one possible reason. No
technical jargon. Write for a non-technical factory manager.'
Feature 10 · Carbon Impact Tracker P1 · EMOTIONAL
HOOK
CIRCULENS doesn't just track where waste went — it tells you how much carbon the planet didn't emit
because of it. This is the ESG reporting engine that gives brands a reason to care.
Emission Factor Table
Material CO2 Saved per kg Recycled Demo Impact (500 kg batch)
PET Plastic 1.8 kg CO2e 900 kg CO2 avoided
HDPE Plastic 1.65 kg CO2e 825 kg CO2 avoided
E-waste (mixed) 4.5 kg CO2e 2,250 kg CO2 avoided
Aluminium 9.5 kg CO2e 4,750 kg CO2 avoided — use in
demo!
Cardboard / Paper 0.85 kg CO2e 425 kg CO2 avoided
Used Oil 0.7 kg CO2e 350 kg CO2 avoided
Real-World Equivalents (Use in Demo)
• 1 tonne CO2 = 50 trees growing for 1 year
• 1 tonne CO2 = 4,500 km driven in a petrol car
• 1 tonne CO2 = 500 smartphones charged for a year
Implementation
• After every process_event that updates output_weight, calculate: carbon_saved_kg = output_weight ×
EMISSION_FACTORS[material_type]. Update batches.carbon_saved_kg.
• At dispatch, lock the carbon value with the passport.
• Dashboard widget: total CO2 avoided this month (large green number), equivalents with icons, Recharts
AreaChart showing 30-day trend.
• Each passport page shows batch-level carbon savings with equivalents.
• Daily LLM-generated carbon narrative for the Carbon page — 3 sentences suitable for an ESG report.
Feature 11 · AI-Powered Partner Matching (Dispatch) P1 · STRATEGIC
ADVISOR
Instead of hardcoded sales records, the system scores all registered partners against each ready batch
and recommends the best match. Every recommendation is explainable.
Matching Algorithm (4 Factors, Equal Weight)
Factor Points Logic
Grade Fit 25 pts Perfect match: 25. One grade off: 10. Incompatible: 0
(disqualifies)
Volume Fit 25 pts Within range: 25. Within 20% of range: 10. Out of range: 0
(disqualifies)
Distance 25 pts Under 50 km: 25. 50–200 km: 15. 200–500 km: 8. Over
500 km: 2
Reliability Score 25 pts partner.reliability_score (0–1) × 25
Dispatch Confirmation Cascade
When Confirm Dispatch is clicked, 7 things happen simultaneously — this is your most impressive
demo moment:
• dispatch_event written to BigQuery
• batch.status updated to DISPATCHED
• Passport locked (passport_locked = TRUE)
• Carbon savings finalized and locked
• EPR tonnage counter increments
• Passport QR generated and sent to operator via WhatsApp
• Sankey diagram updates in real time — a new flow appears
Feature 12 · EPR PDF Export P1 · COMPLIANCE
VALUE
• FastAPI endpoint /api/epr/export?period=YYYY-MM queries BigQuery for all dispatched batches with
epr_counted = TRUE in the period.
• jsPDF builds the PDF client-side. Pages: Summary table, Material breakdown chart, Carbon Avoidance
Summary (LLM-generated narrative), Declaration with verification instructions.
• Footer on every page: 'This report was generated from verified traceability data. Batch-level verification is
available at circulens.app/passport/{batch_id}.'
Feature 13 · Autonomous Auditor P1 · ACTIVE
PARTICIPANT
A scheduled n8n workflow that runs every 4 hours without anyone asking. It finds anomalies, explains
them, and alerts the manager on WhatsApp. The system is an active participant, not a passive log.
n8n Workflow Nodes
Node Action
Schedule
Trigger Fires every 4 hours
BigQuery
Query
Fetches all batches with anomaly_flag = TRUE and anomaly_reviewed = FALSE
from the past 24 hours
IF Check If no results: end workflow. If results: continue.
Loop For each anomalous batch, fetch or generate the LLM explanation
Aggregate Collect all explanations into a formatted summary message
WhatsApp
Send Push alert to registered manager number
No-Anomaly
Confirmation
Once daily, send 'All batches checked. No anomalies detected.' — this proves the
system is running even when everything is clean.
5. MLOps Pipeline
Most teams will use AI. Very few will talk about keeping AI reliable over time. This section is
your competitive edge.
MLOps Component How It Works Why Judges Care
Schema Validation
Every SLM output passes
Pydantic before touching
BigQuery. Invalid data can never
be written.
Proves production-grade
reliability thinking
Retry Tracking
agent_traces stores retry_count
per call. Dashboard chart shows
average retries per intent type.
This is your offline evaluation
pipeline
Prediction Drift
Monitoring
Vertex AI Model Monitoring tracks
predicted vs actual yield. Alert if
deviation > 15% for 3 consecutive
batches.
System self-reports when the
real world changes
Prompt Versioning
All system prompts in a Gittracked JSON file. Deploy new
prompt = commit + redeploy.
Never edit inline.
Treats AI configuration as code,
not magic
LLM-as-a-Judge
20 test cases (input → expected
JSON) run against SLM before
every demo. Score accuracy.
Demonstrates evaluation
discipline
6. SLM Layer — Prompts & Constraints
Temperature Settings
Use Case Temperature Reason
Intent Classification 0.0 Deterministic — must always pick one of 4
buckets
Entity Extraction 0.1 Very low — structured JSON output required
Query Extraction 0.1 Very low — structured JSON output required
Narrative Generation 0.7 Higher — natural language, some variation is
fine
Anomaly Explanation 0.5 Moderate — factual but readable
Prompt Engineering Rules
• Always include the current date in extraction prompts ({TODAY} variable)
• Always say 'Return ONLY valid JSON' — never just 'Return JSON'
• Never ask the model to infer missing data — always instruct 'set null if not mentioned'
• Always list exact enum values: PET|HDPE|MIXED|EWASTE — not just 'material type'
• Keep extraction prompts under 300 tokens — 2B models degrade on long prompts
• Use one-shot examples for any input type that historically caused extraction failures
7. n8n Workflow Map
You need exactly 4 workflows in n8n. Keep each focused. Never build one workflow that tries to do
everything.
Workflow Trigger Node Sequence
WhatsApp Handler Webhook (POST
from Meta)
Receive → Verify type → Extract message →
POST to FastAPI NLP → Format reply →
WhatsApp Send API
Autonomous Auditor Schedule: every 4
hours
BigQuery query → IF anomalies → Loop per
batch → Fetch explanation → Aggregate →
WhatsApp Send
Daily Summary Schedule: 8 AM daily BigQuery aggregation → Format summary →
WhatsApp to manager
Dispatch Cascade Webhook (called by
FastAPI)
Lock passport → Generate QR → Send to
operator WhatsApp → Log dispatch event
8. Implementation Phases
Build in this sequence. Complete each phase fully before moving to the next — a partial Phase 2 is less
valuable than a complete Phase 1.
Phase Tasks
Phase 1 — Foundation
Explore Kaggle dataset. Write schema on paper.
Create BigQuery tables. Load data.
Deploy Gemma 2B on Vertex AI. Test with one
prompt via curl. Verify response.
Build FastAPI skeleton. Implement
/api/nlp/process (intent + extraction). Test with 10
varied inputs.
Build Pydantic schemas. Test self-correction loop
end-to-end. Verify BigQuery writes.
Checkpoint: A text message can be sent to your
API and the structured data appears in
BigQuery.
Phase 2 — Intelligence Layer
Train Yield Predictor (XGBoost) on Kaggle data.
Deploy as Cloud Function. Test predictions.
Build anomaly rule engine + Isolation Forest. Test
with edge cases (impossible weight gain,
excessive loss).
Build Carbon Calculator. Implement Trust Scorer
logic.
Set up Vertex AI Model Monitoring. Verify alerts
work.
Checkpoint: A batch entry triggers prediction,
anomaly check, and carbon calculation
automatically.
Phase 3 — Interface Layer
Build React dashboard skeleton. KPI header.
Batch list component.
Build Sankey diagram with Plotly. Connect to
BigQuery aggregation query.
Build Digital Material Passport page. Implement
QR generation and WhatsApp send.
Implement role-based views. Build Brand view.
Test role switch.
Checkpoint: Dashboard shows live data.
Passport page works. Role switch redirects
correctly.
Phase 4 — Integration Layer
Set up WhatsApp Business API. Build n8n
Workflow 1. Test end-to-end.
Build partner matching algorithm. Build dispatch
UI. Test the confirmation cascade.
Build Autonomous Auditor n8n workflow. Test
alerts arrive on WhatsApp.
Build EPR PDF export.
Checkpoint: WhatsApp message sent from a
real phone updates the dashboard in real time.
Phase 5 — Polish & Demo Prep
Fix all bugs found in end-to-end testing. Seed
realistic data from Kaggle.
Rehearse demo flow 5 times. Prepare fallback
screenshots for every risky step.
Write documentation. Record a backup demo
video in case of live failures.
Checkpoint: Full end-to-end rehearsal passes
without errors. Fallback screenshots prepared for
every risky step.
9. Demo Flow Script
Practice this sequence until every step runs in under 30 seconds without hesitation. Prepare
fallback screenshots for each step.
Act Duration What to Show
Opening Statement 30 sec 'Every kg of plastic in India's recycling chain is currently
unverified. We built the layer that makes it verifiable.'
Act 1 — First Mile 2 min Scan a printed QR code on a phone. Show the collection
event appear on the Plant Manager map in real time.
Act 2 — WhatsApp
Entry 2 min
Teammate sends WhatsApp from a real phone. Show
dashboard update. Show confirmation reply arrive on the
phone.
Act 3 — The Sankey 1 min Show the Sankey diagram. Point to the waste branch. 'This
is where trust breaks down today. We make it visible.'
Act 4 — Anomaly
Alert 1 min Click a pre-prepared flagged batch. Show red badge. Read
the LLM explanation. 'Found this without being asked.'
Act 5 — Passport 1 min Show dispatched batch. Click View Passport. Show public
URL. Scan QR on phone. Passport opens instantly.
Act 6 — Carbon 30 sec Show carbon widget. '2.3 tonnes CO2 avoided. Equivalent
to planting 115 trees. Goes into their ESG report.'
Act 7 — Brand View 30 sec Switch role to Brand. Show clean verification view. Click
Download PDF. 'This is what auditors see.'
Closing Statement 30 sec 'Vartul solves operations. We solve trust. Every kilogram
provable. Every loss visible. Every report automated.'
CIRCULENS
Every kilogram provable. Every loss visible. Every report automated.