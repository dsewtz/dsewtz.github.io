$basePath = $PSScriptRoot
if (-not $basePath) { $basePath = (Get-Location).Path }

$imgFolder = Join-Path $basePath "img"
$entries = @()

if (Test-Path $imgFolder) {
    $entries = Get-ChildItem -Path $imgFolder -File -Recurse | Sort-Object Name | ForEach-Object {
        $relPath = $_.FullName.Substring($basePath.Length).TrimStart('\', '/') -replace '\\', '/'
        $encodedPath = ($relPath -split '/' | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'
        "  './$encodedPath'"
    }
}

$jsArray = "const CHAPTER_IMAGES = [`n" + ($entries -join ",`n") + "`n];"

Write-Output $jsArray
$jsArray | Set-Clipboard
Write-Host "`nDone! Copied $($entries.Count) file(s) from 'img/' to clipboard." -ForegroundColor Green
