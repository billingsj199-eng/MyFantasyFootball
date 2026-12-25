#!/bin/bash
# Mac twin of update_simlab.bat (Jack 11-27): Sim Lab refresh + deploy, step for step. Keep the two in step.
# The PCs run the .bat; the MacBook runs this (mac/jobs "sim-lab-daily", and tuesday_stats.ps1 / daily_betting_pull.ps1
# call it when $IsMacOS). Log: E:\MyFantasyFootball\sim_lab\last_refresh.log
E="${MFF_E:-$HOME/JackE}"; export PATH="$HOME/.mff/bin:/opt/homebrew/bin:$PATH"
LOG="$E/MyFantasyFootball/sim_lab/last_refresh.log"
export NODE_OPTIONS="--max-old-space-size=8192 ${NODE_OPTIONS:-}"
echo "===== Sim Lab refresh $(date '+%a %m/%d/%Y %H:%M:%S') (Mac) =====" > "$LOG"
cd "$E/MyFantasyFootball/sim_lab" || exit 1
python refresh_data.py >> "$LOG" 2>&1 || { echo "REFRESH FAILED - skipping deploy" >> "$LOG"; exit 1; }
python pull_pace_tracker.py >> "$LOG" 2>&1 || echo "PACE PULL FAILED - continuing" >> "$LOG"
python build_own_totals.py --quiet >> "$LOG" 2>&1 || echo "OWN TOTALS REBUILD FAILED - continuing" >> "$LOG"
node export_notes.js >> "$LOG" 2>&1 || echo "NOTES EXPORT FAILED - continuing" >> "$LOG"
cd "$E/MyFantasyFootball" || exit 1
# 12-24, only here: far more than normal in that folder = the main PC sends it (never 100 GB over a hotspot). The new numbers sync anyway.
if python "$E/MyFantasyFootball/mac/site_check.py" simlab >> "$LOG" 2>&1; then
  firebase deploy --only hosting:simlab --project jackb933-website >> "$LOG" 2>&1 || { echo "DEPLOY FAILED" >> "$LOG"; exit 1; }
fi
echo "===== done $(date '+%a %m/%d/%Y %H:%M:%S') =====" >> "$LOG"
