"""
preprocess_knowledge.py
=======================
Reads the three raw clinical data files from  backend/data/raw/,
parses each with a dedicated function, normalises every record into a
unified schema, and writes the combined array to
backend/data/processed/processed_knowledge.json.

All filesystem paths are resolved dynamically relative to this script's
own location so the pipeline works regardless of the working directory.

Unified record schema
---------------------   
{
    "scope":        str   – domain tag   ("lactation_safety" | "maternal_vitals" | "endometriosis"),
    "identifier":   str   – machine-friendly slug derived from the heading,
    "display_name": str   – human-readable heading text,
    "metadata":     dict  – all key/value pairs extracted from the section body
}
"""

from __future__ import annotations

import json
import os
import re
import sys
from typing import Any


# -- Path resolution -----------------------------------------------------------

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
RAW_DIR = os.path.join(_BACKEND_DIR, "data", "raw")
PROCESSED_DIR = os.path.join(_BACKEND_DIR, "data", "processed")
OUTPUT_FILE = os.path.join(PROCESSED_DIR, "processed_knowledge.json")


# -- Helpers -------------------------------------------------------------------

def _slugify(text: str) -> str:
    """Convert a display name into a lowercase, underscore-separated slug."""
    slug = re.sub(r"[^a-z0-9]+", "_", text.strip().lower())
    return slug.strip("_")


def _split_sections(raw_text: str) -> list[str]:
    """Split file content on '###' headings, discarding any preamble."""
    parts = re.split(r"^###\s+", raw_text, flags=re.MULTILINE)
    # The first element is whatever precedes the first '###' (usually empty).
    return [p.strip() for p in parts[1:] if p.strip()]


def _parse_bullet_list(block: str) -> list[str]:
    """Extract a list of '- …' items from a text block."""
    return [m.group(1).strip() for m in re.finditer(r"^-\s+(.+)$", block, re.MULTILINE)]


def _parse_numbered_list(block: str) -> list[str]:
    """Extract a list of '1. …' items from a text block."""
    return [m.group(1).strip() for m in re.finditer(r"^\d+\.\s+(.+)$", block, re.MULTILINE)]


def _read_file(filename: str) -> str:
    """Read a UTF-8 text file from the raw data directory."""
    filepath = os.path.join(RAW_DIR, filename)
    with open(filepath, "r", encoding="utf-8") as fh:
        return fh.read()


# -- Lactation safety parser ---------------------------------------------------

def parse_lactation_file(filename: str = "lactation_safety_data.txt") -> list[dict[str, Any]]:
    """
    Parse ``### <Drug Name> Safety Profile`` sections.

    Each section is mined for:
      - Category, Lactation Rating
      - Primary Indications, Mechanism, Dosage Forms, Administration
      - Precautions, Serious Adverse Effects, Overdose Symptoms
      - Lactation & Breastfeeding Data, Alternative Recommendations
      - Storage Guidelines
    """
    raw = _read_file(filename)
    sections = _split_sections(raw)
    records: list[dict[str, Any]] = []

    # Regex for a colon-delimited key on its own line (single-value fields).
    kv_re = re.compile(
        r"^(Category|Lactation Rating|Mechanism of Action|Administration Guidelines"
        r"|Important Precautions|Serious Adverse Effects|Overdose Symptoms"
        r"|Storage Guidelines):\s*(.+)$",
        re.MULTILINE,
    )
    # Multi-line block fields that are followed by a bullet list.
    list_field_re = re.compile(
        r"^(Primary Indications|Dosage Forms):\s*\n((?:\s*-\s+.+\n?)+)",
        re.MULTILINE,
    )
    # Long-form prose fields (may span one or more lines).
    prose_re = re.compile(
        r"^(Lactation & Breastfeeding Data|Alternative Recommendations):\s*\n"
        r"-\s+(?:Clinical Consensus(?: Data)?:\s*)?(.+?)(?=\n\n|\n[A-Z]|\Z)",
        re.MULTILINE | re.DOTALL,
    )

    for section in sections:
        # Heading line: "Abrocitinib Safety Profile"
        heading_match = re.match(r"^(.+?)\s*$", section.split("\n", 1)[0])
        if not heading_match:
            continue
        display_name = heading_match.group(1).strip()
        # Strip the trailing " Safety Profile" for a cleaner drug-name slug.
        drug_label = re.sub(r"\s+Safety\s+Profile$", "", display_name, flags=re.IGNORECASE)
        identifier = _slugify(drug_label)

        meta: dict[str, Any] = {}

        # Single-value key: value pairs.
        for m in kv_re.finditer(section):
            meta[_slugify(m.group(1))] = m.group(2).strip()

        # Bullet-list fields.
        for m in list_field_re.finditer(section):
            items = _parse_bullet_list(m.group(2))
            meta[_slugify(m.group(1))] = items if len(items) > 1 else items[0]

        # Prose / consensus fields.
        for m in prose_re.finditer(section):
            key = _slugify(m.group(1))
            meta[key] = " ".join(m.group(2).split())

        records.append(
            {
                "scope": "lactation_safety",
                "identifier": identifier,
                "display_name": display_name,
                "metadata": meta,
            }
        )

    return records


# -- Maternal vitals parser ----------------------------------------------------

def parse_vitals_file(filename: str = "maternal_vitals_reference.txt") -> list[dict[str, Any]]:
    """
    Parse ``### <Metric> Thresholds / Baselines / …`` sections.

    Each section is mined for:
      - Metric Code, Unit
      - Clinical Classifications (bullet list)
      - Emergency Protocols (free-text)
    """
    raw = _read_file(filename)
    sections = _split_sections(raw)
    records: list[dict[str, Any]] = []

    code_re = re.compile(r"^Metric Code:\s*(\S+)", re.MULTILINE)
    unit_re = re.compile(r"^Unit:\s*(.+)$", re.MULTILINE)
    emergency_re = re.compile(r"^Emergency Protocols:\s*(.+?)(?=\n###|\Z)", re.MULTILINE | re.DOTALL)

    for section in sections:
        heading = section.split("\n", 1)[0].strip()
        identifier_base = re.sub(
            r"\s+(Thresholds|Baselines|Parameters|Limits|Target Windows)$",
            "",
            heading,
            flags=re.IGNORECASE,
        )
        identifier = _slugify(identifier_base)

        meta: dict[str, Any] = {}

        code_m = code_re.search(section)
        if code_m:
            meta["metric_code"] = code_m.group(1).strip()

        unit_m = unit_re.search(section)
        if unit_m:
            meta["unit"] = unit_m.group(1).strip()

        # Extract clinical classifications as a list of dicts.
        classifications_block = re.search(
            r"^Clinical Classifications:\s*\n((?:\s*-\s+.+\n?)+)",
            section,
            re.MULTILINE,
        )
        if classifications_block:
            raw_items = _parse_bullet_list(classifications_block.group(1))
            parsed_classes: list[dict[str, str]] = []
            for item in raw_items:
                # Pattern: "Label: value (optional note)"
                cm = re.match(r"^(.+?):\s+(.+)$", item)
                if cm:
                    parsed_classes.append(
                        {"label": cm.group(1).strip(), "description": cm.group(2).strip()}
                    )
                else:
                    parsed_classes.append({"label": item, "description": ""})
            meta["clinical_classifications"] = parsed_classes

        emergency_m = emergency_re.search(section)
        if emergency_m:
            meta["emergency_protocols"] = " ".join(emergency_m.group(1).split())

        records.append(
            {
                "scope": "maternal_vitals",
                "identifier": identifier,
                "display_name": heading,
                "metadata": meta,
            }
        )

    return records


# -- Endometriosis clinical guidelines parser ----------------------------------

def parse_endometriosis_file(
    filename: str = "endometriosis_clinical_guidelines.txt",
) -> list[dict[str, Any]]:
    """
    Parse ``### <Topic> Overview / Profiles / …`` sections.

    Each section is mined for:
      - Any inline ``Key: Value`` pairs on their own lines
      - Bullet lists (``- item``)
      - Numbered lists (``1. item``)
    """
    raw = _read_file(filename)
    sections = _split_sections(raw)
    records: list[dict[str, Any]] = []

    # Generic "Key: long value…" at the start of a line.
    inline_kv_re = re.compile(r"^([A-Z][A-Za-z &/\-]+?):\s+(.+?)$", re.MULTILINE)

    for section in sections:
        heading = section.split("\n", 1)[0].strip()
        identifier_base = re.sub(
            r"\s+(Overview|Profiles|Diagnostics|Baseline|Framework)$",
            "",
            heading,
            flags=re.IGNORECASE,
        )
        identifier = _slugify(identifier_base)
        body = section.split("\n", 1)[1] if "\n" in section else ""

        meta: dict[str, Any] = {}

        # Collect every Key: Value pair.
        for m in inline_kv_re.finditer(body):
            key = _slugify(m.group(1))
            value = m.group(2).strip()
            # If the key already exists, coerce to a list.
            if key in meta:
                existing = meta[key]
                if isinstance(existing, list):
                    existing.append(value)
                else:
                    meta[key] = [existing, value]
            else:
                meta[key] = value

        # Capture standalone bullet lists not already absorbed by a KV line.
        bullet_items = _parse_bullet_list(body)
        if bullet_items:
            meta["key_points"] = bullet_items

        # Capture standalone numbered lists.
        numbered_items = _parse_numbered_list(body)
        if numbered_items:
            meta["enumerated_items"] = numbered_items

        records.append(
            {
                "scope": "endometriosis",
                "identifier": identifier,
                "display_name": heading,
                "metadata": meta,
            }
        )

    return records


# -- Main pipeline -------------------------------------------------------------

def main() -> None:
    """Run the full preprocessing pipeline and emit processed_knowledge.json."""
    print("[preprocess] Starting knowledge preprocessing pipeline ...")

    all_records: list[dict[str, Any]] = []

    # 1 ── Lactation safety data
    lactation_records = parse_lactation_file()
    print(f"  [OK] Parsed {len(lactation_records)} lactation safety records")
    all_records.extend(lactation_records)

    # 2 ── Maternal vitals reference
    vitals_records = parse_vitals_file()
    print(f"  [OK] Parsed {len(vitals_records)} maternal vitals records")
    all_records.extend(vitals_records)

    # 3 ── Endometriosis clinical guidelines
    endo_records = parse_endometriosis_file()
    print(f"  [OK] Parsed {len(endo_records)} endometriosis guideline records")
    all_records.extend(endo_records)

    # 4 ── Write combined output
    os.makedirs(PROCESSED_DIR, exist_ok=True)
    with open(OUTPUT_FILE, "w", encoding="utf-8") as fh:
        json.dump(all_records, fh, indent=2, ensure_ascii=False)

    print(f"  [OK] Wrote {len(all_records)} total records -> {OUTPUT_FILE}")
    print("[preprocess] Done.")


if __name__ == "__main__":
    main()
