"""Assemble the final capstone document.

Writes:
  notion/Evenly-Capstone-final.md      text to paste into Notion; screenshots marked with a 📷 line
  out/Supporting_Artifacts_Ananya_Verma.pdf   the same document with every screenshot in place, plus the RICE page

Screenshots come from docs/screenshots (app screens) and docs/capstone/evidence (yours; not committed).
Usage: python3 docs/capstone/build/final_doc.py
"""
import base64, html, pathlib, re, subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
NOTION, OUT, EVID, APP = ROOT / "notion", ROOT / "out", ROOT / "evidence", ROOT.parent / "screenshots"
LINK = "https://evenly-azure.vercel.app"


def read(name):
    return (NOTION / name).read_text()


def between(text, start, end=None):
    i = text.index(start)
    j = text.index(end, i) if end else len(text)
    return text[i:j].rstrip() + "\n"


r1 = read("1-research-and-interview-log.md")
r2 = read("2-okrs-metrics-raw-notes.md")
rice = read("4-features-and-prioritisation.md")

# Screenshot markers: caption -> image file
SHOT = {
    "Call log with an interviewee": EVID / "conversation-1-call-log.png",
    "Huddle with Benazir": EVID / "conversation-2-benazir-huddle.png",
    "Interviewees contacted (Jaish, Mahima, Akshat)": EVID / "conversation-3-contacts.png",
    "Google Meet with Yathin": EVID / "conversation-4-yathin-meet.png",
    "Add expense": APP / "6-add-expense.png",
    "Receipt scan, reviewed": APP / "7-receipt-scan-review-top.png",
    "Invite preview": APP / "1-guest-invite-preview.png",
    "Private balance": APP / "2-guest-private-balance.png",
    "Pay with UPI": APP / "3-pay-with-upi.png",
    "I have paid, waiting for the payer": APP / "4-reported-awaiting-confirmation.png",
    "Payer confirms": APP / "5-creditor-confirms.png",
    "Admin → Scoreboard": EVID / "admin-scoreboard.png",
    "Admin → Funnel": EVID / "admin-funnel.png",
    "Admin → Groups": EVID / "admin-groups.png",
    "Admin → Group health and week by week": EVID / "admin-health-weekly.png",
}
mark = lambda cap: f"📷 Screenshot: {cap}"

research = between(r1, "## Research goal").replace(
    "📷 [[FILL: screenshot of a call or chat with an interviewee, with their permission; blur phone numbers]]\n\n📷 [[FILL: second screenshot]]\n\n📷 [[FILL: third screenshot (optional)]]",
    "\n\n".join(mark(c) for c in ["Call log with an interviewee", "Huddle with Benazir", "Interviewees contacted (Jaish, Mahima, Akshat)", "Google Meet with Yathin"]),
)
assert "[[FILL" not in research
research = research.replace("## ", "### ").replace("#### ", "#### ")

screens = [
    ("Add expense", ["Amount, what it was for, and the date it happened", "Who paid: one person or several", "Who took part, and how to split: equal or exact amounts"]),
    ("Receipt scan, reviewed", ["AI reads the photo into a draft: amount, merchant, date", "Every field can be edited; nothing is saved until the person checks it", "The AI never decides who took part or how to split"]),
    ("Invite preview", ["Shows who invited them and the group", "No amounts until they verify their number", "One code; no app, no password"]),
    ("Private balance", ["Only their own share and who it's owed to", "Nobody else's debts are shown", "One main action: Pay with UPI"]),
    ("Pay with UPI", ["Opens any UPI app with the payee and amount filled in", "The amount can be changed to pay part of it now; Evenly tracks the rest", "Copy-UPI-ID fallback; Evenly never holds money"]),
    ("I have paid, waiting for the payer", ["Reminders pause while the payer checks", "Not settled until the payer confirms"]),
    ("Payer confirms", ["Only the person who was paid can confirm", "\u201CNot received\u201D starts the reminders again", "This confirmation is what the settlement rate counts"]),
]
ux = f"""## 2. Prototype and UX flow

**Prototype (live product):** {LINK}
It's the deployed app, not a mock-up, so every step below works end to end.

### The flow, from the bill to settled

1. **The payer logs the expense:** types it or scans the receipt, picks who took part and who paid, and splits it equally, by exact amounts, or across several payers.
2. **The payer shares the invite link** in the group's WhatsApp.
3. **The friend opens the link:** sees who invited them, but no amounts until they verify their number with a one-time code. No app, no password.
4. **The friend sees only their own share** and taps Pay with UPI. Any UPI app opens with the amount filled in; they can change it to pay part of it now.
5. **The friend taps "I have paid":** reminders pause.
6. **The payer confirms it arrived:** only now does it count as settled. If they say it didn't arrive, reminders start again.

**If nothing is paid:** private reminders on day 3, 5 and 7, then they stop.

### Annotated screens

""" + "\n".join(f"{mark(c)}\n\n" + "\n".join(f"- {n}" for n in notes) + "\n" for c, notes in screens)

nsm_okr = between(r2, "## North Star Metric", "## Metric dashboard").replace("## ", "### ")

metrics = f"""## 4. Metrics and dashboard

Numbers from Evenly's admin dashboard on 17 Dec 2026, with the two test groups ("Test" and "test 2") left out. The screenshots were taken before those groups were marked as test, so they show slightly higher numbers (for example 6 users onboarded instead of 5).

| Metric | Value | How it is measured |
|---|---|---|
| Users onboarded | 5 | Real people who joined a real group and are part of at least one shared expense, as a payer or as someone who owes. Each person counts once. |
| Repeat groups | 1 (The Trippers), of 3 real groups with a shared expense | Real groups with shared expenses entered on at least 2 different days (India time). |
| Settlement rate | Too early | Share of money owed (by value) that the person owed confirmed receiving within 7 days. It only counts expenses at least 7 days old, and the oldest is from 11 Dec. |
| Invited friends who joined | 4 of 6 | Friends invited to real groups who joined |
| Groups where a second person joined | 3 of 5 | Real groups where someone besides the creator joined |
| Phone notifications on | 0 of 5 | Onboarded people who allowed phone notifications |
| "I have paid" marked not received | 0% | Guardrail: disputes between friends |
| People who left a group | 0 | Guardrail: friction |
| Private reminders sent | 3 | At most 3 per amount owed (days 3, 5, 7) |

**By group:** "<3" is fully settled. The Trippers came back on a second day and have ₹966 still open. In Doomsday, ₹3,200 is waiting because the friend never joined.

**Biggest drop:** getting a second person to join (3 of 5 real groups did).

{mark("Admin → Scoreboard")}

{mark("Admin → Funnel")}

{mark("Admin → Groups")}

{mark("Admin → Group health and week by week")}

## 5. Acquisition log

Every group approached to try Evenly, how they were reached, and how far each got. Exported from Admin → Outreach.

[[FILL: paste the table from the Outreach CSV]]
"""

raw = between(r2, "## Raw research notes").replace("## Raw research notes", "## 6. Raw research notes")

head = "# Evenly: Capstone\n\n**Ananya Verma** · AI-First Product Management · December 2026 · Live: " + LINK + "\n\n"
md_doc = head + "## 1. Research and interview log\n\n" + research + "\n" + ux + "\n## 3. North Star and OKRs\n\n" + nsm_okr + "\n" + metrics + "\n" + raw
(NOTION / "Evenly-Capstone-final.md").write_text(md_doc)

# ---------- PDF: same text, screenshots in place, RICE added as its own section ----------
rice_pdf = "## Features and prioritisation (RICE)\n\n" + between(rice, "## How I chose what to build").replace("## ", "### ")
pdf_md = md_doc.replace("## 3. North Star and OKRs", rice_pdf + "\n## 3. North Star and OKRs")


def screen_card(cap, notes):
    data = base64.b64encode(SHOT[cap].read_bytes()).decode()
    items = "".join(f"<li>{html.escape(n)}</li>" for n in notes)
    return f'<div class="scard"><img src="data:image/png;base64,{data}" alt="{html.escape(cap)}"><div><b>{html.escape(cap)}</b><ul>{items}</ul></div></div>'


start = pdf_md.index("### Annotated screens")
end = pdf_md.index("## Features and prioritisation")
pdf_md = pdf_md[:start] + "### Annotated screens\n\n" + '<div class="sgrid">' + "".join(screen_card(c, n) for c, n in screens) + "</div>\n\n" + pdf_md[end:]


def img_tag(path, cap, cls):
    data = base64.b64encode(path.read_bytes()).decode()
    return f'<figure class="{cls}"><img src="data:image/png;base64,{data}" alt="{html.escape(cap)}"><figcaption>{html.escape(cap)}</figcaption></figure>'


body = subprocess.run(["pandoc", "-f", "gfm", "-t", "html"], input=pdf_md, capture_output=True, text=True, check=True).stdout


def swap(m):
    cap = html.unescape(m.group(1)).strip()
    p = SHOT[cap]
    cls = "phone" if p.parent == APP or "conversation-1" in p.name or "conversation-4" in p.name else ("wide" if "admin" in p.name else "mid")
    return img_tag(p, cap, cls)


body = re.sub(r"<p>📷 Screenshot: (.*?)</p>", swap, body)
body = body.replace("[[FILL: paste the table from the Outreach CSV]]", '<span class="fill">[[FILL: paste the table from the Outreach CSV]]</span>')
CSS = """
@page { size: A4; margin: 15mm 14mm; }
body { font: 10.5pt/1.5 Calibri, Carlito, Arial, sans-serif; color: #17302D; }
h1 { font-family: Cambria, Caladea, serif; font-size: 24pt; margin: 0 0 4px; color: #0B3B37; }
h2 { font-family: Cambria, Caladea, serif; font-size: 16pt; color: #0B3B37; border-bottom: 2px solid #0F766E; padding-bottom: 3px; margin-top: 26px; page-break-after: avoid; }
h3 { font-size: 12.5pt; color: #0F766E; margin: 16px 0 4px; page-break-after: avoid; }
h4 { font-size: 11pt; margin: 12px 0 4px; }
table { border-collapse: collapse; width: 100%; font-size: 9pt; margin: 6px 0 12px; }
th, td { border: 1px solid #C9E4DD; padding: 4px 6px; vertical-align: top; text-align: left; }
th { background: #EAF5F2; } tr { page-break-inside: avoid; }
blockquote { margin: 6px 0; padding: 2px 12px; background: #EAF5F2; border-radius: 6px; font-style: italic; }
figure { page-break-inside: avoid; margin: 8px 0; } figcaption { font-size: 8.5pt; color: #5B6B69; }
figure img { border: 1px solid #ddd; border-radius: 4px; }
figure.phone { display: inline-block; width: 31%; vertical-align: top; margin-right: 1.5%; } figure.phone img { width: 100%; max-height: 120mm; object-fit: cover; object-position: top; }
figure.mid img { max-width: 100%; max-height: 70mm; } figure.wide img { width: 100%; }
.fill { background: #fef3c7; color: #92400e; }
.sgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.scard { display: flex; gap: 10px; page-break-inside: avoid; background: #EAF5F2; border-radius: 8px; padding: 8px; font-size: 9pt; }
.scard img { width: 42%; height: 62mm; object-fit: cover; object-position: top; border: 1px solid #ddd; border-radius: 4px; }
.scard ul { margin: 4px 0 0 14px; padding: 0; }
"""
OUT.mkdir(exist_ok=True)
h = OUT / "final.html"
h.write_text(f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>Evenly: Capstone, Ananya Verma</title><style>{CSS}</style></head><body>{body}</body></html>')
pdf = OUT / "Supporting_Artifacts_Ananya_Verma.pdf"
subprocess.run(["node", "-e", f"""const {{ chromium }} = require('playwright');
(async () => {{ const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://{h}'); await p.pdf({{ path: '{pdf}', format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8px;color:#5B6B69;width:100%;padding:0 14mm;display:flex;justify-content:space-between"><span>Evenly · Ananya Verma</span><span class="pageNumber"></span></div>' }});
  await b.close(); }})();"""], check=True, cwd="/")
h.unlink()
print(NOTION / "Evenly-Capstone-final.md")
print(pdf)
