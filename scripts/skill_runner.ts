import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

export function buildDetailedAuditReport(payload: Record<string, unknown>): string {
  const summary = validateSkillInput(payload);
  const lines: string[] = [
    `# Audit Report: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `- Ready: ${summary.ready}`,
    `- Readiness: ${summary.readinessPercent}%`,
    `- Missing: ${summary.missingFields.join(", ") || "None"}`,
    "",
    "## Workflow Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. **${step.stepTitle}**`);
    step.actions.forEach((a) => lines.push(`   - ${a}`));
  });
  lines.push("", "## Guardrails");
  SKILL_SPEC.rules.forEach((r) => lines.push(`- ${r}`));
  return lines.join("\n");
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
