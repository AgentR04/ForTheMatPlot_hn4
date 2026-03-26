/**
 * Copy + demo reply heuristics for the in-app batch assistant (manager / brand).
 * Backend integration can replace matchAssistantReply with an API call later.
 */

export function getAssistantWelcome(role) {
  if (role === 'brand') {
    return {
      title: 'Verification assistant',
      intro:
        'Ask about verified tonnage, passports, EPR evidence, carbon indicators, and anomaly summaries in plain language. QR-linked custody events stay the source of truth for anything we discuss.',
    }
  }
  return {
    title: 'Operations assistant',
    intro:
      'Guide batches from collection through segregation, processing, and dispatch with natural language. I flag risky steps (e.g. dispatch before processing) and tie answers to QR checkpoints and demo batch history.',
  }
}

export function getSuggestedPrompts(role) {
  if (role === 'brand') {
    return [
      'Summarize March verified tonnage by material',
      'Which batches have open anomaly flags?',
      'Explain carbon avoidance vs virgin baseline for HDPE',
    ]
  }
  return [
    'What is our trailing yield trend for HDPE?',
    'Flag any batch that might be dispatched before QC',
    'Walk me through custody checkpoints for BCH-2025-D01',
  ]
}

/**
 * @param {string} text
 * @param {'manager'|'brand'} role
 * @param {string} pathname
 * @returns {string}
 */
export function matchAssistantReply(text, role, pathname) {
  const t = text.toLowerCase().trim()

  if (/^(hi|hello|hey)\b/.test(t)) {
    return 'Hello — ask about batches, yields, carbon, anomalies, dispatch, or QR custody steps. This is a demo: replies use static app data, not a live model.'
  }

  if (/help|^what can you/.test(t)) {
    return role === 'brand'
      ? 'Try: verified weights by material, passport deep-links, EPR reporting period, or anomaly rollups. I mirror how CIRCULENS structures evidence for auditors.'
      : 'Try: yield trends, batch status, dispatch vs processing order checks, or a custody timeline. Mention a batch ID (e.g. BCH-2025-D01) for tighter answers.'
  }

  if (/yield|recovery|output/.test(t)) {
    return 'Demo insight: HDPE batches in the dataset cluster around ~82% yield; PET runs slightly higher. Open **Carbon** or **Batches** for chart-backed detail — in production this assistant would query the same metrics API.'
  }

  if (/carbon|co2|emission/.test(t)) {
    return 'Carbon avoidance uses material-specific factors vs virgin (see **Carbon** page). Ask by material (PET, HDPE, …) for a facility-level rollup in a full deployment.'
  }

  if (/anomal|flag|risk/.test(t)) {
    return 'Flagged batches appear under **Anomalies** with reasons like segregation mismatch or excessive loss. I can escalate wording for compliance, but approvals stay with your plant rules — demo data only here.'
  }

  if (/dispatch|buyer|recipient/.test(t)) {
    return 'Dispatched rows show weighbridge-backed weights and recipients (EPR **Batch register**). I can compare run-rates to targets; risky patterns like dispatch-before-QC would trigger an approval prompt in a connected system.'
  }

  if (/qr|scan|checkpoint|custody/.test(t)) {
    return 'QR scans anchor custody: intake → segregation → processing → QC → dispatch. Each scan ties an operator and timestamp to the batch passport. Field workers use **Scan**; managers trace events on **Batches** / passport pages.'
  }

  if (/epr|report|pwm|compliance/.test(t)) {
    return role === 'brand'
      ? '**EPR report** builds prorated targets, material mix, and a PDF export from dispatched batches. Narrow the month range to see charts and tables react.'
      : 'EPR tooling lives under **EPR Export** — prorated targets, stacked monthly dispatch, and batch-level evidence for auditors.'
  }

  if (/passport|verify|audit/.test(t)) {
    return role === 'brand'
      ? 'Use **Verification** for the brand view of verified material, or **Passports** to open any batch’s public passport. Each URL is shareable for third-party audit.'
      : 'Open **Passports** to pick a batch, or jump from **Batches** → View full passport. Public `/passport/:id` pages are immutable after seal.'
  }

  if (/bch-|batch/.test(t)) {
    return 'If you name a batch ID (e.g. BCH-2025-D01), cross-check **Batches** or the passport for live demo fields: weights, trust score, anomaly flag, and event timeline.'
  }

  if (pathname.includes('batches')) {
    return 'You’re on **Batch management** — filter by status or material, then open the drawer for events. Ask about a specific batch ID for a concise custody recap.'
  }
  if (pathname.includes('anomal')) {
    return 'You’re on **Anomalies** — demo actions (review / escalate) persist in session storage. I can summarize patterns; resolving issues still needs human sign-off.'
  }
  if (pathname.includes('carbon')) {
    return 'You’re on **Carbon** — facility and material breakdowns drive the numbers I’d cite for impact questions.'
  }
  if (pathname.includes('epr')) {
    return 'You’re on **EPR** — change the reporting window to see chart and table data update from the same dispatched batch set.'
  }
  if (pathname.includes('verify')) {
    return 'You’re on **Verification** — brand-facing summary of verified recycled material and batch table with passport links.'
  }

  return role === 'brand'
    ? 'I don’t have a tailored match for that yet. Try rephrasing with material, time period, or “passport / EPR / anomaly”. Demo mode uses keyword routing; plug in your LLM + tools here later.'
    : 'I don’t have a tailored match for that yet. Try yield, carbon, anomalies, dispatch, QR checkpoints, or a batch ID. Demo mode uses keyword routing; swap in your model + APIs when ready.'
}
