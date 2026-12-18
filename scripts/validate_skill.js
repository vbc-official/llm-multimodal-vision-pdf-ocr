#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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
};

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
