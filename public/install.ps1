# Installs the zrowui tool on Windows x64:  irm https://ui.zrow.dev/install.ps1 | iex
#
#   $env:USERPROFILE\.zrowui\bin\zrowui.exe   the tool, checked against the SHA-256 of its release
#   $env:USERPROFILE\.blood\toolchains\v0.0.29   Blood compiler (verified against SHA256SUMS.txt), only when no `blood` is found
#   User PATH updated so both are found in new terminals
#
# Settings (environment variables, all optional):
#   ZROWUI_VERSION=0.4.3   install this version instead of the latest
#   ZROWUI_HOME=DIR        install in place of $env:USERPROFILE\.zrowui
#   ZROWUI_NO_BLOOD=1      leave Blood alone
#   ZROWUI_NO_PATH=1       leave user PATH alone
#   ZROWUI_ARCHIVE=FILE    install this zip (with FILE.sha256 beside it) instead of downloading
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Repo = "StringNick/zrowui"
$BloodWanted = "0.0.29"

function Fail([string]$Message) {
    throw "zrowui: $Message"
}

function Get-Sha256Hex([string]$Path) {
    (Get-FileHash -Path $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Add-UserPathEntry([string]$Dir) {
    $current = [Environment]::GetEnvironmentVariable("Path", "User")
    if (-not $current) { $current = "" }
    $parts = @($current -split ";" | Where-Object { $_ -and $_.TrimEnd("\") -ieq $Dir.TrimEnd("\") })
    if ($parts.Count -eq 0) {
        $next = if ($current) { "$($current.TrimEnd(';'));$Dir" } else { $Dir }
        [Environment]::SetEnvironmentVariable("Path", $next, "User")
    }
    $procParts = @($env:PATH -split ";" | Where-Object { $_ -and $_.TrimEnd("\") -ieq $Dir.TrimEnd("\") })
    if ($procParts.Count -eq 0) {
        $env:PATH = "$Dir;$env:PATH"
    }
}

function Fetch-ReleaseFile([string]$Version, [string]$Name, [string]$OutFile) {
    $from = if ($Version -eq "latest") { "latest/download" } else { "download/v$Version" }
    $url = "https://github.com/$Repo/releases/$from/$Name"
    try {
        Invoke-WebRequest -Uri $url -OutFile $OutFile -UseBasicParsing -TimeoutSec 60 | Out-Null
        return
    } catch {
        if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
            throw $_
        }
    }
    $outDir = Split-Path -Parent $OutFile
    if ($Version -eq "latest") {
        & gh release download --repo $Repo --pattern $Name --dir $outDir --clobber | Out-Null
    } else {
        & gh release download "v$Version" --repo $Repo --pattern $Name --dir $outDir --clobber | Out-Null
    }
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $OutFile)) {
        Fail "cannot download $Name for $Version"
    }
}

function Install-Zrowui {
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    } catch {
        # PowerShell 7+ manages TLS protocols automatically.
    }

    $arch = [Environment]::GetEnvironmentVariable("PROCESSOR_ARCHITEW6432")
    if (-not $arch) { $arch = [Environment]::GetEnvironmentVariable("PROCESSOR_ARCHITECTURE") }
    if (-not [Environment]::Is64BitOperatingSystem -or $arch -notin @("AMD64", "x86_64")) {
        Fail "no prebuilt zrowui Windows binary for '$arch' (supported: x64). See https://ui.zrow.dev/docs/quickstart/"
    }

    $homeEnv = [Environment]::GetEnvironmentVariable("ZROWUI_HOME")
    $homeDir = if ($homeEnv) { $homeEnv } else { Join-Path $env:USERPROFILE ".zrowui" }
    $versionEnv = [Environment]::GetEnvironmentVariable("ZROWUI_VERSION")
    $version = if ($versionEnv) { $versionEnv } else { "latest" }
    $archiveEnv = [Environment]::GetEnvironmentVariable("ZROWUI_ARCHIVE")
    $noBlood = [Environment]::GetEnvironmentVariable("ZROWUI_NO_BLOOD")
    $noPath = [Environment]::GetEnvironmentVariable("ZROWUI_NO_PATH")
    $version = $version -replace "^v", ""
    if ($version -notmatch "^[0-9A-Za-z.-]+$") { Fail "'$version' is no version" }

    Write-Host "Windows builds need Git, Visual Studio Build Tools (C++ x64 + Windows SDK), and LLVM (clang/lld-link)."

    $name = "zrowui-windows-x86_64.zip"
    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("zrowui-install-" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Force -Path $tmp | Out-Null
    try {
        $zipPath = Join-Path $tmp $name
        $shaPath = Join-Path $tmp "$name.sha256"
        if ($archiveEnv) {
            Copy-Item -LiteralPath $archiveEnv -Destination $zipPath -Force
            Copy-Item -LiteralPath "$archiveEnv.sha256" -Destination $shaPath -Force
        } else {
            Write-Host "Downloading zrowui ($version)"
            Fetch-ReleaseFile $version $name $zipPath
            Fetch-ReleaseFile $version "$name.sha256" $shaPath
        }

        $want = ((Get-Content -LiteralPath $shaPath -Raw).Trim() -split "\s+")[0].ToLowerInvariant()
        if ($want.Length -ne 64 -or $want -notmatch "^[0-9a-f]{64}$") {
            Fail "the checksum of the release cannot be read"
        }
        $got = Get-Sha256Hex $zipPath
        if ($got -ne $want) {
            Fail "the download does not match its checksum, nothing was installed"
        }

        $extract = Join-Path $tmp "extract"
        Expand-Archive -LiteralPath $zipPath -DestinationPath $extract -Force
        $exe = Join-Path $extract "zrowui.exe"
        if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) {
            Fail "no zrowui.exe in $name"
        }
        $verOut = (& $exe --version 2>&1 | Out-String).Trim()
        if ($LASTEXITCODE -ne 0) {
            Fail "the tool does not start on this system: $verOut"
        }

        $binDir = Join-Path $homeDir "bin"
        New-Item -ItemType Directory -Force -Path $binDir | Out-Null
        $targetExe = Join-Path $binDir "zrowui.exe"
        $stagedExe = Join-Path $binDir ".zrowui.exe.new"
        Copy-Item -LiteralPath $exe -Destination $stagedExe -Force
        Move-Item -LiteralPath $stagedExe -Destination $targetExe -Force
        Write-Host "Installed $verOut in $binDir"

        $bloodBinDir = $null
        if (-not $noBlood -and -not (Get-Command blood -ErrorAction SilentlyContinue)) {
            $toolchainDir = Join-Path $env:USERPROFILE ".blood\toolchains\v$BloodWanted"
            $existing = $null
            if (Test-Path -LiteralPath $toolchainDir) {
                $existing = Get-ChildItem -Path $toolchainDir -Recurse -Filter blood.exe -ErrorAction SilentlyContinue | Select-Object -First 1
            }
            if (-not $existing) {
                Write-Host "Installing Blood $BloodWanted"
                $base = "https://github.com/anomalyco/blood/releases/download/v$BloodWanted"
                $bloodArchive = "blood-$BloodWanted-windows-x86_64.zip"
                $bloodZip = Join-Path $tmp $bloodArchive
                $bloodSums = Join-Path $tmp "SHA256SUMS.txt"
                Invoke-WebRequest -Uri "$base/$bloodArchive" -OutFile $bloodZip -UseBasicParsing -TimeoutSec 120 | Out-Null
                Invoke-WebRequest -Uri "$base/SHA256SUMS.txt" -OutFile $bloodSums -UseBasicParsing -TimeoutSec 60 | Out-Null
                $sumLine = Get-Content -LiteralPath $bloodSums | Where-Object { $_ -match "\s+\*?$([regex]::Escape($bloodArchive))$" } | Select-Object -First 1
                if (-not $sumLine) { Fail "Checksum entry missing for $bloodArchive" }
                $expected = ($sumLine -split "\s+")[0].ToLowerInvariant()
                $actual = Get-Sha256Hex $bloodZip
                if ($actual -ne $expected) { Fail "SHA-256 mismatch for ${bloodArchive}: expected $expected, got $actual" }
                if (Test-Path $toolchainDir) { Remove-Item -Path $toolchainDir -Recurse -Force }
                New-Item -ItemType Directory -Force -Path $toolchainDir | Out-Null
                Expand-Archive -LiteralPath $bloodZip -DestinationPath $toolchainDir -Force
                $existing = Get-ChildItem -Path $toolchainDir -Recurse -Filter blood.exe -ErrorAction SilentlyContinue | Select-Object -First 1
            }
            if (-not $existing) { Fail "blood.exe not found under $toolchainDir" }
            $bVerOut = (& $existing.FullName --version 2>&1 | Out-String).Trim()
            if ($LASTEXITCODE -ne 0 -or $bVerOut -notmatch "(^|[^0-9])$([regex]::Escape($BloodWanted))([^0-9]|$)") {
                Fail "unexpected blood version output: $bVerOut"
            }
            $bloodBinDir = $existing.DirectoryName
            Write-Host "Installed $bVerOut in $bloodBinDir"
        }

        if (-not $noPath) {
            Add-UserPathEntry $binDir
            if ($bloodBinDir) { Add-UserPathEntry $bloodBinDir }
            Write-Host "Added to user PATH. Open a new terminal if another shell is already running."
        }
        Write-Host ""
        Write-Host "Then make an app:"
        Write-Host ""
        Write-Host "  zrowui new my-app"
        Write-Host "  cd my-app"
        Write-Host "  blood pkg lock"
        Write-Host "  blood build app --release -o my-app.exe"
        Write-Host "  .\my-app.exe"
    } finally {
        Remove-Item -Path $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
}

Install-Zrowui
