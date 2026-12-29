#!/usr/bin/env python3
"""Check public scale figures against their one dated source.

    python _shared/tooling/public_figures.py verify
    python _shared/tooling/public_figures.py table --write
    python _shared/tooling/public_figures.py check <file or directory> [...]
    python _shared/tooling/public_figures.py check --text "<copy>"
    python _shared/tooling/public_figures.py export --out <file>
    python _shared/tooling/public_figures.py export --check <file>

The source is caskeycoding-com/content-strategy/steering/public-figures.json.
`verify` checks its schema and that the generated table in the Markdown file
beside it matches. `check` reads copy, binds each number to the noun it counts
and fails when the number is not that metric's current public value, or a
historical value stated with its own date. `export --out` writes the public
entries for a repo that cannot read this one, and installs this script beside
them. The export records the hash of its own content and of the script, so an
edited or stale copy of either is refused; `check --source` reads an export.

Exit status: 0 clean, 1 mismatch, 2 bad source, path or arguments.

Limits. `check` pairs a number in digits with a listed noun in the same phrase,
the next element, table cell or string, or the same object or tag. It does not
see spelled-out numbers, a label more than six words away or in an identifier
(`safetyChecks: N`), or a number built at run time. A false claim passes if its number is true of another listed
noun right beside it. Prose such as "N checks" about other software can be
flagged; reword it. `check` prints how many figures it matched, so a pass over
copy that states none is visible as 0. This file holds no scale figure: a
public repo may carry a copy of it.

Standard library only.
"""

from __future__ import annotations

import argparse
import bisect
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parents[2]
STEERING = ROOT / "caskeycoding-com" / "content-strategy" / "steering"
SOURCE = STEERING / "public-figures.json"
TABLE_DOC = STEERING / "key-metrics-and-talking-points.md"
TABLE_START = "<!-- public-figures:start (generated; edit public-figures.json) -->"
TABLE_END = "<!-- public-figures:end -->"

TEXT_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".md", ".mdx", ".txt", ".html", ".svg", ".xml"}
SKIP_DIRS = {".git", "node_modules"}
WINDOW = 1000  # characters between a number and its noun, markup included

MONTHS = ("January February March April May June July August September "
          "October November December").split()
SCALES = {"k": 1_000, "thousand": 1_000, "m": 1_000_000, "million": 1_000_000}

NUMBER = r"(?<![\w.,$])(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s*(?:k|m|thousand|million)\b)?\+?"
NUMBER_RE = re.compile(NUMBER, re.I)
NOT_YEAR = r"(?!(?:19|20)\d\d(?!\d|,\d{3}|\.\d|\+|\s*(?:k|m|thousand|million)\b))"
YEAR_RE = re.compile(r"(?:19|20)\d\d")  # a bare year is a date, never a figure
QUALIFIER = r"(?:about|around|roughly|over|more than|nearly|approximately|~)?\s*"
MARK = "\x1f"  # stands where a tag began; \s matches it
MONTH = "(?:" + "|".join(m[:3] + f"(?:{m[3:]})?" for m in MONTHS) + ")"
DATE_RE = re.compile(
    r"(?:\b(?P<prep>as of|by|in|through|until)\s+)?(?:\b(?P<month>" + MONTH
    + r")\b\.?\s+(?:\d{1,2}(?:st|nd|rd|th)?,?\s+)?(?P<year>\d{4})\b|\b(?P<iso>\d{4}-(?:0[1-9]|1[0-2]))(?:-\d\d)?\b)", re.I)
# A sentence, clause, table cell, parenthesis or string literal ends here.
BOUNDARY_RE = re.compile(r"[.!?;](?=\s|$)|[()|]|\n\s*\n|['\"`]\s*,?\s*\n")
SEPARATOR = r"[\s:|=(),'\"\[\]{}/~\u2013\u2014\u2192-]"
SPLIT_RE = re.compile("[" + MARK + "|'\"`]")
AFTER_NOUN = r"(?:\s+on\s+workflow\s+executions)?\s*,?\s*(?:run\s+)?"
RATE_RE = re.compile(AFTER_NOUN + r"(?:(?:per|a|each|every)\s+(?:day|week|month|year)|/day|daily|weekly|monthly|annually|yearly)\b", re.I)
RATE_WORD_RE = re.compile(r"\b(?:daily|weekly|monthly|hourly|annual|annually|yearly|fleet-?\s?wide)\b", re.I)
PERIOD_RE = re.compile(AFTER_NOUN + r"(?:this\s+year|(?:in|during)\s+(?:19|20)\d\d)\b", re.I)
PERIOD_IN_RE = re.compile(r"(?:\b(?:in|during|for)\s+|\(\s*)(?:19|20)\d\d\b", re.I)
# Words that part a number from a later noun: "N rows before the safety
# checks", "N lint checks".
SECOND_RE = re.compile(r"[\s(),;|'\"]*(?:(?:and|with|including)\s+)?" + QUALIFIER + "(" + NUMBER
                       + r")(?=\s+(?:of\s+(?:them|those)\s+)?(?:in|during|for|this|last)\b)", re.I)
UNLINKED = ("and|or|but|before|after|with|without|through|during|for|from|to|until|while|when|by|via|"
            "lint|unit|type|health|build|link|spelling")
# After "safety checks: N", a word in the same element that N counts, unlike
# "to date" or "completed".
COUNTS_OTHER_RE = re.compile(
    r"[^\S" + MARK + r"]*(?!(?:to|so|in|as|by|since|run|total|on|and|or|across|per|a|each|every|last|this|during|"
    r"before|after|with|already|when|while|for|at|of|up|"
    # "N completed in 2026", but not "N recorded outcomes"
    r"[a-z]+(?:ed|ly)(?!\s+(?!(?:in|on|by|so|to|as|since|during|across|before|after|with|this|last)\b)[a-z]))\b)[A-Za-z]", re.I)
# An object literal, or a tag with its attributes, as one record.
BOX_RE = re.compile(r"\{[^{}]{1,1500}\}|<[A-Za-z][^<>]{1,1500}>")
# <dd>{'N'}</dd> or <dd>{N}</dd>: the braces and quotes go, the width stays.
JSX_CHILD_RE = re.compile(r"(?<=>)(\s*)\{(\s*)(['\"`]?)([^{}<>'\"`]*)\3(\s*)\}(?=\s*<)")
KEY = r"(?<![\w-])['\"]?(?P<key>[A-Za-z_][\w-]*)['\"]?\s*[:=]\s*\{?\s*"
STRING_FIELD_RE = re.compile(KEY + r"(?P<quote>['\"`])(?P<text>.*?)(?P=quote)", re.S)
NUMBER_FIELD_RE = re.compile(
    r"(?<![\w-])['\"]?(?P<key>value|figure|count|stat|metric|number|total|amount)['\"]?\s*[:=]\s*\{?\s*"
    r"(?P<text>\d[\d_]*(?:\.\d+)?)\b", re.I)
LABEL_KEY_RE = re.compile(r"label|title|name|heading|metric|unit|caption|term", re.I)
SIZE_KEY_RE = re.compile(r"width|height|id|key|viewBox|order", re.I)
SIZE_BEFORE_RE = re.compile(r"\b(?:" + SIZE_KEY_RE.pattern + r")['\"]?\s*[:=]\s*['\"]?$", re.I)
FIGURE_ONLY_RE = re.compile(r"\s*" + QUALIFIER + "(" + NUMBER + r")\s*(?:to date|so far)?\s*", re.I)

# The only fields an export may carry. A field outside these lists, plus the
# private ones, makes the source invalid.
FILE_FIELDS = ("schema_version", "metrics")
HASH_FIELDS = ("script_sha256", "content_sha256")
METRIC_FIELDS = ("id", "label", "counts", "scope", "usage", "match", "entries")
MATCH_FIELDS = ("noun", "min", "max_gap")
ENTRY_FIELDS = ("id", "status", "public", "value", "display", "wording", "as_of", "as_of_label", "superseded_on")
PRIVATE_ENTRY_FIELDS = ("source",)


class Hit(NamedTuple):
    """One pairing of a number with a noun."""
    start: int      # of the number
    end: int        # of the pairing
    value: int
    metric: dict
    link: str       # text between a label and its number, or the whole record
    noun: int       # offset of the noun
    side: str       # the noun is "after" or "before" the number, or in its "box"
    split: bool     # the two are in different elements, cells or strings


class SourceError(Exception):
    """The figures source, an export or a path cannot be used."""


def digest(data: dict) -> str:
    body = {k: v for k, v in data.items() if k != "content_sha256"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()


def script_text(path: Path = Path(__file__)) -> str:
    return path.read_text(encoding="utf-8")  # universal newlines: CRLF and LF agree


def script_digest(path: Path = Path(__file__)) -> str:
    return hashlib.sha256(script_text(path).encode("utf-8")).hexdigest()


def number_value(text: str) -> int:
    match = re.fullmatch(r"([\d,.]+)\s*([a-z]*)\+?", text.strip(), re.I)
    if not match:
        raise SourceError(f"not a figure: {text!r}")
    return round(float(match[1].replace(",", "")) * SCALES.get(match[2].lower(), 1))


def spaced(noun: str) -> str:
    return noun.replace(" ", r"\s+")


def pick(item: dict, fields: tuple[str, ...]) -> dict:
    return {key: item[key] for key in fields if key in item}


def month_label(as_of: str) -> str:
    return f"{MONTHS[int(as_of[5:]) - 1]} {as_of[:4]}"


def problems(data: dict) -> list[str]:
    """Schema and consistency errors in a source or an export."""
    if data.get("schema_version") != 1 or not isinstance(data.get("metrics"), list) or not data["metrics"]:
        return ["schema_version must be 1 and metrics a non-empty list"]
    out: list[str] = []
    seen: set[str] = set()
    exported = "content_sha256" in data

    def unknown(item: dict, fields: tuple[str, ...], where: str) -> None:
        out.extend(f"{where}: unknown field {key}" for key in item if key not in fields)

    unknown(data, FILE_FIELDS + (HASH_FIELDS if exported else ()), "file")
    for metric in data["metrics"]:
        name = metric.get("id", "?")
        unknown(metric, METRIC_FIELDS, name)
        for key in ("id", "label", "counts", "scope", "usage"):
            if not isinstance(metric.get(key), str) or not metric[key]:
                out.append(f"{name}: {key} must be non-empty text")
        entries = metric.get("entries") or []
        current = sum(e.get("status") == "current" for e in entries)
        if current != 1:
            out.append(f"{name}: {current} current entries, exactly one is required")
        elif any(e.get("public") for e in entries) and not all(
                e.get("public") for e in entries if e.get("status") == "current"):
            out.append(f"{name}: the current entry must be public when a past one is; "
                       "record a held figure as a metric of its own")
        match = metric.get("match")
        if match is None:
            if any(e.get("public") for e in entries):
                out.append(f"{name}: a metric with a public entry needs match")
        else:
            try:
                unknown(match, MATCH_FIELDS, f"{name} match")
                re.compile(match["noun"])
                if not all(isinstance(match[k], int) for k in ("min", "max_gap")):
                    out.append(f"{name}: match.min and match.max_gap must be integers")
            except (KeyError, TypeError, re.error) as exc:
                out.append(f"{name}: bad match ({exc!r})")
        for item in [metric, *entries]:
            if item.get("id") in seen:
                out.append(f"{item.get('id')}: duplicate id")
            seen.add(item.get("id"))
        for entry in entries:
            where = entry.get("id", f"{name} entry")
            unknown(entry, ENTRY_FIELDS + (() if exported else PRIVATE_ENTRY_FIELDS), where)
            value, as_of, label = entry.get("value"), entry.get("as_of"), entry.get("as_of_label")
            if entry.get("status") not in ("current", "historical"):
                out.append(f"{where}: status must be current or historical")
            if not isinstance(entry.get("public"), bool):
                out.append(f"{where}: public must be true or false")
            if not isinstance(value, int) or isinstance(value, bool):
                out.append(f"{where}: value must be an integer")
            if not entry.get("source") and not exported:
                out.append(f"{where}: source is required")
            if not entry.get("display"):
                out.append(f"{where}: display is required")
            stated = list(entry.get("display") or [])
            if entry.get("public"):
                found = NUMBER_RE.search(entry.get("wording") or "")
                stated.append(found[0] if found else "0")
            for text in stated:
                if number_value(text) != value:
                    out.append(f"{where}: {text!r} does not equal value {value}")
            if as_of is None:
                if label is not None or entry.get("status") == "historical":
                    out.append(f"{where}: a historical or labelled entry needs as_of")
            elif not re.fullmatch(r"\d{4}-(?:0[1-9]|1[0-2])", str(as_of)) or label != month_label(as_of):
                out.append(f"{where}: as_of must be YYYY-MM and as_of_label its month")
    return out


def load(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        found = problems(data)
    except (OSError, ValueError, TypeError, AttributeError) as exc:
        raise SourceError(f"{path}: {exc}") from exc
    if "content_sha256" in data and data["content_sha256"] != digest(data):
        found.append("content_sha256 does not match; this export was edited by hand")
    elif "content_sha256" in data and data.get("script_sha256") != script_digest():
        found.append("this script is not the one the export was written with; export again from the source repo")
    if found:
        raise SourceError("\n".join(f"{path.name}: {p}" for p in found))
    return data


def public_export(data: dict) -> dict:
    """Named public fields of public entries; a metric with none is dropped whole."""
    metrics = []
    for metric in data["metrics"]:
        entries = [pick(e, ENTRY_FIELDS) for e in metric["entries"] if e["public"]]
        if entries:
            metrics.append({**pick(metric, METRIC_FIELDS), "match": pick(metric["match"], MATCH_FIELDS), "entries": entries})
    out = {"schema_version": data["schema_version"], "script_sha256": script_digest(), "metrics": metrics}
    out["content_sha256"] = digest(out)
    return out


def dump(data: dict) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def render_table(data: dict) -> str:
    rows = ["| Metric | Value | As of | Context |", "|---|---|---|---|"]
    for metric in public_export(data)["metrics"]:
        for entry in metric["entries"]:
            if entry["status"] == "current":
                first, *rest = entry["display"]
                value = first + (f" ({', '.join(rest)})" if rest else "")
                rows.append(f"| {metric['label']} | {value} | {entry['as_of_label'] or 'not dated'} "
                            f"| {metric['counts']}. {metric['usage']} |")
    return "\n".join([TABLE_START, "", *rows, "", TABLE_END])


def split_table(text: str) -> tuple[str, str, str]:
    if text.count(TABLE_START) != 1 or text.count(TABLE_END) != 1:
        raise SourceError("the generated table markers are missing or repeated")
    head, rest = text.split(TABLE_START)
    body, tail = rest.split(TABLE_END)
    return head, TABLE_START + body + TABLE_END, tail


def flatten(text: str, nouns: re.Pattern) -> str:
    """Blank out markup, keeping every offset so line numbers stay right.

    A tag leaves MARK where it began, so a later step can tell that two words
    sit in different elements. A quoted attribute that states a figure is kept.
    """
    text = JSX_CHILD_RE.sub(lambda m: f"{m[1]} {m[2]}{' ' * len(m[3])}{m[4]}{' ' * len(m[3])}{m[5]} ", text)

    def blank(match: re.Match) -> str:
        found = match[0]
        out = re.sub(r"[^\n]", " ", found)
        if found[0] != "<":
            return out
        for quoted in re.finditer(r"\"[^\"]*\"|'[^']*'", found):
            if nouns.search(quoted[0]) and re.search(r"\d", quoted[0]):
                out = out[:quoted.start()] + quoted[0] + out[quoted.end():]
        return (";" if re.match(r"</?tr\b", found, re.I) else MARK) + out[1:]
    return re.sub(r"</?[A-Za-z][^<>]*>|\{\s*['\"]\s*['\"]\s*\}|&(?:[a-z]+|#\d+);|\*+|`|(?<!\w)_+|_+(?!\w)", blank, text)


def date_of(match: re.Match) -> str:
    if match["iso"]:
        return match["iso"]
    month = [m[:3].lower() for m in MONTHS].index(match["month"][:3].lower()) + 1
    return f"{match['year']}-{month:02d}"


def bound_date(text: str, hit: Hit) -> tuple[str | None, bool]:
    """The date a figure is stated with, and whether the wording leaves doubt.

    Looks between label and number, then just after, then for an earlier "as
    of" in the clause. A clause that opens "In April 2026 ..." may date an
    event instead, so that form only counts in a past figure's favour. A date
    followed by another figure ("as of April 2026, about N ...") dates that one.
    """
    inside = list(DATE_RE.finditer(hit.link))
    if inside:
        return date_of(inside[-1]), False
    tail = re.compile(r"(?:[\s,(|]+(?!(?:as|by|in)\b|" + MONTH + r"\b)[A-Za-z-]+){0,6}[\s,(|]*", re.I).match(text, hit.end)
    after = DATE_RE.match(text, tail.end() if tail else hit.end)
    if after and (after["prep"] or re.search(r"[(|," + MARK + r"]\s*$", text[max(0, after.start() - 40):after.start()])):
        if not re.compile(r"\s*,?\s*" + QUALIFIER + NUMBER, re.I).match(text, after.end()):
            return date_of(after), False
    clause = max((m.end() for m in BOUNDARY_RE.finditer(text, 0, hit.start)), default=0)
    before = [d for d in DATE_RE.finditer(text, clause, hit.start) if d["prep"]]
    for date in reversed(before):
        if date["prep"].lower().startswith("as"):
            return date_of(date), False
    if before and not re.search(r"\w", text[clause:before[0].start()]):
        return date_of(before[0]), True
    return None, False


def find_hits(raw: str, text: str, metrics: list[dict], nouns: re.Pattern) -> list[Hit]:
    """Every pairing of a number with a known noun near it."""
    hits: list[Hit] = []
    ends = [m.start() for m in nouns.finditer(text)]
    # "N ... safety checks". A number is worth binding only with a noun close
    # behind it; the window is wide because the two can sit in sibling elements.
    lead = r"(?:\s*\(\s*(?:" + NUMBER + r")\s*\))?(?:\s*['\"`]\s*,\s*['\"`]|\s*\|(?![^\S\n]*\n))?"
    for number in NUMBER_RE.finditer(text):
        near = bisect.bisect_left(ends, number.end())
        if near == len(ends):
            break
        if YEAR_RE.fullmatch(number[0]) or ends[near] - number.end() > WINDOW:
            continue
        value, best = number_value(number[0]), None
        for metric in metrics:
            rule = metric["match"]
            if value < rule["min"]:
                continue
            gap = r"(?:[\s()=-]*\b(?!\d|(?:" + UNLINKED + r")\b)[A-Za-z][\w'-]*){0,%d}?" % rule["max_gap"]
            found = re.compile(lead + gap + r"[\s()=-]*\b(?P<noun>" + spaced(rule["noun"]) + r")\b", re.I).match(
                text, number.end())
            if found and (best is None or found.end() < best.end):
                between = text[number.end():found.start("noun")]
                best = Hit(number.start(), found.end(), value, metric, "", found.start("noun"), "after",
                           bool(SPLIT_RE.search(between)))
        if best:
            hits.append(best)
    # "Safety checks in 2026: N", and the same across cells, elements and quotes.
    word = SEPARATOR + r"+(?:[A-Za-z][\w'-]*|(?:19|20)\d\d(?:-\d\d)?(?![\d,]))"
    for metric in metrics:
        rule = metric["match"]
        pattern = (r"\b(?:" + spaced(rule["noun"]) + r")\b(?P<link>(?:" + word + r"){0,6}?" + SEPARATOR + r"+)"
                   + NOT_YEAR + r"(?P<number>" + NUMBER + ")")
        for found in re.finditer(pattern, text, re.I):
            value = number_value(found["number"])
            if (value < rule["min"] or COUNTS_OTHER_RE.match(text, found.end())
                    or SIZE_BEFORE_RE.search(found["link"])):
                continue
            hits.append(Hit(found.start("number"), found.end(), value, metric, found["link"], found.start(), "before",
                            bool(SPLIT_RE.search(found["link"]))))
            second = SECOND_RE.match(text, found.end())  # "safety checks: N (M in 2026)"
            if second and number_value(second[1]) >= rule["min"]:
                hits.append(Hit(second.start(1), second.end(), number_value(second[1]), metric, "", found.start(),
                                "before", False))
    # { label: "Safety checks", href: ..., value: "N" } and <Stat label= value= />.
    for box in BOX_RE.finditer(raw):
        if not nouns.search(box[0]):
            continue
        strings = list(STRING_FIELD_RE.finditer(box[0]))
        labels = [s for s in strings if LABEL_KEY_RE.fullmatch(s["key"])] or strings
        numbers = [s for s in strings if not SIZE_KEY_RE.fullmatch(s["key"])] + list(NUMBER_FIELD_RE.finditer(box[0]))
        for field in numbers:
            stated = FIGURE_ONLY_RE.fullmatch(field["text"])
            if not stated or YEAR_RE.fullmatch(stated[1]):
                continue
            value = number_value(stated[1])
            start = box.start() + field.start("text") + stated.start(1)
            for metric in metrics:
                noun = re.compile(r"\b(?:" + spaced(metric["match"]["noun"]) + r")\b", re.I)
                label = next((s for s in labels if noun.search(s["text"])), None)
                if label and value >= metric["match"]["min"]:
                    hits.append(Hit(start, start + len(stated[1]), value, metric, box[0],
                                    box.start() + label.start("text"), "box", True))
    return hits


def fault(text: str, hit: Hit) -> str | None:
    """Why this figure may not stand as the hit's metric, or None."""
    public = [e for e in hit.metric["entries"] if e["public"]]
    entry = next((e for e in public if e["value"] == hit.value), None)
    if entry is None:
        return "is not a recorded figure for this metric"
    stated, doubtful = bound_date(text, hit)
    if entry["status"] == "historical":
        return None if stated == entry["as_of"] else f"is a past figure; it needs its own date ({entry['as_of_label']})"
    if entry["as_of"] and stated and not doubtful and stated != entry["as_of"]:
        return f"is stated as of {month_label(stated)}, the source says {entry['as_of_label']}"
    span = text[hit.start:hit.end] + " " + hit.link
    if RATE_WORD_RE.search(span) or RATE_RE.match(text, hit.end):
        return "is a total stated as a rate or a fleet-wide claim"
    if hit.metric["scope"] == "cumulative" and (
            PERIOD_RE.match(text, hit.end) or PERIOD_IN_RE.search(DATE_RE.sub(" ", hit.link))):
        return "is a cumulative total stated for one period"
    return None


def check_text(raw: str, data: dict, name: str = "text") -> tuple[int, list[str]]:
    metrics = [m for m in data["metrics"] if m.get("match")]
    nouns = re.compile("|".join(spaced(m["match"]["noun"]) for m in metrics), re.I)
    if not nouns.search(raw):
        return 0, []
    text = flatten(raw, nouns)
    held = {e["value"] for m in data["metrics"] for e in m["entries"] if not e["public"]}
    judged = [(hit, fault(text, hit)) for hit in find_hits(raw, text, metrics, nouns)]
    # In a flat row of values and labels a number has a label on both sides. It
    # stands if either reading is true, and a label already holding its own
    # figure does not claim a neighbour that has another label.
    settled = {(hit.noun, hit.side) for hit, why in judged if why is None}
    numbers: dict[int, list] = {}
    for hit, why in judged:
        other = "before" if hit.side == "after" else "after"
        if why and hit.split and (hit.noun, other) in settled and has_other_label(text, hit):
            continue
        numbers.setdefault(hit.start, []).append((hit, why))
    errors = []
    for start in sorted(numbers):
        if any(why is None for _, why in numbers[start]):
            continue
        hit, why = numbers[start][0]
        if hit.value in held:
            why = "is recorded but not cleared for public use"
        current = next(e for e in hit.metric["entries"] if e["status"] == "current")
        line = text.count("\n", 0, start) + 1
        lo, hi = (hit.noun, hit.end) if hit.side == "before" else (start, hit.end)
        quote = " ".join(re.sub(r"[<>" + MARK + "]", " ", text[lo:hi]).split())
        errors.append(f"{name}:{line}: \"{quote}\" {why}; {hit.metric['id']} is {current['display'][0]}")
    return len(numbers), errors


def has_other_label(text: str, hit: Hit) -> bool:
    """Does the side of the number away from the noun hold a label of its own?"""
    if hit.side == "after":
        return bool(re.search(r"[A-Za-z)]\s*[" + MARK + r"|'\",][\s|'\",:]*$", text[max(0, hit.start - 200):hit.start]))
    found = re.compile(r"[\s|'\",]*").match(text, hit.end)
    return bool(COUNTS_OTHER_RE.match(text, found.end()))


def files_under(paths: list[str]) -> list[Path]:
    out: list[Path] = []
    for raw in paths:
        path = Path(raw)
        if path.is_file():
            out.append(path)
        elif path.is_dir():
            out += sorted(p for p in path.rglob("*") if p.suffix.lower() in TEXT_SUFFIXES and p.is_file()
                          and not SKIP_DIRS & set(p.relative_to(path).parts))
        else:
            raise SourceError(f"{raw}: no such file or directory")
    if not out:
        raise SourceError("no text files to check")
    return out


def cmd_verify(_args) -> int:
    data = load(SOURCE)
    if split_table(TABLE_DOC.read_text(encoding="utf-8"))[1] != render_table(data):
        print(f"{TABLE_DOC.name}: the table differs from {SOURCE.name}; run `public_figures.py table --write`")
        return 1
    print(f"public figures source is valid; {TABLE_DOC.name} matches it")
    return 0


def cmd_table(args) -> int:
    table = render_table(load(SOURCE))
    if args.write:
        head, _, tail = split_table(TABLE_DOC.read_text(encoding="utf-8"))
        TABLE_DOC.write_text(head + table + tail, encoding="utf-8", newline="\n")
    else:
        print(table)
    return 0


def cmd_check(args) -> int:
    if bool(args.paths) == (args.text is not None):
        raise SourceError("give paths or --text, not both")
    data = load(args.source)
    if args.source != SOURCE and "content_sha256" not in data:
        raise SourceError(f"{args.source}: no content_sha256; --source takes a file written by export")
    if args.text is not None:
        count, (matched, errors) = 1, check_text(args.text, data)
    else:
        matched, errors, files = 0, [], files_under(args.paths)
        count = len(files)
        for path in files:
            found, bad = check_text(path.read_text(encoding="utf-8", errors="replace"), data, path.as_posix())
            matched += found
            errors += bad
    print("\n".join([*errors, f"{count} input(s), {matched} figure(s) matched, {len(errors)} mismatch(es)"]))
    return 1 if errors else 0


def cmd_export(args) -> int:
    text = dump(public_export(load(SOURCE)))
    if args.check:
        script = args.check.with_name(Path(__file__).name)
        same = {
            args.check: args.check.read_text(encoding="utf-8") == text,
            script: script.is_file() and script_digest(script) == script_digest(),
        }
        for path, ok in same.items():
            print(f"{path}: {'matches' if ok else 'is missing or differs from'} the source")
        return 0 if all(same.values()) else 1
    if args.out:
        args.out.write_text(text, encoding="utf-8", newline="\n")
        args.out.with_name(Path(__file__).name).write_text(script_text(), encoding="utf-8", newline="\n")
    else:
        print(text, end="")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("verify").set_defaults(fn=cmd_verify)
    table = sub.add_parser("table")
    table.add_argument("--write", action="store_true")
    table.set_defaults(fn=cmd_table)
    check = sub.add_parser("check")
    check.add_argument("paths", nargs="*")
    check.add_argument("--text")
    check.add_argument("--source", type=Path, default=SOURCE, help="the source or an export of it")
    check.set_defaults(fn=cmd_check)
    export = sub.add_parser("export")
    where = export.add_mutually_exclusive_group()
    where.add_argument("--out", type=Path, help="write the export here and this script beside it")
    where.add_argument("--check", type=Path, help="compare an export and the script beside it")
    export.set_defaults(fn=cmd_export)
    args = parser.parse_args(argv)
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    try:
        return args.fn(args)
    except (SourceError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
