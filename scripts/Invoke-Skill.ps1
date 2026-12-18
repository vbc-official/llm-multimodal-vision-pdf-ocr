<#
.SYNOPSIS
PowerShell runner for standalone skill repository llm-multimodal-vision-pdf-ocr.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/llm-multimodal-vision-pdf-ocr'
)

$ErrorActionPreference = 'Stop'
$SkillId = '187'
$SkillSlug = 'llm-multimodal-vision-pdf-ocr'
$RepoUrl = 'https://github.com/vbc-official/llm-multimodal-vision-pdf-ocr.git'

$RequiredInputs = @(
    @{ Field = 'Document Mix'; Detail = 'Ratio of digital-native PDFs vs. scans, multi-column layouts, handwritten notes, and charts.' },
    @{ Field = 'Target Extraction Schema'; Detail = 'Exact fields, table row structures, and units/currencies required.' },
    @{ Field = 'Accuracy & Cost Targets'; Detail = 'Error tolerance on numbers/tables and per-page processing budget.' },
    @{ Field = 'Page Volume'; Detail = 'Average and maximum page counts per document.' }
)
$Checklist = @(
    'Page-level triage router (native text vs. VLM image path).',
    'Controlled-DPI PDF-to-image renderer and batching worker.',
    'Strict extraction schema with page provenance and illegibility flags.',
    'Arithmetic and completeness validator with human-review crop export.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Multimodal Document, Chart, and PDF Extraction Pipelines'
            Category = 'AI, LLM & Agent Engineering'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
