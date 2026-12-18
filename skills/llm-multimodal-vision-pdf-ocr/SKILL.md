---
name: llm-multimodal-vision-pdf-ocr
description: >-
  Use when: Processing invoices, financial statements, engineering drawings, or slide decks where naive `pdftotext` scrambles multi-column tables and loses charts. Extracts structured data from complex PDFs, scanned forms, tables, and charts by combining layout-aware parsing, targeted vision-LLM page rendering, and cross-check validation. Produces: Page-level triage router (native text vs. VLM image path). | Kích hoạt khi cần: Pipeline trích xuất tài liệu đa phương thức, biểu đồ và PDF - Trích xuất dữ liệu có cấu trúc từ PDF phức tạp, biểu mẫu scan, bảng biểu và đồ thị bằng cách kết hợp phân tích bố cục, render trang cho vision-LLM và kiểm tra chéo..
---

# Multimodal Document, Chart, and PDF Extraction Pipelines (Pipeline trích xuất tài liệu đa phương thức, biểu đồ và PDF)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** AI, LLM & Agent Engineering | **Repository:** `vbc-official/llm-multimodal-vision-pdf-ocr`
> **VI Summary:** Trích xuất dữ liệu có cấu trúc từ PDF phức tạp, biểu mẫu scan, bảng biểu và đồ thị bằng cách kết hợp phân tích bố cục, render trang cho vision-LLM và kiểm tra chéo.

## 1. When to Use / Khi nào kích hoạt
- Processing invoices, financial statements, engineering drawings, or slide decks where naive `pdftotext` scrambles multi-column tables and loses charts.
- Deciding when to use fast native text extraction vs. Vision-Language Model (VLM) page rendering.
- Validating extracted numeric tables and scanned fields for downstream accounting or analytics.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Route pages intelligently: use native text/layout extraction for clean digital text and reserve VLM image passes for scanned pages, dense tables, and charts.
- Render PDF pages at an appropriate DPI (typically 150 to 200 DPI) so small table digits remain legible without blowing up vision token costs.
- Preserve page numbers, bounding-box or section provenance, and table cell alignment in the output schema.
- Cross-check extracted totals, subtotals, and row counts programmatically.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Document Mix** | Ratio of digital-native PDFs vs. scans, multi-column layouts, handwritten notes, and charts. |
| **Target Extraction Schema** | Exact fields, table row structures, and units/currencies required. |
| **Accuracy & Cost Targets** | Error tolerance on numbers/tables and per-page processing budget. |
| **Page Volume** | Average and maximum page counts per document. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Triage Pages by Complexity
  - Inspect each PDF page: check extractable character count, image coverage, and table/vector density.
  - Route clean single-column text pages to fast layout-aware text extraction and route scanned/table/chart pages to VLM rendering.

### Step 2: Render Pages with Controlled Resolution
  - Convert visual pages to PNG/WebP at 150 to 200 DPI (or higher only for dense tiny-print financial tables).
  - Process multi-page documents in overlapping or logically grouped page batches (for example, 1 to 5 pages per call) to stay within visual attention limits.

### Step 3: Extract Structured Markdown or JSON with Provenance
  - Prompt the VLM with a strict JSON schema including `page_number`, `table_headers`, `rows`, and `confidence_flags` for illegible cells.
  - Instruct the model to transcribe numbers verbatim and mark blurred or occluded values as `null` rather than guessing.

### Step 4: Run Arithmetic and Completeness Checks
  - Verify column sums, `quantity * unit_price == line_total`, and currency/unit consistency across rows.
  - Check that page numbers are contiguous and no multi-page table was truncated mid-stream.

### Step 5: Escalate Low-Confidence Pages
  - Re-run failed or low-confidence pages at higher DPI or with a stronger VLM tier.
  - Flag unresolved arithmetic mismatches for human review alongside cropped page images.

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- DPI Sizing Rule: Start at 150 DPI (~1,200-1,600 px on the long edge) for standard A4/Letter pages; escalate to 250-300 DPI only if small subscripts or dense tables fail validation.
- Zero-Guessing Rule: Never allow a VLM to interpolate missing or smudged digits; require explicit `null` + `illegible: true`.
- Table Reconciliation: Require programmatic `sum(line_items) == reported_total` checks (within rounding tolerance) on all financial documents.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Passing 40 high-resolution page images in a single prompt, causing severe visual attention loss and missed rows.
- [!] Running `pdftotext` blindly on two-column layouts or scanned PDFs, producing garbled text or empty strings.
- [!] Skipping numeric reconciliation and trusting VLM-transcribed financial tables without math checks.

### Verification Checklist
- [ ] Page-level triage router (native text vs. VLM image path).
- [ ] Controlled-DPI PDF-to-image renderer and batching worker.
- [ ] Strict extraction schema with page provenance and illegibility flags.
- [ ] Arithmetic and completeness validator with human-review crop export.
