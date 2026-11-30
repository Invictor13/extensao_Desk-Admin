param([string]$Revision = 'HEAD')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$snapshot = Join-Path $root ('.desk-release-' + [guid]::NewGuid())
$snapshotZip = "$snapshot.zip"
Push-Location -LiteralPath $root
try {
    $commit = git rev-parse --verify --end-of-options "$Revision^{commit}"
    if ($LASTEXITCODE -ne 0) { throw "Revisão inválida: $Revision" }
    git archive --format=zip "--output=$snapshotZip" $commit -- manifest.json _locales src tests
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao exportar o commit.' }
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($snapshotZip, $snapshot)

    $manifest = Get-Content -Raw -LiteralPath (Join-Path $snapshot 'manifest.json') | ConvertFrom-Json
    if ($manifest.manifest_version -ne 3 -or $manifest.version -notmatch '^\d+(\.\d+){0,3}$') {
        throw 'Manifesto ou versão inválida.'
    }

    node (Join-Path $snapshot 'tests/pdf-stress.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'Falha nos testes de estresse de PDF.' }

    $excluded = @(
        'src/sidepanel/index.html', 'src/sidepanel/app.js', 'src/sidepanel/style.css',
        'src/assets/icons/generate-icons.js'
    )
    $allowed = @(git ls-tree -r --name-only $commit -- manifest.json _locales src)
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao listar arquivos do Git.' }
    $entries = @($allowed | Where-Object { $_ -notin $excluded } | Sort-Object)
    $required = @(
        'manifest.json', $manifest.background.service_worker, 'src/sidepanel/sidepanel.html',
        'src/vendor/pdfjs/LICENSE', 'src/vendor/pdflib/LICENSE.md',
        'src/vendor/lamejs/lame.min.js', 'src/vendor/lamejs/LICENSE',
        'src/vendor/pdfjs/wasm/openjpeg.wasm', 'src/vendor/pdfjs/wasm/jbig2.wasm',
        'src/vendor/pdfjs/wasm/qcms_bg.wasm',
        'src/vendor/pdfjs/wasm/LICENSE_OPENJPEG', 'src/vendor/pdfjs/wasm/LICENSE_PDFJS_OPENJPEG',
        'src/vendor/pdfjs/wasm/LICENSE_JBIG2', 'src/vendor/pdfjs/wasm/LICENSE_PDFJS_JBIG2',
        'src/vendor/pdfjs/wasm/LICENSE_QCMS', 'src/vendor/pdfjs/wasm/LICENSE_PDFJS_QCMS'
    )
    $required += $manifest.icons.PSObject.Properties.Value
    $required += $manifest.action.default_icon.PSObject.Properties.Value
    foreach ($entry in $required) {
        if (-not $entry -or $entry -notin $entries) { throw "Recurso necessário ausente: $entry" }
    }

    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = Join-Path $root "Desk-Admin-$($manifest.version).zip"
    $temporaryZip = Join-Path $root ('.desk-release-' + [guid]::NewGuid() + '.zip')
    try {
        $archive = [IO.Compression.ZipFile]::Open($temporaryZip, 'Create')
        try {
            foreach ($entry in $entries) {
                $item = $archive.CreateEntry($entry, 'Optimal')
                $item.LastWriteTime = [DateTimeOffset]::new(2000, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
                $source = [IO.File]::OpenRead((Join-Path $snapshot $entry))
                try {
                    $destination = $item.Open()
                    try { $source.CopyTo($destination) } finally { $destination.Dispose() }
                } finally {
                    $source.Dispose()
                }
            }
        } finally {
            $archive.Dispose()
        }
        $archive = [IO.Compression.ZipFile]::OpenRead($temporaryZip)
        try {
            if ($archive.Entries.Count -ne $entries.Count) { throw 'Quantidade de entradas inválida no ZIP.' }
            foreach ($entry in $required) {
                if (-not $archive.GetEntry($entry)) { throw "Recurso ausente do ZIP: $entry" }
            }
        } finally {
            $archive.Dispose()
        }
        Move-Item -LiteralPath $temporaryZip -Destination $zip -Force
        $hash = Get-FileHash -LiteralPath $zip -Algorithm SHA256
        $report = [ordered]@{
            version = $manifest.version
            commit = $commit
            file = [IO.Path]::GetFileName($zip)
            sha256 = $hash.Hash
            bytes = (Get-Item -LiteralPath $zip).Length
        }
        $report | ConvertTo-Json | Set-Content -LiteralPath ([IO.Path]::ChangeExtension($zip, 'release.json')) -Encoding UTF8
        [pscustomobject]$report
    } finally {
        if (Test-Path -LiteralPath $temporaryZip) { Remove-Item -LiteralPath $temporaryZip }
    }
} finally {
    Pop-Location
    if (Test-Path -LiteralPath $snapshotZip) { Remove-Item -LiteralPath $snapshotZip }
    if (Test-Path -LiteralPath $snapshot) {
        $resolved = (Resolve-Path -LiteralPath $snapshot).ProviderPath
        if ([IO.Path]::GetDirectoryName($resolved) -eq $root -and
            [IO.Path]::GetFileName($resolved) -match '^\.desk-release-[a-f0-9-]{36}$') {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
