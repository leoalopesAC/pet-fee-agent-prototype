"""Adds/refreshes the result tabs in the review workbook. Keeps every other tab (and Leo's comments) as is.
Usage: python3 scripts/xlsx_add_results.py results.json "../Pet fee demo - review.xlsx"
"""
import json, sys
from datetime import datetime
from openpyxl import load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import ColorScaleRule

data = json.load(open(sys.argv[1])); path = sys.argv[2]
wb = load_workbook(path)
F = "Arial"; NAVY = "1D2B45"
hdr_font = Font(name=F, bold=True, color="FFFFFF", size=10); hdr_fill = PatternFill("solid", fgColor=NAVY)
body = Font(name=F, size=10); bold = Font(name=F, size=10, bold=True); small = Font(name=F, size=9, italic=True)
green = PatternFill("solid", fgColor="D9F2E6"); red = PatternFill("solid", fgColor="FBE0E0")
thin = Side(style="thin", color="D0D5DD"); box = Border(left=thin, right=thin, top=thin, bottom=thin)
wrap = Alignment(wrap_text=True, vertical="top")

BASE = wb.sheetnames.index("Test scenarios") + 1 if "Test scenarios" in wb.sheetnames else len(wb.sheetnames)
def fresh(name, offset):
    if name in wb.sheetnames: del wb[name]
    base = wb.sheetnames.index("Test scenarios") + 1 if "Test scenarios" in wb.sheetnames else len(wb.sheetnames)
    return wb.create_sheet(name, base + offset)

def header(ws, row, cols, widths):
    for i, (c, w) in enumerate(zip(cols, widths), start=1):
        cell = ws.cell(row=row, column=i, value=c); cell.font = hdr_font; cell.fill = hdr_fill; cell.border = box
        cell.alignment = Alignment(wrap_text=True, vertical="center")
        ws.column_dimensions[cell.column_letter].width = w
    ws.row_dimensions[row].height = 42

label = {m["id"]: m["label"] for m in data["models"]}
lab = {m["id"]: m["lab"] for m in data["models"]}
date = lambda s: datetime.fromisoformat(s.replace("Z", "+00:00")).strftime("%b %d, %H:%M") if s else ""

# ---------- Model comparison ----------
mc = fresh("Model comparison", 0)
mc["A1"] = f"Model comparison: same {len(data['cases'])} test cases, same prompts, same judge"; mc["A1"].font = Font(name=F, size=12, bold=True, color=NAVY)
mc["A2"] = "Measured, not estimated: cost is what OpenRouter charged for the agent's calls (the judge's cost is separate). Latest full run per model."; mc["A2"].font = small
cols = ["Model", "Lab", "Passed", "Pass rate", "Right decision", "Right fee", "Fee cases", "Broke a 'must not'", "Tone (1-5)", "Errors", "Cost of the test run ($)", "Cost per 1,000 messages ($)", "Cost per correct answer ($)", "Avg response time (s)", "Prompt", "Run"]
header(mc, 4, cols, [22, 11, 9, 9, 10, 8, 8, 10, 8, 7, 12, 12, 12, 11, 8, 14])
rows = sorted(data["latest"], key=lambda r: -r["passed"])
first = 5
for k, r in enumerate(rows):
    i = first + k
    vals = [label.get(r["model"], r["model"]), lab.get(r["model"], ""), r["passed"], None, r["decisionOk"], r["feeOk"], r["feeCases"], None, r["avgTone"], r["errors"], r["costUsd"], None, None, r["avgLatencyMs"] / 1000, r["promptVersion"], date(r["finishedAt"])]
    for c, v in enumerate(vals, start=1):
        cell = mc.cell(row=i, column=c, value=v); cell.font = body; cell.border = box
    mc.cell(row=i, column=4, value=f"=C{i}/{r['cases']}").number_format = "0%"
    mc.cell(row=i, column=8, value=f"={r['cases']}-{r['mustNotOk']}").number_format = "0"
    mc.cell(row=i, column=9).number_format = "0.0"
    mc.cell(row=i, column=11).number_format = "$#,##0.0000"
    mc.cell(row=i, column=12, value=f"=K{i}/{r['cases']}*1000").number_format = "$#,##0.00"
    mc.cell(row=i, column=13, value=f"=IF(C{i}>0,K{i}/C{i},0)").number_format = "$#,##0.00000"
    mc.cell(row=i, column=14).number_format = "0.0"
    for c in (4, 8, 12, 13): mc.cell(row=i, column=c).font = body; mc.cell(row=i, column=c).border = box
last = first + len(rows) - 1
if rows:
    mc.conditional_formatting.add(f"D{first}:D{last}", ColorScaleRule(start_type="min", start_color="FBE0E0", end_type="max", end_color="D9F2E6"))
    mc.conditional_formatting.add(f"L{first}:L{last}", ColorScaleRule(start_type="min", start_color="D9F2E6", end_type="max", end_color="FBE0E0"))
n = last + 2
notes = [
    "How to read it: 'Passed' needs all of: right route, right decision, right fee (when there is one), and no 'must not' broken.",
    "Prices and decisions come from code, so a wrong fee means the AI misread the message (e.g. wrong number of pets), never that it made up a price.",
    "Cost per 1,000 messages = measured cost of the 40 cases, scaled. Real messages may be longer or shorter.",
]
for k, t in enumerate(notes): mc.cell(row=n + k, column=1, value=t).font = small
mc.freeze_panes = "B5"

# ---------- Results by case ----------
rc = fresh("Results by case", 1)
models = [r["model"] for r in rows]
cols = ["#", "Category", "Client", "Guest message", "Expected"] + [label.get(m, m) for m in models]
header(rc, 1, cols, [5, 13, 8, 46, 16] + [17] * len(models))
by = {(x["testRunId"], x["caseId"]): x for x in data["results"]}
runid = {r["model"]: r["id"] for r in rows}
for k, c in enumerate(data["cases"]):
    i = k + 2
    exp = c["expectedDecision"] + (f" ${c['expectedFee']}" if c["expectedFee"] is not None else "")
    for col, v in enumerate([c["id"], c["category"], c["clientId"], c["message"], exp], start=1):
        cell = rc.cell(row=i, column=col, value=v); cell.font = body; cell.border = box; cell.alignment = wrap
    for j, m in enumerate(models):
        x = by.get((runid[m], c["id"]))
        cell = rc.cell(row=i, column=6 + j); cell.border = box; cell.alignment = wrap; cell.font = body
        if not x: continue
        if x["passed"]:
            cell.value = "Pass"; cell.fill = green
        else:
            got = (x["actualDecision"] or "error") + (f" ${x['actualFee']}" if x["actualFee"] is not None else "")
            why = [] if x["decisionOk"] else [f"got {got}"]
            if x["feeOk"] is False and x["decisionOk"]: why.append("fee not in reply" if x["actualFee"] == c["expectedFee"] else f"fee ${x['actualFee']}")
            if not x["mustNotOk"]: why.append("broke a must-not")
            cell.value = "Fail: " + ", ".join(why or ["see details"]); cell.fill = red
s = len(data["cases"]) + 3
rc.cell(row=s, column=4, value="Passed").font = bold
for j in range(len(models)):
    col = rc.cell(row=1, column=6 + j).column_letter
    rc.cell(row=s, column=6 + j, value=f'=COUNTIF({col}2:{col}{s-2},"Pass")').font = bold
rc.freeze_panes = "F2"

# ---------- Replies (details) ----------
rp = fresh("Replies", 2)
cols = ["#", "Model", "Pass", "Expected", "Got", "Guest message", "Reply sent", "Judge's note", "Tone"]
header(rp, 1, cols, [5, 18, 6, 16, 16, 40, 60, 40, 6])
i = 2
for c in data["cases"]:
    for m in models:
        x = by.get((runid[m], c["id"]))
        if not x: continue
        exp = c["expectedDecision"] + (f" ${c['expectedFee']}" if c["expectedFee"] is not None else "")
        got = (x["actualDecision"] or "error") + (f" ${x['actualFee']}" if x["actualFee"] is not None else "")
        for col, v in enumerate([c["id"], label.get(m, m), "Pass" if x["passed"] else "Fail", exp, got, c["message"], x["reply"], x["judgeNote"], x["tone"]], start=1):
            cell = rp.cell(row=i, column=col, value=v); cell.font = body; cell.border = box; cell.alignment = wrap
        rp.cell(row=i, column=3).fill = green if x["passed"] else red
        i += 1
rp.freeze_panes = "C2"; rp.auto_filter.ref = f"A1:I{i-1}"

# ---------- Run history ----------
rh = fresh("Run history", 3)
rh["A1"] = "Run history: every full run of the test cases, oldest first. This is how we got to the current result."; rh["A1"].font = Font(name=F, size=12, bold=True, color=NAVY)
cols = ["When", "What changed", "Prompt", "Prompt change", "Model", "Cases", "Passed", "Pass rate", "Cost of the run ($)", "Cost per 1,000 messages ($)"]
header(rh, 3, cols, [14, 30, 8, 46, 22, 7, 8, 9, 12, 12])
for k, r in enumerate(data["history"]):
    i = k + 4
    for col, v in enumerate([date(r["finishedAt"]), r["label"], r["promptVersion"], data["changelog"].get(r["promptVersion"], ""), label.get(r["model"], r["model"]), r["cases"], r["passed"], None, r["costUsd"], None], start=1):
        cell = rh.cell(row=i, column=col, value=v); cell.font = body; cell.border = box; cell.alignment = wrap
    rh.cell(row=i, column=8, value=f"=G{i}/F{i}").number_format = "0%"
    rh.cell(row=i, column=9).number_format = "$#,##0.0000"
    rh.cell(row=i, column=10, value=f"=I{i}/F{i}*1000").number_format = "$#,##0.00"
    for col in (8, 10): rh.cell(row=i, column=col).font = body; rh.cell(row=i, column=col).border = box
rh.freeze_panes = "A4"

rm = wb["Read me"]
for row in rm.iter_rows(min_row=1):
    if row[0].value == "Tabs added later":
        row[0].value = "Result tabs"; row[1].value = "Model comparison, Results by case, Replies and Run history come from the real test runs (refreshed by scripts/xlsx_add_results.py)."
wb.save(path); print("updated", path, wb.sheetnames)
