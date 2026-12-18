#!/usr/bin/env python3
"""Python runner and input validator for llm-multimodal-vision-pdf-ocr."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "187",
  "slug": "llm-multimodal-vision-pdf-ocr",
  "title": "Multimodal Document, Chart, and PDF Extraction Pipelines",
  "description": "Extracts structured data from complex PDFs, scanned forms, tables, and charts by combining layout-aware parsing, targeted vision-LLM page rendering, and cross-check validation.",
  "category": "AI, LLM & Agent Engineering",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Document Mix",
      "detail": "Ratio of digital-native PDFs vs. scans, multi-column layouts, handwritten notes, and charts."
    },
    {
      "field": "Target Extraction Schema",
      "detail": "Exact fields, table row structures, and units/currencies required."
    },
    {
      "field": "Accuracy & Cost Targets",
      "detail": "Error tolerance on numbers/tables and per-page processing budget."
    },
    {
      "field": "Page Volume",
      "detail": "Average and maximum page counts per document."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Triage Pages by Complexity",
      "actions": [
        "Inspect each PDF page: check extractable character count, image coverage, and table/vector density.",
        "Route clean single-column text pages to fast layout-aware text extraction and route scanned/table/chart pages to VLM rendering."
      ]
    },
    {
      "stepTitle": "Render Pages with Controlled Resolution",
      "actions": [
        "Convert visual pages to PNG/WebP at 150 to 200 DPI (or higher only for dense tiny-print financial tables).",
        "Process multi-page documents in overlapping or logically grouped page batches (for example, 1 to 5 pages per call) to stay within visual attention limits."
      ]
    },
    {
      "stepTitle": "Extract Structured Markdown or JSON with Provenance",
      "actions": [
        "Prompt the VLM with a strict JSON schema including `page_number`, `table_headers`, `rows`, and `confidence_flags` for illegible cells.",
        "Instruct the model to transcribe numbers verbatim and mark blurred or occluded values as `null` rather than guessing."
      ]
    },
    {
      "stepTitle": "Run Arithmetic and Completeness Checks",
      "actions": [
        "Verify column sums, `quantity * unit_price == line_total`, and currency/unit consistency across rows.",
        "Check that page numbers are contiguous and no multi-page table was truncated mid-stream."
      ]
    },
    {
      "stepTitle": "Escalate Low-Confidence Pages",
      "actions": [
        "Re-run failed or low-confidence pages at higher DPI or with a stronger VLM tier.",
        "Flag unresolved arithmetic mismatches for human review alongside cropped page images."
      ]
    }
  ],
  "rules": [
    "DPI Sizing Rule: Start at 150 DPI (~1,200-1,600 px on the long edge) for standard A4/Letter pages; escalate to 250-300 DPI only if small subscripts or dense tables fail validation.",
    "Zero-Guessing Rule: Never allow a VLM to interpolate missing or smudged digits; require explicit `null` + `illegible: true`.",
    "Table Reconciliation: Require programmatic `sum(line_items) == reported_total` checks (within rounding tolerance) on all financial documents."
  ],
  "pitfalls": [
    "Passing 40 high-resolution page images in a single prompt, causing severe visual attention loss and missed rows.",
    "Running `pdftotext` blindly on two-column layouts or scanned PDFs, producing garbled text or empty strings.",
    "Skipping numeric reconciliation and trusting VLM-transcribed financial tables without math checks."
  ],
  "checklist": [
    "Page-level triage router (native text vs. VLM image path).",
    "Controlled-DPI PDF-to-image renderer and batching worker.",
    "Strict extraction schema with page provenance and illegibility flags.",
    "Arithmetic and completeness validator with human-review crop export."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
