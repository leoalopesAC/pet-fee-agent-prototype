"""Updates the 'Test scenarios' tab from src/evals/cases.json in place. Leaves 'Leo's comments' and other tabs alone.
Usage: python3 scripts/xlsx_sync_cases.py src/evals/cases.json "../Pet fee demo - review.xlsx" "note about the change"
"""
import json, sys
from openpyxl import load_workbook
from openpyxl.styles import PatternFill
from openpyxl.comments import Comment
cases = {c["id"]: c for c in json.load(open(sys.argv[1]))}
wb = load_workbook(sys.argv[2]); ws = wb["Test scenarios"]; note = sys.argv[3] if len(sys.argv) > 3 else "Updated"
changed = []
for row in ws.iter_rows(min_row=2):
    cid = row[0].value
    if cid not in cases: continue
    c = cases[cid]
    for col, key in ((4, "message"), (10, "mustNot")):
        new = c[key] or ""
        if (row[col].value or "") != new:
            row[col].value = new
            row[col].fill = PatternFill("solid", fgColor="E3F2FD")
            row[col].comment = Comment(note, "Claude")
            changed.append(cid)
wb.save(sys.argv[2]); print("changed cases:", sorted(set(changed)))
