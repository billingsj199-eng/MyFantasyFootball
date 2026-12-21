# Daily betting-lines scan (Task Scheduler: "MFF Betting Lines Daily").
#
# Runs the keyless requests-only phases of pull_betting_lines.py every
# morning (Mon-Sat 8:00 since 2026-09-13; Sunday's first pull is the 7:00
# Sim Proj Export run, which nests this script) — ESPN game lines (spreads/totals), Underdog + FanDuel + BetMGM
# season props (FD/MGM automated 2026-09-08), and the UD + PrizePicks + DK +
# FD + MGM weekly prop boards — then commits + pushes ONLY when the
# data actually changed, so quiet offseason mornings are silent no-ops.
# The DK season-props phase (Selenium) runs daily too since 2026-09-08 so
# DK's season lines carry honest last-seen dates (stale ones grey out on
# the card); it is wrapped in try/except inside main() and can't abort.
# Since 2026-09-13 (Jack: "run injury with everything else") every run also
# pulls the Sleeper injury report (pull_injuries.py -> data/injury_updates.js,
# the site's card tags) and bumps its ?v= when it changed, so the daily /
# pregame / sim-export runs all refresh injuries together with the lines.
# Same for the official NFL practice report (pull_practice_reports.py ->
# data/practice_2026.js, a Sim Lab engine input; no index.html tag, so no
# ?v= bump) since 2026-09-13 as well, plus ESPN depth charts
# (pull_depth_charts.py -> data/depth_charts_2026.js, engine input, no tag)
# and game weather (pull_weather.py -> data/weather_2026.js, Start/Sit
# WEATHER box + card WEEKLY tab, ?v= bumped when changed).
# And post-game stats (scripts/postgame_stats.ps1, nested FIRST - it has its
# own guard/commit/rebase/push, so it runs before this script dirties the
# tree; FINAL games only, so overlapping a live window is safe).
# Finally (2026-09-13) the Sim Lab refresh: sim_lab/update_simlab.bat
# (refresh_data.py mirror + pace tracker + firebase deploy hosting:simlab,
# ~50 s) runs LAST so it mirrors the lines/injuries just committed. It
# used to be the second step of sim_lab/pregame_pull.ps1; that wrapper is
# now just this script. Log: E:\MyFantasyFootball\sim_lab\last_refresh.log.
# Then re-exports the draft-helper players.json (sleeper/espn/yahoo
# extensions) — the export derives team byes from betting_lines_2026.json,
# and the 9am ADP task runs the same step (wired 2026-08-28).
#
# Log: scripts/betting_pull_log.txt (kept to last ~400 lines).

$ErrorActionPreference = 'Continue'
$Repo = 'E:\MyFantasyFootball\MyFantasyFootball Files'
$Python = 'C:\Users\billi\AppData\Local\Python\pythoncore-3.14-64\python.exe'
$Log = Join-Path $Repo 'scripts\betting_pull_log.txt'

function Write-Log($msg) {
    $line = ('[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg)
    Add-Content -Path $Log -Value $line -Encoding utf8
}

Set-Location $Repo
Write-Log '=== daily betting pull start ==='

# Repo guard (2026-10-14): never pull/commit on a stuck rebase, detached HEAD or
# non-main branch (the 10-13 incident); alerts instead. See scripts\repo_guard.ps1.
. (Join-Path $Repo 'scripts\repo_guard.ps1')
if (-not (Enter-RepoTurn -Log { param($m) Write-Log $m } -Job 'betting-lines pull')) { exit 0 }   # one job at a time (2026-10-20)
if (Test-RepoBlocked -Log { param($m) Write-Log $m } -Job 'betting-lines pull') { exit 0 }

# Refuse to run on a dirty data file so a half-finished manual session isn't clobbered.
# data/game_env_2026.json (2026-11-21) = the slim schedule + consensus file for the helper
# extensions, written by pull_betting_lines.py in the same call as betting_lines_2026.json.
# It is tracked (and whitelisted in .git/info/exclude), so `git add @Files` below takes it.
$Files = @('data/betting_lines_2026.js', 'data/betting_lines_2026.json', 'data/game_env_2026.json', 'data/lines_history_2026.json', 'data/injury_updates.js', 'data/practice_2026.js', 'data/practice_days_2026.js', 'data/depth_charts_2026.js', 'data/weather_2026.js', 'index.html')
$dirty = git status --porcelain -- @Files
if ($dirty) {
    Write-Log "SKIP: uncommitted changes present:`n$dirty"
    exit 0
}

# Post-game weekly stats first (2026-09-13, Jack: every lines run). The
# nested wrapper commits + pushes weekly_stats_active.js itself when new
# FINAL-game rows landed; quiet no-op otherwise. Log: postgame_stats_log.txt.
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Repo 'scripts\postgame_stats.ps1') 2>&1 | Out-Null
Write-Log ('postgame stats: exit ' + $LASTEXITCODE + ' (details in postgame_stats_log.txt)')

$out = & $Python 'scripts\pull_betting_lines.py' '--game-lines' '--season-props' '--underdog' '--fanduel' '--betmgm' '--weekly-props' 2>&1 | Out-String
Write-Log $out
if ($LASTEXITCODE -ne 0) {
    Write-Log "PULL FAILED (exit $LASTEXITCODE) - nothing committed"
    Send-MffAlert -Key 'betting-pull-failed' -Message "pull_betting_lines.py failed (exit $LASTEXITCODE): lines, injuries, practice, depth and weather were NOT refreshed this run."
    exit 1
}

# Season-receptions watch: the puller prints this banner the first run any
# book posts a season receptions prop (PPR/Half/STD split from then on).
$recPosted = $out -match '\*\*\* SEASON RECEPTIONS PROP POSTED'
if ($recPosted) { Write-Log 'ALERT: season receptions prop posted - commit flagged for Jack' }

# Helper game-env file (data/game_env_2026.json): the puller prints this marker when its slim
# export failed. The lines pull itself still completed; the helpers keep the previous file.
if ($out -match '\*\*\* GAME ENV EXPORT FAILED') {
    Write-Log 'ALERT: game env export failed - helpers keep the previous game_env_2026.json'
    Send-MffAlert -Key 'game-env-failed' -Message 'pull_betting_lines.py could not write data/game_env_2026.json (helper extensions keep the previous file). Lines pull itself completed; see scripts\betting_pull_log.txt.'
}

# Injury report (Sleeper statuses -> data/injury_updates.js). Bump its ?v=
# (hour-stamped) when it changed - read the CURRENT html from disk, never
# assume (two-?v=-writers rule).
$out = & $Python 'scripts\pull_injuries.py' 2>&1 | Out-String
Write-Log ('injury pull: ' + $out.Trim().Split("`n")[-1])
$injChanged = git status --porcelain -- data/injury_updates.js
if ($injChanged) {
    $idx = Join-Path $Repo 'index.html'
    $html = [System.IO.File]::ReadAllText($idx)
    $html2 = $html -replace 'injury_updates\.js\?v=[\w.-]+', ('injury_updates.js?v=' + (Get-Date -Format 'yyyy-MM-dd-HH'))
    if ($html2 -ne $html) { [System.IO.File]::WriteAllText($idx, $html2) }
}

# Official NFL practice report (participation + game status). Non-fatal:
# the puller exits non-zero when the page layout changes and writes nothing.
$out = & $Python 'scripts\pull_practice_reports.py' 2>&1 | Out-String
Write-Log ('practice pull: ' + $out.Trim().Split("`n")[-1])
$pracChanged = git status --porcelain -- data/practice_2026.js
# Day-by-day log (data/practice_days_2026.js, the card's PRACTICE REPORT; 2026-10-08)
# has a site tag - bump its ?v= when it changed, same read-from-disk rule as weather.
$pdChanged = git status --porcelain -- data/practice_days_2026.js
if ($pdChanged) {
    $pracChanged = $true
    $idx = Join-Path $Repo 'index.html'
    $html = [System.IO.File]::ReadAllText($idx)
    $html2 = $html -replace 'practice_days_2026\.js\?v=[\w.-]+', ('practice_days_2026.js?v=' + (Get-Date -Format 'yyyy-MM-dd-HHmm'))
    if ($html2 -ne $html) { [System.IO.File]::WriteAllText($idx, $html2) }
}

# ESPN depth charts (engine input for the vacated-share layer). Non-fatal.
$out = & $Python 'scripts\pull_depth_charts.py' 2>&1 | Out-String
Write-Log ('depth pull: ' + $out.Trim().Split("`n")[-1])
$depthChanged = git status --porcelain -- data/depth_charts_2026.js

# Kicker board follows the chart (2026-10-14, Jack: "make sure to run depth chart
# runs everyday, Mevis got cut"): the d.js K board = each team's depth-chart K1.
# fix_kickers_k1_only.py adds a new K1 (add_pool_players.js: ESPN bio + headshot
# id), moves a K1 whose team lags Sleeper, drops cut/backup kickers, renumbers,
# and bumps the d.js (+ headshot ids) ?v= itself. Skipped - never clobbered -
# when d.js / headshot_espn_ids.js carry another session's uncommitted edits.
# combine_data.js added 2026-12-14: add_pool_players.js writes new kickers' bio rows there,
# and leaving it uncommitted made the weekly devy refresh skip four Mondays (11-23..12-14).
$KFiles = @('data/d.js', 'data/headshot_espn_ids.js', 'data/combine_data.js')
$kChanged = $null
$kDirty = git status --porcelain -- @KFiles
if ($kDirty) {
    Write-Log "kicker sync SKIP: uncommitted d.js/headshot edits present:`n$kDirty"
} else {
    $out = & $Python 'scripts\fix_kickers_k1_only.py' 2>&1 | Out-String
    Write-Log ('kicker sync: ' + $out.Trim().Split("`n")[-1])
    if ($LASTEXITCODE -ne 0) {
        Write-Log ('kicker sync FAILED (exit ' + $LASTEXITCODE + '): ' + $out.Trim())
        Send-MffAlert -Key 'kicker-sync-failed' -Message ('fix_kickers_k1_only.py failed (exit ' + $LASTEXITCODE + '): ' + $out.Trim().Split("`n")[-1])
        git checkout -- @KFiles 2>&1 | Out-Null   # a half-applied board never ships
    } else {
        $kChanged = git status --porcelain -- @KFiles
    }
}

# The rest of the site's rosters follow the NFL the same way (2026-12-21, Jack: "on the site it says
# khalil herbert is retired make sure all rosters are always correct and cycling with the nfl").
# sync_rosters.py: every d.js player's team from Sleeper (cut -> FA, signed -> team), every
# QB/RB/WR/TE on an NFL team missing from d.js added at the bottom of the boards, the team history,
# and a fresh sleeper_nfl.json for the helper export below. When a step fails it puts all files back
# itself, so the kicker edits above survive - no git checkout here.
$RFiles = $KFiles + 'data/active_team_history.js'
$rChanged = $null
$rNew = $false
$rDirty = $kDirty
if (-not $rDirty) { $rDirty = git status --porcelain -- data/active_team_history.js }
if ($rDirty) {
    Write-Log "roster sync SKIP: uncommitted edits present:`n$rDirty"
} else {
    $out = & $Python 'scripts\sync_rosters.py' 2>&1 | Out-String
    $rExit = $LASTEXITCODE
    $rLast = $out.Trim().Split("`n")[-1].Trim()
    Write-Log ('roster sync: ' + $rLast)
    if ($rExit -ne 0) {
        Write-Log ('roster sync FAILED (exit ' + $rExit + '): ' + $out.Trim())
        Send-MffAlert -Key 'roster-sync-failed' -Message ('sync_rosters.py failed (exit ' + $rExit + '), rosters not updated this run: ' + $rLast)
    } else {
        $rChanged = git status --porcelain -- @RFiles
        $rNew = $rLast -match '\b[1-9]\d* players added'
    }
}

# Game weather (ESPN roof/headline + Open-Meteo kickoff-hour forecast).
# Bump its ?v= when changed - same read-from-disk rule as injuries.
$out = & $Python 'scripts\pull_weather.py' 2>&1 | Out-String
Write-Log ('weather pull: ' + $out.Trim().Split("`n")[-1])
$wxChanged = git status --porcelain -- data/weather_2026.js
if ($wxChanged) {
    $idx = Join-Path $Repo 'index.html'
    $html = [System.IO.File]::ReadAllText($idx)
    $html2 = $html -replace 'weather_2026\.js\?v=[\w.-]+', ('weather_2026.js?v=' + (Get-Date -Format 'yyyy-MM-dd-HH'))
    if ($html2 -ne $html) { [System.IO.File]::WriteAllText($idx, $html2) }
}

$changed = git status --porcelain -- @Files
if (-not $changed -and -not $kChanged -and -not $rChanged) {
    Write-Log 'no line movement, no injury/practice/depth/weather/kicker/roster change - nothing to commit'
} else {
    git add @Files
    if ($kChanged) { git add @KFiles }
    if ($rChanged) { git add @RFiles }
    $msg = ('Auto betting-lines scan {0} (game lines + UD season + weekly props)' -f (Get-Date -Format 'yyyy-MM-dd'))
    if ($injChanged) { $msg += ' + injuries' }
    if ($pracChanged) { $msg += ' + practice' }
    if ($depthChanged) { $msg += ' + depth' }
    if ($kChanged) { $msg += ' + kickers (chart K1 sync)' }
    if ($rChanged) { $msg += ' + rosters' }
    if ($wxChanged) { $msg += ' + weather' }
    if ($recPosted) { $msg = 'SEASON RECEPTIONS POSTED - ' + $msg }
    git commit -m $msg
    if ($LASTEXITCODE -ne 0) {
        Write-Log "COMMIT FAILED (exit $LASTEXITCODE) - pre-commit guard or git error; nothing pushed"
    } elseif (Invoke-SafePullPush -Log { param($m) Write-Log $m } -What 'betting lines') {   # was a bare push (no pull) before 2026-10-14
        Write-Log 'pushed updated lines'
        if ($rNew) {   # this season's game logs for the players just added (this step ran first, before they existed)
            & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Repo 'scripts\postgame_stats.ps1') 2>&1 | Out-Null
            Write-Log ('postgame stats again for the added players: exit ' + $LASTEXITCODE)
        }
    }
}
Exit-RepoTurn   # the export + Sim Lab deploy below never touch git (no-op when nested in sim proj)

# Draft-helper extension data (players.json x3 + sim packs) from the fresh
# betting lines + d.js + Jack's live Firestore boards. Extension dirs are
# git-excluded from main, so this never touches the commit above.
# Non-fatal: a failure just leaves the previous export on disk.
$out = & $Python 'export_sleeper_extension_data.py' 2>&1 | Out-String
Write-Log $out
if ($LASTEXITCODE -ne 0) { Write-Log "extension export FAILED (exit $LASTEXITCODE) - helpers keep previous data" }

# Sim Lab refresh + deploy (non-fatal; the bat logs REFRESH/DEPLOY FAILED
# itself). Runs after the commit above so the mirror carries this run's data.
& 'E:\MyFantasyFootball\sim_lab\update_simlab.bat' 2>&1 | Out-Null
Write-Log ('sim lab refresh: exit ' + $LASTEXITCODE + ' (details in sim_lab\last_refresh.log)')

# Trim log to last 400 lines.
$lines = Get-Content $Log
if ($lines.Count -gt 400) { $lines | Select-Object -Last 400 | Set-Content -Path $Log -Encoding utf8 }
Write-Log '=== done ==='
