#!/usr/bin/env python3
"""Phone push when a sim update was skipped (2026-12-16: the 5:40 PM skip only showed as a PC pop-up).
Same ntfy route as check_export.py. At most one push every 3 hours. Usage: push_skip.py "<files>" [--dry]"""
import os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
STATE = r"E:\MyFantasyFootball\_alerts\sim_skip_push.txt"
files = sys.argv[1] if len(sys.argv) > 1 else "site files"
dry = "--dry" in sys.argv
try: last = float(open(STATE).read())
except Exception: last = 0
if time.time() - last < 3 * 3600 and not dry: print("pushed under 3 h ago - skipped"); sys.exit(0)
body = f"Unsaved changes are blocking it: {files}. Commit them and the next update will run. The site keeps the older sim numbers until then."
if dry: print("Sim update skipped\n" + body); sys.exit(0)
sys.path.insert(0, r"E:\MyFantasyFootball\social_agent")
import signin_watch
signin_watch.push("Sim update skipped", body, prio="high")
open(STATE, "w").write(str(time.time())); print("pushed")
