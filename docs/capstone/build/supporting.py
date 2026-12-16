"""Build Supporting_Artifacts_<Name>.pdf from the capstone docs and screenshots.

Usage:  python3 docs/capstone/build/supporting.py "Your Name" [live-link]
Needs pandoc and Playwright (Chromium). Writes docs/capstone/out/.
"""
import base64, html, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]          # docs/capstone
SHOTS = ROOT.parent / "screenshots"
OUT = ROOT / "out"
NAME = sys.argv[1] if len(sys.argv) > 1 else "YourName"
LINK = sys.argv[2] if len(sys.argv) > 2 else "[FILL: live link]"


def section(md_file, heading):
    """Markdown of one '## heading' section (without the heading line)."""
    text = (ROOT / md_file).read_text()
    m = re.search(rf"^## {re.escape(heading)}[^\n]*\n(.*?)(?=^## |\Z)", text, re.S | re.M)
    if not m:
        raise SystemExit(f"Section not found: {md_file} / {heading}")
    return m.group(1)


def md(text):
    return subprocess.run(["pandoc", "-f", "gfm", "-t", "html"], input=text,
                          capture_output=True, text=True, check=True).stdout


def img(name, cls="shot"):
    data = base64.b64encode((SHOTS / name).read_bytes()).decode()
    return f'<img class="{cls}" src="data:image/png;base64,{data}" alt="{html.escape(name)}">'


EVIDENCE = ROOT / "evidence"   # gitignored: put your own screenshots here


def slot(fname, label):
    """Your screenshot from docs/capstone/evidence/<fname> if present, else a placeholder."""
    f = EVIDENCE / fname
    if f.exists():
        mime = "jpeg" if f.suffix.lower() in (".jpg", ".jpeg") else "png"
        data = base64.b64encode(f.read_bytes()).decode()
        return f'<img class="evidence" src="data:image/{mime};base64,{data}" alt="{html.escape(label)}">'
    return f'<div class="placeholder">[FILL: {html.escape(label)}]<br><small>save it as docs/capstone/evidence/{fname}</small></div>'


def fill(s):
    return re.sub(r"\[FILL[^\]]*\]", lambda m: f'<span class="fill">{html.escape(m.group(0))}</span>', s)


# 1. Interview log: 30 rows, the first 9 from research
LOG = [
    ("P01", "Benazir", "Payer (organiser)", "Friends & family, 7–10, monthly outings",
     "Close friends pay in 2–3 days; an occasional member never paid in a year, and she stopped asking"),
    ("P02", "Mahima", "Payer on a trip", "Delhi–Mussoorie trip, 4–5 friends",
     "Asking was fine twice, irritating by the third time; splits only among those who took part"),
    ("P03", "Akshit", "Payer (work) and owed (college)", "Colleagues on a client trip; college trip group",
     "A colleague needed repeated reminders; asking felt embarrassing; wants the app to keep reminding"),
    ("P04", "Yathin", "Owes (follower); paid once", "Weekend friend group",
     "A payer-pressed reminder feels pushy; pays from the UPI app's own button; several payers cause arguments"),
    ("P05", "[FILL]", "Payer (organiser)", "8–10 friends",
     "Chasing is more tiring than calculating; wants private automatic nudges, no public list"),
    ("P06", "[FILL]", "Owes", "Joins friends' outings",
     "Requests get buried in notifications; won't install another app; wants a direct pay link"),
    ("P07", "[FILL]", "Fairness-conscious", "Friends with different food/activity choices",
     "Dislikes equal splits; wants splits by who took part"),
    ("P08", "[FILL]", "Several payers", "Trip group of 5–6",
     "Expenses entered days later; wants one shared record not tied to one organiser"),
    ("P09", "[FILL]", "Privacy-conscious", "Small friend group",
     "Prefers one discreet reminder over several; no public talk of who owes"),
]
rows = "".join(
    f"<tr><td>{n}</td><td>{fill(html.escape(p))}</td><td>{t}</td><td>{g}</td><td>{fill(html.escape(i))}</td></tr>"
    for n, p, t, g, i in LOG)
rows += "".join(
    f'<tr><td>P{k:02d}</td><td class="fill">[FILL]</td><td class="fill">[FILL]</td><td class="fill">[FILL]</td><td class="fill">[FILL]</td></tr>'
    for k in range(len(LOG) + 1, 31))

# 4. Flow diagram (core loop) as HTML boxes
def box(t, cls=""):
    return f'<div class="node {cls}">{t}</div>'

ARROW = '<div class="arrow">→</div>'
flow = f'''
<div class="lane"><div class="lane-label">Payer</div>
{box("Pays the bill")}{ARROW}{box("Adds expense<br><small>type or scan receipt; review</small>")}{ARROW}{box("Picks who took part, who paid; equal / exact / several payers")}{ARROW}{box("Shares invite link")}</div>
<div class="down">↓</div>
<div class="lane"><div class="lane-label">Friend who owes</div>
{box("Opens link<br><small>sees who invited them, no amounts</small>")}{ARROW}{box("Verifies number with one code")}{ARROW}{box("Sees only their own share")}{ARROW}{box("Pay with UPI<br><small>any UPI app, amount filled in</small>")}{ARROW}{box("Taps “I have paid” (full or part)")}</div>
<div class="down">↓</div>
<div class="lane"><div class="lane-label">Payer</div>
{box("Gets “Did you receive it?”")}{ARROW}{box("Confirms received", "good")}{ARROW}{box("Settled: counts in settlement rate", "good")}<div class="or">or</div>{box("Not received → reminders resume", "warn")}</div>
<div class="branch"><b>If nothing is paid:</b> {box("Day 3: gentle private reminder")}{ARROW}{box("Day 5: still pending")}{ARROW}{box("Day 7: final reminder, then stop")}</div>
<div class="branch"><b>Habit loop:</b> {box("Next outing")}{ARROW}{box("Log in the same group")}{ARROW}{box("Friends pay without being asked")}{ARROW}{box("Group trusts it")}{ARROW}{box("Next outing")}</div>
'''

# 5. Annotated screens
SCREENS = [
    ("6-add-expense.png", "Add expense (payer)", [
        "Amount, what it was for, and the date it happened",
        "Who paid: one person or several payers",
        "Who took part, and how to split: equal or exact amounts"]),
    ("7-receipt-scan-review.png", "Receipt scan, reviewed", [
        "AI reads the photo into a draft: amount, merchant, date",
        "Every field is editable; nothing is saved until the person reviews",
        "AI never chooses who took part or how to split"]),
    ("1-guest-invite-preview.png", "Invite preview (friend)", [
        "Shows who invited them and the group name",
        "No amounts before the number is verified",
        "One step to verify; no password, no app install"]),
    ("2-guest-private-balance.png", "Private balance (friend)", [
        "Only their own share and who it's owed to",
        "No other members' debts: never a public list",
        "One main action: Pay with UPI"]),
    ("3-pay-with-upi.png", "Pay with UPI", [
        "Opens any UPI app with payee and exact amount",
        "Copy-UPI-ID fallback if the app doesn't open",
        "Evenly never holds money"]),
    ("4-reported-awaiting-confirmation.png", "“I have paid” reported", [
        "Full or part payment",
        "Reminders pause while waiting",
        "Not settled until the payer confirms"]),
    ("5-creditor-confirms.png", "Payer confirms", [
        "Only the person who was paid can confirm",
        "“Not received” resumes reminders, without catching up",
        "This is what the settlement rate counts"]),
    ("push-settings.png", "Phone notifications", [
        "Free web push, no app install",
        "Carries the private reminders on days 3, 5 and 7"]),
]
cards = "".join(
    f'<figure class="card">{img(f)}<figcaption><b>{i}. {t}</b><ol>{"".join(f"<li>{html.escape(n)}</li>" for n in notes)}</ol></figcaption></figure>'
    for i, (f, t, notes) in enumerate(SCREENS, 1))

CSS = """
@page { size: A4; margin: 14mm 12mm; }
body { font: 10.5pt/1.45 -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #1b1b1b; }
h1 { font-size: 24pt; margin: 0 0 4px; } h2 { font-size: 15pt; border-bottom: 2px solid #0f766e; padding-bottom: 3px; margin-top: 0; }
h3 { font-size: 11.5pt; margin: 14px 0 4px; }
.page { page-break-after: always; } .page:last-child { page-break-after: auto; }
table { border-collapse: collapse; width: 100%; font-size: 8.6pt; margin: 6px 0 10px; }
th, td { border: 1px solid #d4d4d4; padding: 3px 5px; vertical-align: top; text-align: left; }
th { background: #f0fdfa; }
tr { page-break-inside: avoid; }
.fill { background: #fef3c7; color: #92400e; }
.muted { color: #555; font-size: 9pt; }
.cover { display: flex; flex-direction: column; justify-content: center; height: 250mm; }
.toc li { margin: 4px 0; }
.placeholder { flex-direction: column; border: 2px dashed #d97706; background: #fffbeb; height: 62mm; margin: 8px 0; display: flex; align-items: center; justify-content: center; color: #92400e; text-align: center; padding: 8px; }
.lane, .branch { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin: 4px 0; }
.lane-label { width: 100%; font-weight: 700; color: #0f766e; font-size: 9pt; }
.node { border: 1.5px solid #0f766e; border-radius: 8px; padding: 5px 7px; font-size: 8.6pt; background: #f0fdfa; max-width: 34mm; text-align: center; }
.node small { color: #555; } .node.good { background: #dcfce7; border-color: #15803d; } .node.warn { background: #fef2f2; border-color: #b91c1c; }
.arrow { color: #0f766e; font-weight: 700; } .down { color: #0f766e; font-weight: 700; margin-left: 20px; } .or { font-size: 8.5pt; color: #555; }
.branch { border-top: 1px dashed #ccc; padding-top: 6px; margin-top: 8px; font-size: 9pt; }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.card { margin: 0; page-break-inside: avoid; } .card .shot { width: 100%; border: 1px solid #ddd; border-radius: 6px; max-height: 85mm; object-fit: cover; object-position: top; }
.card figcaption { font-size: 8pt; } .card ol { margin: 2px 0 0 14px; padding: 0; }
.evidence { display: block; max-width: 100%; max-height: 75mm; margin: 8px auto; border: 1px solid #ddd; }
pre, code { font-size: 8pt; }
"""

page = lambda body: f'<section class="page">{body}</section>'

doc = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>Supporting artifacts: Evenly</title><style>{CSS}</style></head><body>
{page(f'''<div class="cover"><h1>Evenly: supporting artifacts</h1>
<p style="font-size:13pt">Keeping money between friends settled</p>
<p>{html.escape(NAME)} · Product capstone · Live product: {fill(html.escape(LINK))}</p>
<ol class="toc"><li>Interview log (30 users)</li><li>Screenshots from user conversations</li><li>Competitor analysis</li>
<li>UX flow diagram and journey maps</li><li>Prototype link and annotated screens</li><li>North Star, OKRs, prioritisation, dashboards and raw research notes</li></ol>
<p class="muted">Highlighted <span class="fill">[FILL]</span> marks are still to be completed with real data. Nothing here is invented.</p></div>''')}

{page(f'''<h2>1. Interview log</h2>
<p class="muted">P01–P04 are recorded transcripts; P05–P09 are interview notes. Type = the person's role in the outing they described.</p>
<table><tr><th>#</th><th>Name</th><th>Type</th><th>Group</th><th>Key insight</th></tr>{rows}</table>''')}

{page('''<h2>2. Screenshots from user conversations</h2>
<p class="muted">Add 2–3 screenshots of calls or chats, with the person's permission. Blur phone numbers and anything private.</p>
''' + slot('conversation-1.png', 'screenshot 1, e.g. the call with Benazir (P01)') + '''
''' + slot('conversation-2.png', 'screenshot 2, e.g. the call with Akshit (P03)') + '''
''' + slot('conversation-3.png', 'screenshot 3, e.g. the call with Yathin (P04)') + '''''')}

{page('<h2>3. Competitor analysis</h2>' + fill(md(section('02-problem.md', 'Competitor analysis'))))}

{page('<h2>4. UX flow: from the bill to settled</h2>' + flow + '<h3>Journey maps</h3>' + md(section('04-flows-prd.md', 'Journey maps').replace('###', '####')))}

{page(f'''<h2>5. Prototype and annotated screens</h2>
<p><b>Prototype link (live product):</b> {fill(html.escape(LINK))} · <span class="fill">[FILL: demo group invite link for the mentor]</span></p>
<p class="muted">Evenly is deployed and working end to end, so every interaction below is real, not a mock-up.</p>
<div class="grid">{cards}</div>''')}

{page('<h2>6. North Star Metric and OKRs</h2>' + fill(md(section('06-metrics-feedback.md', 'North Star Metric'))) + '<h3>OKRs</h3>' + fill(md(section('06-metrics-feedback.md', 'OKRs'))))}

{page('<h2>6. Prioritisation (RICE)</h2>' + fill(md(section('03-scope.md', 'Prioritisation'))))}

{page('<h2>6. Metric dashboards (admin, live data)</h2><p class="muted">Take these from the live admin dashboard after marking your own and test accounts, so only real groups are counted.</p>'
      + slot('admin-scoreboard.png', 'screenshot of Admin → Scoreboard (live)')
      + slot('admin-funnel.png', 'screenshot of Admin → Funnel (live)')
      + slot('admin-outreach.png', 'screenshot of Admin → Outreach (live)'))}

{page('<h2>6. Raw research notes</h2>' + fill(md(section('01-research.md', 'Conversation summaries'))))}
</body></html>"""

OUT.mkdir(exist_ok=True)
safe = re.sub(r"\W+", "", NAME) or "YourName"
html_path = OUT / "supporting.html"
pdf_path = OUT / f"Supporting_Artifacts_{safe}.pdf"
html_path.write_text(doc)
subprocess.run(["node", "-e", f"""
const {{ chromium }} = require('playwright');
(async () => {{
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://{html_path}'); await p.pdf({{ path: '{pdf_path}', format: 'A4', printBackground: true, preferCSSPageSize: true }});
  await b.close();
}})();"""], check=True, cwd="/")
html_path.unlink()
print(pdf_path)
