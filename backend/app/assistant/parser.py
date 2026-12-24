"""Reads messages without a model: numbers, ids, names, dates and common words.

Covers English, Hindi, Marathi and romanised Hindi. It runs on every message, because these facts
can be checked against the text itself, and it is the whole reader when no model is available.
"""

import re
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from difflib import SequenceMatcher

from ..domain import PLANT_TZ

INTENTS = ("INTAKE", "PICKUP", "PROCESS", "DISPATCH", "QUERY", "FORECAST", "OTHER")
METRICS = ("received", "dispatched", "yield", "loss", "co2e", "flags", "stock", "contamination",
           "loads", "trust", "batch")
GROUPS = ("material", "vendor", "month")

MATERIAL_WORDS = {
    "PET": ["pet", "p.e.t", "bottle", "bottles", "botal", "पीईटी", "पेट", "बोतल", "बोतलें",
            "बाटली", "बाटल्या"],
    "HDPE": ["hdpe", "hd", "एचडीपीई", "crate", "crates", "jerrycan", "jerry can", "डब्बा"],
    "ALUMINIUM": ["aluminium", "aluminum", "alu", "can", "cans", "एल्युमिनियम", "एल्यूमिनियम",
                  "अ‍ॅल्युमिनियम", "अॅल्युमिनियम"],
    "CARDBOARD": ["cardboard", "carton", "cartons", "gatta", "paper", "गत्ता", "पुठ्ठा", "कागज",
                  "कागद"],
    "EWASTE": ["ewaste", "e-waste", "e waste", "electronic", "electronics", "ई-कचरा", "ई कचरा",
               "इलेक्ट्रॉनिक"],
    "OIL": ["oil", "used oil", "tel", "तेल"],
    "MIXED": ["mixed", "mix", "garbage", "trash", "kachra", "मिक्स", "मिला-जुला", "मिश्र",
              "मिश्रित", "कचरा"],
}

ANY_WASTE = ["garbage", "trash", "kachra", "कचरा"]

INTENT_WORDS = {
    "INTAKE": ["bought", "buy", "purchase", "purchased", "received", "receive", "intake",
               "arrived", "weighed in", "got", "came in", "delivered by", "kharida", "kharidi",
               "aaya", "aya", "mila", "liya", "खरीदा", "खरीदी", "आया", "आई", "मिला", "लिया",
               "खरेदी", "आला", "आले", "मिळाला", "मिळाले", "घेतला", "घेतले"],
    "PICKUP": ["picked up", "pickup", "pick up", "collected", "collect", "emptied", "uthaya",
               "utha liya", "उठाया", "उठा लिया", "इकट्ठा", "उचलला", "उचलले", "गोळा"],
    "PROCESS": ["processed", "process", "washed", "shredded", "shred", "baled", "melted",
                "output", "came out", "dhoya", "nikla", "धोया", "प्रोसेस", "निकला", "धुतले",
                "प्रक्रिया", "निघाले", "निघाला"],
    "DISPATCH": ["dispatch", "dispatched", "ship", "shipped", "send", "sent", "sold", "sell",
                 "leaving", "bheja", "bhej", "becha", "भेजा", "भेज", "बेचा", "डिस्पैच", "पाठवा",
                 "पाठवला", "पाठवले", "विकला", "विकले"],
}
QUERY_WORDS = ["how much", "how many", "query", "check", "what", "which",
               "show", "list", "where", "who", "total",
               "compare", "tell me", "report", "kitna", "kitne", "kitni", "kaun", "kahan", "dikhao",
               "batao", "कितना", "कितने", "कितनी", "कौन", "कहाँ", "कहां", "दिखाओ", "बताओ", "क्या",
               "किती", "कोण", "कोणता", "कुठे", "दाखवा", "सांगा", "काय"]
FORECAST_WORDS = ["predict", "forecast", "expect", "will i get", "would i get", "will we get",
                  "would we get", "estimate the yield", "if i process", "if we process",
                  "kitna milega", "milega", "मिलेगा", "मिळेल", "अनुमान", "अंदाज"]
METRIC_WORDS = [
    ("flags", ["flag", "flags", "flagged", "anomal", "suspicious", "problem", "gadbad", "गड़बड़",
               "गडबड", "समस्या"]),
    ("contamination", ["contamination", "contaminated", "dirty", "dirtiest", "clean", "cleanest",
                       "ganda", "गंदा", "घाण"]),
    ("co2e", ["co2", "carbon", "emission", "emissions", "कार्बन"]),
    ("loss", ["loss", "lost", "lose", "losing", "wastage", "wasted", "wasting", "nuksan",
              "नुकसान", "घट", "वाया"]),
    ("yield", ["yield", "recovery", "recovered", "यील्ड", "रिकवरी"]),
    ("dispatched", ["dispatched", "sold", "shipped", "sent out", "sales", "becha", "bheja", "बेचा",
                    "भेजा", "विकले", "पाठवले"]),
    ("stock", ["stock", "in the plant", "ready", "available", "left", "on hand", "bacha", "स्टॉक",
               "बचा", "शिल्लक", "साठा"]),
    ("trust", ["trust", "score", "scores", "भरोसा", "विश्वास"]),
    ("loads", ["batch count", "load count", "how many loads", "how many batches",
               "number of batches", "number of loads",
               "kitne batch", "कितने बैच", "किती बॅच"]),
    ("received", ["received", "receive", "bought", "purchased", "intake", "collected", "came in",
                  "aaya",
                  "kharida", "आया", "खरीदा", "मिला", "आला", "आले", "खरेदी"]),
]
GROUP_WORDS = {
    "vendor": ["by vendor", "per vendor", "which vendor", "each vendor", "who brings",
               "vendor wise",
               "vendor-wise", "vendors", "supplier", "kaun sa vendor", "किस वेंडर", "कौन सा वेंडर",
               "वेंडर", "विक्रेता", "कोणत्या विक्रेत्या"],
    "material": ["by material", "per material", "which material", "each material",
                 "material wise", "material-wise", "materials", "किस माल", "सामग्री"],
    "month": ["by month", "per month", "each month", "monthly", "trend", "month wise",
              "हर महीने", "दर महिन्याला"],
}
YES = {"yes", "y", "ok", "okay", "confirm", "haan", "ha", "han", "ho", "sahi", "हाँ", "हां", "हा",
       "हो", "ठीक", "ठीक है", "बरोबर", "सही", "1", "👍"}
NO = {"no", "n", "cancel", "nahi", "nahin", "nako", "नहीं", "नही", "नाही", "नको", "रद्द", "2"}

UNITS = {
    "kg": 1, "kgs": 1, "kilo": 1, "kilos": 1, "kilogram": 1, "kilograms": 1, "किलो": 1,
    "किलोग्राम": 1, "किग्रा": 1, "कि.ग्रा": 1, "केजी": 1,
    "t": 1000, "ton": 1000, "tons": 1000, "tonne": 1000, "tonnes": 1000, "टन": 1000,
    "quintal": 100, "quintals": 100, "क्विंटल": 100,
}
_NUMBER = r"\d+(?:,\d{2,3})*(?:\.\d+)?"
_UNIT = "|".join(sorted((re.escape(u) for u in UNITS), key=len, reverse=True))
_QTY = re.compile(rf"(?<![\w.-])({_NUMBER})\s*({_UNIT})(?![\w\u0900-\u097F])", re.I)
_PERCENT = re.compile(rf"({_NUMBER})\s*(?:%|percent|per cent|प्रतिशत|टक्के)", re.I)
_MINUTES = re.compile(
    rf"({_NUMBER})\s*(minutes?|mins?|hours?|hrs?|मिनट|मिनिटे|मिनिटं|घंटे|घंटा|तास|ghante)", re.I)
# After a hyphen any four characters count as a batch number, so a misread one is reported as
# unknown instead of ignored. After a space only the ones we print do, so that "B-20261130 sold"
# is not read as one.
_BATCH = re.compile(r"\bB[- ]?(\d{8})(?:-([0-9A-Z]{4})|[- ]?([2-9A-HJKMNP-TV-Z]{4}))\b", re.I)
_BIN = re.compile(r"\bBIN[- ]?(\d{1,6})\b|(?:बिन|डिब्बा)\s*(\d{1,6})", re.I)


@dataclass
class Reading:
    intent: str = "OTHER"
    material: str | None = None
    quantities: list[float] = field(default_factory=list)
    input_kg: float | None = None
    quantity_kg: float | None = None
    vendor_id: str | None = None
    partner_id: str | None = None
    bin_id: str | None = None
    batch_id: str | None = None
    contamination_pct: float | None = None
    duration_min: float | None = None
    metric: str | None = None
    group_by: str | None = None
    period: tuple[date, date] | None = None
    period_label: str | None = None


def normalise(text: str) -> str:
    """Lower case, with Devanagari digits as ASCII."""
    return "".join(str(int(c)) if c.isdecimal() else c for c in text).lower().strip()


def has(text: str, words: list[str]) -> bool:
    return any(re.search(rf"(?<![\w\u0900-\u097F]){re.escape(w)}(?![\w\u0900-\u097F])", text)
               for w in words)


def number(raw: str) -> float:
    return float(raw.replace(",", ""))


def quantities(text: str) -> list[float]:
    return [round(number(n) * UNITS[u.lower()], 2) for n, u in _QTY.findall(text)]


_CONSONANTS = dict(zip(
    "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ",
    "k kh g gh n ch chh j jh n t th d dh n t th d dh n p ph b bh m y r l v sh sh s h l".split(),
    strict=True))
_VOWELS = dict(zip("अआइईउऊऋएऐओऔऍऑ", "a a i i u u ri e ai o au e o".split(), strict=True))
_SIGNS = dict(zip("ािीुूृेैोौॅॉ", "a i i u u ri e ai o au e o".split(), strict=True))


def romanise(text: str) -> str:
    """Devanagari to rough Latin, close enough to compare a spoken name with a stored one."""
    out = []
    for word in re.split(r"(\s+)", text.replace("\u093c", "")):
        latin = ""
        for i, c in enumerate(word):
            following = word[i + 1] if i + 1 < len(word) else ""
            if c in _CONSONANTS:
                latin += _CONSONANTS[c]
                # A bare consonant carries "a", except at the end of a word.
                if following and following not in _SIGNS and following != "्":
                    latin += "a"
            elif c in _VOWELS or c in _SIGNS:
                latin += _VOWELS.get(c) or _SIGNS[c]
            elif c in "ंँ":
                latin += "m" if following in tuple("पफबभम") else "n"
            elif c not in "्ः":
                latin += c
        out.append(latin)
    return "".join(out)


def match_name(text: str, names: dict[str, str], floor: float = 0.84) -> str | None:
    """Find a known name in the text, tolerating spelling. Returns its id."""
    words = re.findall(r"[\w.&]+", romanise(text.lower()))
    best, best_score = None, floor
    for id_, name in names.items():
        parts = name.lower().split()
        for candidate, weight in [(name.lower(), 1.0), (parts[0], 0.97)]:
            size = len(candidate.split())
            if len(candidate) < 4:
                continue
            for i in range(len(words) - size + 1):
                window = " ".join(words[i:i + size])
                score = SequenceMatcher(None, window, candidate).ratio() * weight
                if score > best_score:
                    best, best_score = id_, score
    return best


def read_period(text: str, today: date) -> tuple[tuple[date, date], str] | None:
    """An inclusive start and end date with the words for it."""
    month_start = today.replace(day=1)
    if has(text, ["yesterday", "काल"]) or (has(text, ["kal", "कल"])):
        day = today - timedelta(days=1)
        return (day, day), "yesterday"
    if has(text, ["today", "aaj", "आज"]):
        return (today, today), "today"
    m = re.search(
        r"(?:last|past|pichle|पिछले|मागील|गेल्या)\s+(\d{1,3})"
        r"\s*(?:days?|din|दिन|दिवस)", text)
    if m and 0 < int(m[1]) <= 730:
        n = int(m[1])
        return (today - timedelta(days=n - 1), today), f"in the last {n} days"
    if has(text, ["last month", "previous month", "pichle mahine", "पिछले महीने",
                  "मागील महिन्यात", "गेल्या महिन्यात"]):
        end = month_start - timedelta(days=1)
        return (end.replace(day=1), end), "last month"
    if has(text, ["this month", "is mahine", "इस महीने", "या महिन्यात"]):
        return (month_start, today), "this month"
    if has(text, ["last week", "previous week", "pichle hafte", "पिछले हफ्ते", "मागील आठवड्यात",
                  "गेल्या आठवड्यात"]):
        end = today - timedelta(days=today.weekday() + 1)
        return (end - timedelta(days=6), end), "last week"
    if has(text, ["this week", "is hafte", "इस हफ्ते", "या आठवड्यात"]):
        return (today - timedelta(days=today.weekday()), today), "this week"
    if has(text, ["this year", "is saal", "इस साल", "या वर्षी"]):
        return (today.replace(month=1, day=1), today), "this year"
    return None


def read(text: str, vendors: dict[str, str], partners: dict[str, str],
         now: datetime | None = None) -> Reading:
    t = normalise(text)
    today = (now or datetime.now(PLANT_TZ)).astimezone(PLANT_TZ).date()
    r = Reading()

    for material, words in MATERIAL_WORDS.items():
        if has(t, words):
            r.material = material
            break
    r.quantities = quantities(t)
    if r.quantities:
        # "300 kg in, 264 kg out": the last weight is the result of the step.
        r.quantity_kg = r.quantities[-1]
    if m := _BATCH.search(t):
        r.batch_id = f"B-{m[1]}-{(m[2] or m[3]).upper()}"
    if m := _BIN.search(t):
        r.bin_id = f"BIN-{int(m[1] or m[2]):03d}"
    if m := _PERCENT.search(t):
        r.contamination_pct = min(number(m[1]), 100)
    if m := _MINUTES.search(t):
        hours = m[2][0] in "h" or m[2] in ("घंटे", "घंटा", "तास", "ghante")
        r.duration_min = number(m[1]) * (60 if hours else 1)
    r.vendor_id = match_name(t, vendors)
    r.partner_id = match_name(t, partners)
    if period := read_period(t, today):
        r.period, r.period_label = period

    asking = "?" in text or has(t, QUERY_WORDS)
    for metric, words in METRIC_WORDS:
        if has(t, words) or (metric in ("flags",) and "anomal" in t):
            r.metric = metric
            break
    for group, words in GROUP_WORDS.items():
        if has(t, words):
            r.group_by = group
            break

    if has(t, FORECAST_WORDS) and r.quantities:
        r.intent = "FORECAST"
    elif asking or (r.metric and not r.quantities and not r.batch_id and (
            # "Bought PET from Rajan" is a purchase missing its weight, not a question.
            r.period or r.group_by or not any(has(t, w) for w in INTENT_WORDS.values()))):
        r.intent = "QUERY"
    else:
        # Order matters: "processed 300 kg from Rajan" is processing, not a purchase.
        for intent in ("DISPATCH", "PROCESS", "PICKUP", "INTAKE"):
            if has(t, INTENT_WORDS[intent]):
                r.intent = intent
                break
        else:
            if r.quantities and r.bin_id:
                r.intent = "PICKUP"
            elif r.quantities and r.material and r.vendor_id:
                r.intent = "INTAKE"
            elif r.batch_id:
                r.intent = "QUERY"
    if r.intent == "QUERY" and r.material == "MIXED" and has(t, ANY_WASTE):
        r.material = None  # "how much kachra came in" asks about everything
    if r.intent == "QUERY" and r.batch_id and not r.group_by:
        r.metric = "batch"
    return r
