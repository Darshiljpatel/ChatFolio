param([switch]$TestChrome)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $repo
try {
    npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Production build failed.' }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $dist = (Resolve-Path -LiteralPath 'dist').Path
    $manifest = Get-Content -Raw -LiteralPath (Join-Path $dist 'manifest.json') | ConvertFrom-Json
    if ($manifest.version -notmatch '^\d+(\.\d+){1,3}$') { throw 'Unexpected manifest version.' }
    $output = (New-Item -Path (Join-Path $repo 'artifacts') -ItemType Directory -Force).FullName
    $archive = Join-Path $output "AI2PDF-$($manifest.version).zip"
    $candidate = Join-Path $output ("candidate-" + [Guid]::NewGuid().ToString('N') + '.zip')
    $clean = Join-Path $output ("check-" + [Guid]::NewGuid().ToString('N'))

    [IO.Compression.ZipFile]::CreateFromDirectory($dist, $candidate, [IO.Compression.CompressionLevel]::Optimal, $false)
    [IO.Compression.ZipFile]::ExtractToDirectory($candidate, $clean)
    if (-not (Test-Path -LiteralPath (Join-Path $clean 'manifest.json') -PathType Leaf)) { throw 'ZIP must contain manifest.json at its root.' }

    $files = @(Get-ChildItem -LiteralPath $dist -Recurse -File)
    $extracted = @(Get-ChildItem -LiteralPath $clean -Recurse -File)
    if ($files.Count -ne $extracted.Count) { throw 'The extracted file count differs from dist.' }
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($dist.Length + 1)
        $originalHash = (Get-FileHash -LiteralPath $file.FullName).Hash
        $extractedHash = (Get-FileHash -LiteralPath (Join-Path $clean $relative)).Hash
        if ($originalHash -ne $extractedHash) { throw "Extracted content differs for $relative." }
    }
    $workerPath = Join-Path $clean $manifest.background.service_worker
    if (-not (Test-Path -LiteralPath $workerPath -PathType Leaf)) { throw 'Missing service worker.' }
    if ($TestChrome) {
        npm.cmd run test:chrome -- "$clean"
        if ($LASTEXITCODE -ne 0) { throw 'The clean extracted extension failed Chrome verification.' }
    }

    Move-Item -LiteralPath $candidate -Destination $archive -Force
    Write-Output "Verified $($files.Count) files. ZIP $archive"
    Write-Output "Clean extraction $clean"
} finally {
    Pop-Location
}
