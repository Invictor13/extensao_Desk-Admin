$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    $manifest = Get-Content -Raw -LiteralPath manifest.json | ConvertFrom-Json
    if ($manifest.manifest_version -ne 3 -or $manifest.version -notmatch '^\d+(\.\d+){0,3}$') {
        throw 'Manifesto ou versão inválida.'
    }

    node --test tests/lgpd-service.test.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Falha nos testes de privacidade.' }
    node tests/pdf-stress.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Falha nos testes de estresse de PDF.' }

    $excluded = @(
        'src/sidepanel/index.html', 'src/sidepanel/app.js', 'src/sidepanel/style.css',
        'src/assets/icons/generate-icons.js'
    )
    $allowed = @(git ls-files -- manifest.json src)
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao listar arquivos do Git.' }
    $entries = @($allowed | Where-Object { $_ -notin $excluded } | Sort-Object)
    $required = @(
        'manifest.json', $manifest.background.service_worker, $manifest.side_panel.default_path,
        'src/vendor/pdfjs/LICENSE', 'src/vendor/pdflib/LICENSE.md'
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
                $source = [IO.File]::OpenRead((Join-Path $root $entry))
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
        Get-FileHash -LiteralPath $zip -Algorithm SHA256
    } finally {
        if (Test-Path -LiteralPath $temporaryZip) { Remove-Item -LiteralPath $temporaryZip }
    }
} finally {
    Pop-Location
}
