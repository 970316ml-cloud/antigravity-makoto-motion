param([switch]$Restore, [string]$InstallDir = '')
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

function Normalize-DirPath([string]$dirPath) {
    return [IO.Path]::GetFullPath($dirPath).TrimEnd('\', '/')
}

function Test-ValidAntigravityDir([string]$dirPath) {
    if (!$dirPath) { return $false }
    $exePath = Join-Path $dirPath 'Antigravity.exe'
    $asarPath = Join-Path $dirPath 'resources\app.asar'
    return (Test-Path -LiteralPath $exePath -PathType Leaf) -and (Test-Path -LiteralPath $asarPath -PathType Leaf)
}

function Find-AntigravityDir([string]$explicit) {
    if ($explicit -and $explicit.Trim()) {
        $trimmed = $explicit.Trim()
        if (!(Test-ValidAntigravityDir $trimmed)) {
            throw ("Specified -InstallDir does not contain a valid Antigravity installation (missing Antigravity.exe or resources\app.asar): " + $trimmed)
        }
        return (Normalize-DirPath (Resolve-Path -LiteralPath $trimmed).Path)
    }

    $candidates = @()
    if ($env:LOCALAPPDATA) { $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\antigravity') }
    if ($env:ProgramFiles) { $candidates += (Join-Path $env:ProgramFiles 'Antigravity') }
    if (${env:ProgramFiles(x86)}) { $candidates += (Join-Path ${env:ProgramFiles(x86)} 'Antigravity') }

    $seen = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
    $found = New-Object 'System.Collections.Generic.List[string]'
    foreach ($dir in $candidates) {
        if (!(Test-ValidAntigravityDir $dir)) { continue }
        $resolved = Normalize-DirPath (Resolve-Path -LiteralPath $dir).Path
        if ($seen.Add($resolved)) { $found.Add($resolved) }
    }

    if ($found.Count -eq 0) {
        throw 'Could not locate Antigravity installation (Antigravity.exe / resources\app.asar). Pass -InstallDir "<path>" if installed in a custom directory.'
    }
    if ($found.Count -gt 1) {
        $listed = ($found | ForEach-Object { "  - $_" }) -join "`n"
        throw ("Multiple Antigravity installations were found. Specify the target explicitly with -InstallDir `"<path>`":`n" + $listed)
    }
    return $found[0]
}

function Find-Node {
    $cmd = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($cmd) { return $cmd.Source }
    foreach ($base in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, (Join-Path $env:LOCALAPPDATA 'Programs'))) {
        if (!$base) { continue }
        $p = Join-Path $base 'nodejs\node.exe'
        if (Test-Path -LiteralPath $p -PathType Leaf) { return $p }
    }
    throw 'Node.js (>=18) was not found. Install Node.js first (e.g. winget install OpenJS.NodeJS.LTS).'
}

function Get-Sha256([string]$filePath) {
    $stream = [IO.File]::OpenRead($filePath)
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        return [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant()
    } finally {
        $sha.Dispose()
        $stream.Dispose()
    }
}

function Assert-ClientClosed {
    if (Get-Process -Name Antigravity -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) {
        throw 'Antigravity is running. Finish any tasks, quit from the tray and try again.'
    }
}

function Assert-SourceUnchanged {
    Assert-ClientClosed
    if ((Get-Item -LiteralPath $exe).VersionInfo.FileVersion -ne $prepared.version -or
        (Get-Sha256 $archive) -ne $prepared.sourceSha256) {
        throw 'Antigravity changed during installation. Wait for updates to finish and try again.'
    }
}

$install = Find-AntigravityDir $InstallDir
$exe = Join-Path $install 'Antigravity.exe'
$archive = Join-Path $install 'resources\app.asar'
Assert-ClientClosed
$node = Find-Node
$maintenance = Join-Path $env:LOCALAPPDATA 'Programs\AntigravityMakotoMotion'
$token = [guid]::NewGuid().ToString('N')
$stage = Join-Path $maintenance ('.makoto-stage-' + $token)
$old = Join-Path $stage 'previous'
$module = Join-Path $stage 'makoto-motion'
$txFile = Join-Path $maintenance 'transaction.json'
$temp = "$archive.makoto-$token.tmp"
$previous = "$archive.makoto-$token.bak"
$mutex = New-Object Threading.Mutex($false, 'Local\AntigravityMakotoMotion')
$locked = $false
$preserve = $false
$action = if ($Restore) { 'restore' } else { 'install' }

try {
    try { $locked = $mutex.WaitOne(25000) } catch [Threading.AbandonedMutexException] { $locked = $true }
    if (!$locked) { throw 'Antigravity theme maintenance is busy.' }
    if (Test-Path -LiteralPath $txFile) {
        throw "Unfinished theme transaction. Review the recovery paths in $txFile before retrying."
    }
    New-Item -ItemType Directory -Path (Join-Path $old 'installs') -Force | Out-Null
    $report = & $node (Join-Path $PSScriptRoot 'prepare.cjs') $action $stage $install $maintenance
    if ($LASTEXITCODE -ne 0) { throw 'Could not prepare this version. The client was not modified.' }
    $prepared = ($report | Select-Object -Last 1) | ConvertFrom-Json
    Assert-SourceUnchanged

    # A backup belongs to one installation, client version and original archive.
    $backup = Join-Path $maintenance $prepared.baseBackupRel
    if (!(Test-Path -LiteralPath $backup -PathType Leaf)) {
        if ($Restore -or $prepared.baseSha256 -ne $prepared.sourceSha256) { throw 'Missing original archive.' }
        $copy = Join-Path $stage 'original.asar'
        [IO.File]::Copy($archive, $copy)
        if ((Get-Sha256 $copy) -ne $prepared.baseSha256) { throw 'Original archive changed during backup.' }
        New-Item -ItemType Directory -Path ([IO.Path]::GetDirectoryName($backup)) -Force | Out-Null
        [IO.File]::Move($copy, $backup)
    }

    # Stage beside app.asar so File.Replace also works with a custom installation drive.
    [IO.File]::Copy((Join-Path $stage 'app.asar'), $temp)
    if ((Get-Sha256 $temp) -ne $prepared.candidateSha256) { throw 'Staged archive verification failed.' }

    $files = @('installs\' + $prepared.installKey + '.json') + @($prepared.runtimeFiles)
    New-Item -ItemType Directory -Path (Join-Path $maintenance 'installs') -Force | Out-Null
    $transaction = @{
        action = $action
        archive = $archive
        sourceSha256 = $prepared.sourceSha256
        candidateSha256 = $prepared.candidateSha256
        original = $backup
        previous = $previous
        stage = $stage
        files = $files
    } | ConvertTo-Json
    [IO.File]::WriteAllText($txFile, $transaction, [Text.UTF8Encoding]::new($false))
    $preserve = $true
    $placed = @()
    $replaced = $false
    try {
        foreach ($name in $files) {
            $current = Join-Path $maintenance $name
            $source = Join-Path $module $name
            if (Test-Path -LiteralPath $current -PathType Leaf) {
                [IO.File]::Move($current, (Join-Path $old $name))
            }
            if (Test-Path -LiteralPath $source -PathType Leaf) {
                [IO.File]::Move($source, $current)
                $placed += $name
            }
        }
        Assert-SourceUnchanged
        [IO.File]::Replace($temp, $archive, $previous)
        $replaced = $true
        if ((Get-Sha256 $archive) -ne $prepared.candidateSha256) { throw 'Installed archive verification failed.' }
    } catch {
        $failure = $_
        try {
            if ($replaced) {
                if ((Get-Sha256 $previous) -ne $prepared.sourceSha256) { throw 'Previous archive verification failed.' }
                [IO.File]::Replace($previous, $archive, $temp)
                if ((Get-Sha256 $archive) -ne $prepared.sourceSha256) { throw 'Archive rollback failed.' }
            }
            foreach ($name in $placed) {
                [IO.File]::Move((Join-Path $maintenance $name), (Join-Path $module $name))
            }
            foreach ($name in $files) {
                $saved = Join-Path $old $name
                if (Test-Path -LiteralPath $saved -PathType Leaf) {
                    [IO.File]::Move($saved, (Join-Path $maintenance $name))
                }
            }
        } catch {
            throw "Rollback incomplete. Recovery information preserved in $txFile. $($_.Exception.Message)"
        }
        [IO.File]::Move($txFile, (Join-Path $stage 'transaction.json'))
        $preserve = $false
        throw $failure
    }
    [IO.File]::Move($txFile, (Join-Path $stage 'transaction.json'))
    $preserve = $false
    Write-Output ("Antigravity " + $prepared.version + " / standalone / " + $action)
} finally {
    try {
        if (!$preserve -and (Test-Path -LiteralPath $stage -PathType Container)) {
            foreach ($file in @($temp, $previous)) {
                if (Test-Path -LiteralPath $file -PathType Leaf) {
                    Move-Item -LiteralPath $file -Destination $stage
                }
            }
            Add-Type -AssemblyName Microsoft.VisualBasic
            [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory(
                $stage, [Microsoft.VisualBasic.FileIO.UIOption]::OnlyErrorDialogs,
                [Microsoft.VisualBasic.FileIO.RecycleOption]::SendToRecycleBin,
                [Microsoft.VisualBasic.FileIO.UICancelOption]::ThrowException)
        }
    } catch {
        Write-Warning "Temporary files retained in $stage or beside $archive. $($_.Exception.Message)"
    } finally {
        if ($locked) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}
