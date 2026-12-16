$folders = @(
    "ELWIS - Navigation_files",
    "ELWIS - Schifffahrtsrecht_files",
    "ELWIS - Seemannschaft I_files",
    "ELWIS - Seemannschaft II_files",
    "ELWIS - Wetterkunde_files"
)

$basePath = $PSScriptRoot
if (-not $basePath) { $basePath = (Get-Location).Path }

$entries = foreach ($folder in $folders) {
    $fullFolder = Join-Path $basePath $folder
    if (Test-Path $fullFolder) {
        Get-ChildItem -Path $fullFolder -File -Recurse | ForEach-Object {
            # Relativen Pfad berechnen und Windows-Backslashes durch / ersetzen
            $relPath = $_.FullName.Substring($basePath.Length).TrimStart('\', '/') -replace '\\', '/'
            # Segmente einzeln URL-kodieren (Leerzeichen -> %20, Slashes bleiben erhalten)
            $encodedPath = ($relPath -split '/' | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'
            "  './$encodedPath'"
        }
    }
}

$jsArray = "const CHAPTER_IMAGES = [`n" + ($entries -join ",`n") + "`n];"

# Ausgabe im Terminal & direkt in die Zwischenablage kopieren
Write-Output $jsArray
$jsArray | Set-Clipboard
Write-Host "`nFertig! $($entries.Count) Dateien wurden als const Array in die Zwischenablage kopiert." -ForegroundColor Green
