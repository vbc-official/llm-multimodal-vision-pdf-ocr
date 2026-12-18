#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="187"
SKILL_SLUG="llm-multimodal-vision-pdf-ocr"
REPO_URL="https://github.com/vbc-official/llm-multimodal-vision-pdf-ocr.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Document Mix" "Ratio of digital-native PDFs vs. scans, multi-column layouts, handwritten notes, and charts."
  printf '  - %s: %s\n' "Target Extraction Schema" "Exact fields, table row structures, and units/currencies required."
  printf '  - %s: %s\n' "Accuracy & Cost Targets" "Error tolerance on numbers/tables and per-page processing budget."
  printf '  - %s: %s\n' "Page Volume" "Average and maximum page counts per document."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Page-level triage router (native text vs. VLM image path)."
  printf '%s\n' "2. [ ] Controlled-DPI PDF-to-image renderer and batching worker."
  printf '%s\n' "3. [ ] Strict extraction schema with page provenance and illegibility flags."
  printf '%s\n' "4. [ ] Arithmetic and completeness validator with human-review crop export."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
