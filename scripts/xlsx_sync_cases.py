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
# Append cases that are not in the sheet yet (copies row 2's styles and fee formula).
import copy, re
present = {r[0].value for r in ws.iter_rows(min_row=2) if isinstance(r[0].value, int)}
last = max(r[0].row for r in ws.iter_rows(min_row=2) if isinstance(r[0].value, int))
added = []
for cid in sorted(set(cases) - present):
    c = cases[cid]; ws.insert_rows(last + 1); last += 1; r = last
    pets = None; species = ""
    vals = [cid, c["category"], c["clientId"], c["nights"], c["message"], c.get("pets"), c.get("species", ""), c["expectedRoute"], c["expectedDecision"], None, c["mustNot"] or "", c["why"], None]
    for col, v in enumerate(vals, start=1):
        cell = ws.cell(row=r, column=col, value=v); src = ws.cell(row=2, column=col)
        cell._style = copy.copy(src._style)
    f = ws.cell(row=2, column=10).value
    ws.cell(row=r, column=10, value=re.sub(r"(\$?[A-Z]+)2\b", lambda m: m.group(1) + str(r), f))
    for col in (5, 12): ws.cell(row=r, column=col).fill = PatternFill("solid", fgColor="E3F2FD")
    ws.cell(row=r, column=5).comment = Comment(note, "Claude")
    added.append(cid)
# summary formulas below the table: stretch their ranges to the new last row
for row in ws.iter_rows(min_row=last + 1):
    for cell in row:
        if isinstance(cell.value, str) and cell.value.startswith("="):
            cell.value = re.sub(r"([A-Z])2:([A-Z])[0-9]+", lambda m: f"{m.group(1)}2:{m.group(2)}{last}", cell.value)
# keep the filter and validations covering the new rows
ws.auto_filter.ref = f"A1:M{last}"
for dv in ws.data_validations.dataValidation:
    rng = str(dv.sqref).split(":")
    if len(rng) == 2: dv.sqref = __import__("openpyxl").worksheet.cell_range.MultiCellRange(f"{rng[0]}:{re.sub(r'[0-9]+$', str(last), rng[1])}")
wb.save(sys.argv[2]); print("changed cases:", sorted(set(changed)), "added:", added)
