"""
preprocess_knowledge.py
=======================
Milestone 1 -- V2V Collaborative Engineering Blueprint
-------------------------------------------------------
Reads the three raw clinical data files from  backend/data/raw/,
parses each with a dedicated function, normalises every record into a
unified schema, generates 384-dimensional dense embeddings via
sentence-transformers/all-MiniLM-L6-v2, and persists the vectors into a
local ChromaDB collection ('maternal_knowledge_store').

Dual compilation targets (JSON contracts)
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
1. backend/data/processed/processed_knowledge.json
2. frontend/public/data/processed_knowledge.json

All filesystem paths are resolved dynamically relative to this script's
own location so the pipeline works regardless of the execution directory.

Unified record schema
---------------------
{
    "scope":        str   -- domain tag   ("lactation_safety" | "maternal_vitals" | "endometriosis_guidelines"),
    "identifier":   str   -- machine-friendly slug derived from the heading,
    "display_name": str   -- human-readable heading text,
    "metadata":     dict  -- all key/value pairs extracted from the section body
}
"""

from __future__ import annotations

import json
import os
import re
import sys
from typing import Any


# =============================================================================
# 1. DYNAMIC PATH RESOLUTION & INSULATION
# =============================================================================

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
_PROJECT_DIR = os.path.abspath(os.path.join(_BACKEND_DIR, os.pardir))

RAW_DATA_DIR = os.path.join(_BACKEND_DIR, "data", "raw")
PROCESSED_DATA_DIR = os.path.join(_BACKEND_DIR, "data", "processed")
VECTOR_DB_DIR = os.path.join(_BACKEND_DIR, "data", "vector_db")

BACKEND_TARGET = os.path.join(PROCESSED_DATA_DIR, "processed_knowledge.json")
FRONTEND_PUBLIC_DIR = os.path.join(_PROJECT_DIR, "frontend", "public", "data")
FRONTEND_PUBLIC_TARGET = os.path.join(FRONTEND_PUBLIC_DIR, "processed_knowledge.json")

# Enforce dynamic directory generation for all targets.
os.makedirs(PROCESSED_DATA_DIR, exist_ok=True)
os.makedirs(VECTOR_DB_DIR, exist_ok=True)
os.makedirs(FRONTEND_PUBLIC_DIR, exist_ok=True)


# =============================================================================
# 2. SHARED HELPERS
# =============================================================================

def _clean_whitespace(text: str) -> str:
    """Normalize whitespace by converting multiple spaces/newlines to a single space."""
    if not text:
        return ""
    return re.sub(r"\s+", " ", text).strip()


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
    """Extract a list of '- ...' items from a text block."""
    return [m.group(1).strip() for m in re.finditer(r"^-\s+(.+)$", block, re.MULTILINE)]


def _parse_numbered_list(block: str) -> list[str]:
    """Extract a list of '1. ...' items from a text block."""
    return [m.group(1).strip() for m in re.finditer(r"^\d+\.\s+(.+)$", block, re.MULTILINE)]


def _read_raw_file(filename: str) -> str:
    """Read a UTF-8 text file from the raw data directory."""
    filepath = os.path.join(RAW_DATA_DIR, filename)
    with open(filepath, "r", encoding="utf-8") as fh:
        return fh.read()


# =============================================================================
# 3. PARSER  --  LACTATION SAFETY DATA
# =============================================================================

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
    raw = _read_raw_file(filename)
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
            meta[_slugify(m.group(1))] = _clean_whitespace(m.group(2))

        # Bullet-list fields.
        for m in list_field_re.finditer(section):
            items = _parse_bullet_list(m.group(2))
            meta[_slugify(m.group(1))] = [
                _clean_whitespace(i) for i in items
            ] if len(items) > 1 else _clean_whitespace(items[0])

        # Prose / consensus fields.
        for m in prose_re.finditer(section):
            key = _slugify(m.group(1))
            meta[key] = _clean_whitespace(m.group(2))

        records.append(
            {
                "scope": "lactation_safety",
                "identifier": identifier,
                "display_name": display_name,
                "metadata": meta,
            }
        )

    return records


# =============================================================================
# 4. PARSER  --  MATERNAL VITALS REFERENCE
# =============================================================================

def parse_vitals_file(filename: str = "maternal_vitals_reference.txt") -> list[dict[str, Any]]:
    """
    Parse ``### <Metric> Thresholds / Baselines / ...`` sections.

    Each section is mined for:
      - Metric Code, Unit
      - Clinical Classifications  -->  list[{"label": ..., "description": ...}]
      - Emergency Protocols (free-text)

    The granular structural tokenization of each classification bullet into
    a child dictionary enables downstream conditional triage evaluations.
    """
    raw = _read_raw_file(filename)
    sections = _split_sections(raw)
    records: list[dict[str, Any]] = []

    code_re = re.compile(r"^Metric Code:\s*(\S+)", re.MULTILINE)
    unit_re = re.compile(r"^Unit:\s*(.+)$", re.MULTILINE)
    emergency_re = re.compile(
        r"^Emergency Protocols:\s*(.+?)(?=\n###|\Z)", re.MULTILINE | re.DOTALL
    )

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
            meta["metric_code"] = _clean_whitespace(code_m.group(1))

        unit_m = unit_re.search(section)
        if unit_m:
            meta["unit"] = _clean_whitespace(unit_m.group(1))

        # ------------------------------------------------------------------
        # Granular structural tokenization: each bullet under
        # 'Clinical Classifications' becomes {"label": ..., "description": ...}
        # ------------------------------------------------------------------
        classifications_block = re.search(
            r"^Clinical Classifications:\s*\n((?:\s*-\s+.+\n?)+)",
            section,
            re.MULTILINE,
        )
        if classifications_block:
            raw_items = _parse_bullet_list(classifications_block.group(1))
            parsed_classes: list[dict[str, str]] = []
            for item in raw_items:
                # Pattern: "Label: value (optional parenthetical note)"
                cm = re.match(r"^(.+?):\s+(.+)$", item)
                if cm:
                    parsed_classes.append(
                        {
                            "label": _clean_whitespace(cm.group(1)),
                            "description": _clean_whitespace(cm.group(2))
                        }
                    )
                else:
                    parsed_classes.append({"label": _clean_whitespace(item), "description": ""})
            meta["clinical_classifications"] = parsed_classes

        emergency_m = emergency_re.search(section)
        if emergency_m:
            meta["emergency_protocols"] = _clean_whitespace(emergency_m.group(1))

        records.append(
            {
                "scope": "maternal_vitals",
                "identifier": identifier,
                "display_name": heading,
                "metadata": meta,
            }
        )

    return records


# =============================================================================
# 5. PARSER  --  ENDOMETRIOSIS CLINICAL GUIDELINES
# =============================================================================

def parse_endometriosis_file(
    filename: str = "endometriosis_clinical_guidelines.txt",
) -> list[dict[str, Any]]:
    """
    Parse ``### <Topic> Overview / Profiles / ...`` sections.

    Each section is mined for:
      - Any inline ``Key: Value`` pairs on their own lines
      - Bullet lists  (``- item``)
      - Numbered lists (``1. item``)
    """
    raw = _read_raw_file(filename)
    sections = _split_sections(raw)
    records: list[dict[str, Any]] = []

    # Generic "Key: long value..." at the start of a line.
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
            value = _clean_whitespace(m.group(2))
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
            meta["key_points"] = [_clean_whitespace(item) for item in bullet_items]

        # Capture standalone numbered lists.
        numbered_items = _parse_numbered_list(body)
        if numbered_items:
            meta["enumerated_items"] = [_clean_whitespace(item) for item in numbered_items]

        records.append(
            {
                "scope": "endometriosis_guidelines",
                "identifier": identifier,
                "display_name": heading,
                "metadata": meta,
            }
        )

    return records


# =============================================================================
# 6. EMBEDDING GENERATION  (sentence-transformers / all-MiniLM-L6-v2)
# =============================================================================

def _build_document_payload(record: dict[str, Any]) -> str:
    """
    Construct a descriptive natural-language document string from a parsed
    knowledge record.  Combines scope, display name, and all metadata
    values into a single passage that is optimised for semantic embedding.
    """
    parts: list[str] = [
        f"Scope: {record['scope']}",
        f"Title: {record['display_name']}",
    ]

    meta = record.get("metadata", {})
    for key, value in meta.items():
        if isinstance(value, list):
            # For lists of dicts (e.g. clinical_classifications), flatten.
            stringified_items: list[str] = []
            for item in value:
                if isinstance(item, dict):
                    stringified_items.append(
                        " -- ".join(f"{k}: {v}" for k, v in item.items() if v)
                    )
                else:
                    stringified_items.append(str(item))
            parts.append(f"{key}: {'; '.join(stringified_items)}")
        elif isinstance(value, dict):
            flat = ", ".join(f"{k}: {v}" for k, v in value.items() if v)
            parts.append(f"{key}: {flat}")
        else:
            parts.append(f"{key}: {value}")

    return "\n".join(parts)


def generate_embeddings(
    records: list[dict[str, Any]],
) -> list[list[float]]:
    """
    Generate 384-dimensional dense float vectors for every record using
    the 'sentence-transformers/all-MiniLM-L6-v2' model.

    Returns a list of embedding vectors aligned 1:1 with *records*.

    Raises ImportError with a user-friendly message if the
    sentence-transformers package is not installed.
    """
    try:
        from sentence_transformers import SentenceTransformer
    except ImportError:
        print(
            "\n[ERROR] The 'sentence-transformers' package is required for "
            "embedding generation but was not found in the current environment.\n"
            "Install it with:\n"
            "    pip install sentence-transformers\n"
        )
        raise

    model_name = "sentence-transformers/all-MiniLM-L6-v2"
    print(f"  [..] Loading embedding model: {model_name}")
    model = SentenceTransformer(model_name)

    documents: list[str] = [_build_document_payload(r) for r in records]

    print(f"  [..] Encoding {len(documents)} documents into 384-d vectors ...")
    embeddings = model.encode(documents, show_progress_bar=True, convert_to_numpy=True)

    # Ensure we return plain Python lists of floats (JSON-safe / Chroma-safe).
    embedding_lists: list[list[float]] = [vec.tolist() for vec in embeddings]
    print(f"  [OK] Generated {len(embedding_lists)} embedding vectors")
    return embedding_lists


# =============================================================================
# 7. CHROMADB PERSISTENT VECTOR STORE
# =============================================================================

def _stringify_metadata(meta: dict[str, Any]) -> dict[str, str]:
    """
    ChromaDB metadata values must be scalar (str | int | float | bool).
    Serialise any complex (list / dict) values to JSON strings so the
    entire metadata dict satisfies the database constraint.
    """
    flat: dict[str, str] = {}
    for key, value in meta.items():
        if isinstance(value, (str, int, float, bool)):
            flat[key] = str(value) if not isinstance(value, str) else value
        else:
            flat[key] = json.dumps(value, ensure_ascii=False)
    return flat


def upsert_to_chromadb(
    records: list[dict[str, Any]],
    embeddings: list[list[float]],
) -> None:
    """
    Persist every record + embedding into a local ChromaDB collection.

    - Client:      ``chromadb.PersistentClient(path=VECTOR_DB_DIR)``
    - Collection:  ``maternal_knowledge_store``
    - Operation:   ``upsert()`` (idempotent create-or-update)

    Raises ImportError with a user-friendly message if chromadb is missing.
    """
    try:
        import chromadb
    except ImportError:
        print(
            "\n[ERROR] The 'chromadb' package is required for vector storage "
            "but was not found in the current environment.\n"
            "Install it with:\n"
            "    pip install chromadb\n"
        )
        raise

    print(f"  [..] Initialising ChromaDB PersistentClient -> {VECTOR_DB_DIR}")
    client = chromadb.PersistentClient(path=VECTOR_DB_DIR)

    collection = client.get_or_create_collection(
        name="maternal_knowledge_store",
        metadata={"hnsw:space": "cosine"},
    )

    # Prepare batch arrays aligned by index.
    ids: list[str] = []
    docs: list[str] = []
    metas: list[dict[str, str]] = []
    embeds: list[list[float]] = []

    for idx, record in enumerate(records):
        # Scalar index identifiers (doc_chunk_0, doc_chunk_1)
        doc_id = f"doc_chunk_{idx}"
        ids.append(doc_id)
        docs.append(_build_document_payload(record))

        # Build Chroma-safe metadata (scalars only).
        chroma_meta = _stringify_metadata(record.get("metadata", {}))
        chroma_meta["scope"] = record["scope"]
        chroma_meta["identifier"] = record["identifier"]
        chroma_meta["display_name"] = record["display_name"]
        metas.append(chroma_meta)

        embeds.append(embeddings[idx])

    print(f"  [..] Upserting {len(ids)} vectors into 'maternal_knowledge_store' ...")
    collection.upsert(
        ids=ids,
        documents=docs,
        metadatas=metas,
        embeddings=embeds,
    )
    print(f"  [OK] ChromaDB collection now holds {collection.count()} documents")


# =============================================================================
# 8. MAIN PIPELINE  --  DUAL COMPILATION & EXPORT
# =============================================================================

def main() -> None:
    """
    Run the full preprocessing pipeline:

    Phase A  -- Parse raw text into structured records with customized regex patterns.
    Phase B  -- Write identical JSON contracts to backend and frontend public targets.
    Phase C  -- Generate dense embeddings (all-MiniLM-L6-v2).
    Phase D  -- Upsert vectors into persistent ChromaDB store.
    """
    print("=" * 68)
    print("  V2V Preprocess Knowledge Pipeline  --  Milestone 1 (Dual-Export)")
    print("=" * 68)
    print(f"  RAW_DATA_DIR           : {RAW_DATA_DIR}")
    print(f"  PROCESSED_DATA_DIR     : {PROCESSED_DATA_DIR}")
    print(f"  VECTOR_DB_DIR          : {VECTOR_DB_DIR}")
    print(f"  BACKEND_TARGET         : {BACKEND_TARGET}")
    print(f"  FRONTEND_PUBLIC_TARGET : {FRONTEND_PUBLIC_TARGET}")
    print()

    # ------------------------------------------------------------------
    # PHASE A : Parse all three raw clinical data files
    # ------------------------------------------------------------------
    print("[Phase A] Parsing raw clinical data files ...")

    all_records: list[dict[str, Any]] = []

    lactation_records = parse_lactation_file()
    print(f"  [OK] Parsed {len(lactation_records)} lactation safety records")
    all_records.extend(lactation_records)

    vitals_records = parse_vitals_file()
    print(f"  [OK] Parsed {len(vitals_records)} maternal vitals records")
    all_records.extend(vitals_records)

    endo_records = parse_endometriosis_file()
    print(f"  [OK] Parsed {len(endo_records)} endometriosis guideline records")
    all_records.extend(endo_records)

    print(f"  [OK] Total compiled records: {len(all_records)}")
    print()

    # ------------------------------------------------------------------
    # PHASE B : Write JSON contracts to backend and frontend public targets
    # ------------------------------------------------------------------
    print("[Phase B] Writing processed_knowledge.json targets ...")

    # Formatting identical JSON output
    json_string = json.dumps(all_records, indent=2, ensure_ascii=False)

    # Backend target
    with open(BACKEND_TARGET, "w", encoding="utf-8") as fh:
        fh.write(json_string)
    print(f"  [OK] Saved backend target -> {BACKEND_TARGET}")

    # Frontend public target
    with open(FRONTEND_PUBLIC_TARGET, "w", encoding="utf-8") as fh:
        fh.write(json_string)
    print(f"  [OK] Saved frontend public target -> {FRONTEND_PUBLIC_TARGET}")
    print()

    # ------------------------------------------------------------------
    # PHASE C : Generate dense embeddings
    # ------------------------------------------------------------------
    print("[Phase C] Generating semantic embeddings ...")

    try:
        embeddings = generate_embeddings(all_records)
    except ImportError:
        print("  [WARN] Skipping embedding generation (missing dependency).")
        print("  [WARN] Skipping vector DB upsert.")
        print()
        print("=" * 68)
        print("  Pipeline completed with PARTIAL output (JSON only).")
        print("=" * 68)
        return

    print()

    # ------------------------------------------------------------------
    # PHASE D : Upsert into persistent ChromaDB
    # ------------------------------------------------------------------
    print("[Phase D] Upserting vectors into ChromaDB ...")

    try:
        upsert_to_chromadb(all_records, embeddings)
    except ImportError:
        print("  [WARN] Skipping vector DB upsert (missing dependency).")
        print()
        print("=" * 68)
        print("  Pipeline completed with PARTIAL output (JSON + embeddings,")
        print("  but no persistent vector store).")
        print("=" * 68)
        return

    print()
    print("=" * 68)
    print("  Pipeline completed SUCCESSFULLY -- all targets written.")
    print(f"    -> JSON Backend  : {BACKEND_TARGET}")
    print(f"    -> JSON Frontend : {FRONTEND_PUBLIC_TARGET}")
    print(f"    -> Vector store  : {VECTOR_DB_DIR}")
    print("=" * 68)


if __name__ == "__main__":
    main()
