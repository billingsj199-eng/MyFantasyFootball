# Heal leftovers (2026-12-16). Dec 4-7 (Week 13) an automation died half way and left data files + index.html ?v= bumps
# uncommitted; every sim / practice / K-DST run then skipped itself ("SKIP: uncommitted changes present") for 3 days.
# Commits ONLY machine-made leftovers: auto-generated data/*.js|json on the caller's list that still parse, and index.html when
# every changed line differs by nothing but a ?v= number. Anything else (a person's edit, a staged change, a file touched in the
# last 10 min) is left alone and the caller skips as before. Returns $true when the listed files are clean afterwards.
function Repair-Leftovers {
    param([string[]]$Files, [scriptblock]$LogFn, [int]$MinAgeMin = 10)
    $dirty = @(git status --porcelain -- @Files)
    if (-not $dirty) { return $true }
    $fix = @()
    foreach ($row in $dirty) {
        $code = $row.Substring(0, 2); $f = $row.Substring(3).Trim('"')
        if ($code -ne ' M') { & $LogFn "leftovers: $f is '$code' - left alone"; return $false }
        if (((Get-Date) - (Get-Item $f).LastWriteTime).TotalMinutes -lt $MinAgeMin) { & $LogFn "leftovers: $f changed in the last $MinAgeMin min - left alone"; return $false }
        if ($f -eq 'index.html') {
            $d = @(git diff -U0 -- $f | Where-Object { $_ -match '^[+-]' -and $_ -notmatch '^(\+\+\+|---) ' })
            $old = (@($d | Where-Object { $_[0] -eq '-' } | ForEach-Object { ($_.Substring(1) -replace '\?v=[\w.\-]+', '?v=').TrimEnd() }) -join "`n")
            $new = (@($d | Where-Object { $_[0] -eq '+' } | ForEach-Object { ($_.Substring(1) -replace '\?v=[\w.\-]+', '?v=').TrimEnd() }) -join "`n")
            if ($old -cne $new) { & $LogFn 'leftovers: index.html has a real edit - left alone'; return $false }
        } elseif ($f -match '^data/[\w\-]+\.js$') {
            node --check $f 2>$null | Out-Null
            if ($LASTEXITCODE -ne 0) { & $LogFn "leftovers: $f does not parse - left alone"; return $false }
        } elseif ($f -match '^data/[\w\-]+\.json$') {
            node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" $f 2>$null | Out-Null
            if ($LASTEXITCODE -ne 0) { & $LogFn "leftovers: $f does not parse - left alone"; return $false }
        } else { & $LogFn "leftovers: $f is not an automatic data file - left alone"; return $false }
        $fix += $f
    }
    git commit -q -m "Auto: commit leftover data / ?v= bumps from an unfinished run" -- @fix 2>$null | Out-Null
    $ok = -not (git status --porcelain -- @Files)
    & $LogFn ("leftovers: committed " + ($fix -join ', ') + " -> clean: $ok")
    return $ok
}
