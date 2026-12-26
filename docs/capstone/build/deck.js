const pptxgen = require("pptxgenjs");
// Build: NODE_PATH=<dir with pptxgenjs>/node_modules node docs/capstone/build/deck.js out.pptx
// The theme step needs the pptx skill's apply_theme.js (path in APPLY_THEME); without it the deck uses Office's default colours.
let applyTheme = async () => {};
try { applyTheme = require(process.env.APPLY_THEME).applyTheme; } catch { console.warn("APPLY_THEME not set: theme colours not applied"); }

const OUT = process.argv[2] || "deck.pptx";
const SHOTS = require("path").resolve(__dirname, "../../screenshots") + "/";

const THEME = {
  name: "Evenly",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "17302D", lt1: "FFFFFF", dk2: "0B3B37", lt2: "EAF5F2",
    accent1: "0F766E", accent2: "E8604C", accent3: "F2B33D", accent4: "7FB8A9",
    accent5: "5B6B69", accent6: "C9E4DD", hlink: "0F766E", folHlink: "5B6B69",
  },
};
const HEX = THEME.colors;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.author = "Ananya Verma";
pres.title = "Evenly: Product Capstone";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// ---------- layouts ----------
pres.defineSlideMaster({
  title: "DARK",
  background: { color: HEX.dk2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.0, w: 11.7, h: 1.5, fontSize: 54, bold: true, color: C.background1, fontFace: THEME.headFontFace, valign: "bottom", align: "left", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.75, w: 11.7, h: 2.6, fontSize: 22, color: C.accent6, valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: HEX.lt1 },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.4, w: 12.1, h: 0.85, fontSize: 32, bold: true, color: C.text2, fontFace: THEME.headFontFace, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "Evenly · Ananya Verma", options: { x: 0.6, y: 7.0, w: 6, h: 0.3, fontSize: 10, color: C.accent5, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: HEX.accent5, align: "right" },
});

// ---------- helpers ----------
let n = 0;
const T = (opts) => Object.assign({ isTextBox: true, margin: 0, valign: "top", fontSize: 15, color: C.text1 }, opts);
function card(s, x, y, w, h, fill = C.background2, name) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { type: "none" }, objectName: name || `card-${++n}` });
}
function dot(s, x, y, label, fill = C.accent1, d = 0.5) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: "none" }, objectName: `dot-${++n}` });
  s.addText(String(label), T({ x, y, w: d, h: d, align: "center", valign: "middle", fontSize: d > 0.45 ? 18 : 13, bold: true, color: C.background1, objectName: `dotlabel-${n}` }));
}
function quote(s, x, y, w, text, who, size = 20) {
  s.addText([
    { text: "\u201C" + text + "\u201D", options: { italic: true, fontSize: size, color: C.text2, fontFace: THEME.headFontFace, breakLine: true } },
    { text: who, options: { fontSize: 13, color: C.accent5, paraSpaceBefore: 8 } },
  ], T({ x, y, w, h: 2.8, objectName: `quote-${++n}` }));
}
// Horizontal bar chart drawn with plain shapes, so it shows in every app (Google Slides, Keynote, PowerPoint mobile).
function hbar(s, { x, y, w, h, labelW, items, title, fontSize = 12, valueSize = 12, gap = 0.38 }) {
  const name = `hbar-${++n}`;
  s.addText(title, T({ x: x + labelW - 1.2, y, w: w - labelW + 1.2, h: 0.35, fontSize: 13, color: C.accent5, align: "center", objectName: `${name}-title` }));
  const top = y + 0.5, rowH = (h - 0.5) / items.length, barH = rowH * (1 - gap);
  const x0 = x + labelW + 0.12, maxW = w - labelW - 0.75, max = Math.max(...items.map((i) => i[1]));
  s.addShape(pres.shapes.LINE, { x: x0, y: top, w: 0, h: rowH * items.length, line: { color: HEX.accent5, width: 0.75 }, objectName: `${name}-axis` });
  items.forEach(([label, value, color], i) => {
    const cy = top + i * rowH, by = cy + (rowH - barH) / 2, bw = Math.max(0.03, (maxW * value) / max);
    s.addText(label, T({ x, y: cy, w: labelW, h: rowH, align: "right", valign: "middle", fontSize, objectName: `${name}-l-${i}` }));
    s.addShape(pres.shapes.RECTANGLE, { x: x0, y: by, w: bw, h: barH, fill: { color: color || C.accent1 }, line: { type: "none" }, objectName: `${name}-b-${i}` });
    s.addText(String(value), T({ x: x0 + bw + 0.08, y: cy, w: 0.7, h: rowH, valign: "middle", fontSize: valueSize, objectName: `${name}-v-${i}` }));
  });
}
const content = (section, title) => {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  return s;
};
const dark = (section, title, body) => {
  const s = pres.addSlide({ masterName: "DARK", sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  if (body) s.addText(body, { placeholder: "body" });
  return s;
};

// ================= SLIDES =================

// 1. Title
pres.addSection({ title: "Opening" });
{
  const s = dark("Opening", "Evenly");
  s.addText([
    { text: "So nobody has to ask a friend for money twice", options: { fontSize: 26, color: C.background1, breakLine: true } },
    { text: "Ananya Verma · AI-First Product Management capstone · December 2026", options: { fontSize: 16, color: C.accent6, paraSpaceBefore: 18, breakLine: true } },
    { text: "Live: evenly-azure.vercel.app", options: { fontSize: 16, color: C.accent3, paraSpaceBefore: 6 } },
  ], { placeholder: "body" });
  s.addNotes(`Hi, I'm Ananya. For my capstone I built Evenly. It's a small web app for a very ordinary problem: you pay for your friends, and then you have to ask them for the money. Sometimes more than once.

Evenly is live, real groups are using it, and in the next fifteen minutes I'll take you through what I found when I spoke to people, what I built and why, and what the numbers say so far.`);
}

// 2. The moment
{
  const s = content("Opening", "One person pays. Then they have to ask again");
  card(s, 0.6, 1.6, 5.9, 3.6);
  quote(s, 1.0, 2.1, 5.1, "That made me feel embarrassed and awkward, but I had to do it.", "Akshat, after paying for colleagues on a work trip", 28);
  card(s, 6.85, 1.6, 5.9, 3.6);
  quote(s, 7.25, 2.0, 5.1, "It's been a year. We have reminded him like 2 to 3 times, but you know, we just leave it like that.", "Benazir, about a friend who never paid back", 28);
  s.addText("The bill gets split in seconds. Getting the money back is the part people avoid.", T({ x: 0.6, y: 5.6, w: 12.1, h: 0.6, fontSize: 18, color: C.accent1, bold: true, objectName: "takeaway" }));
  s.addNotes(`Let me start with two people I spoke to.

Akshat paid for taxis and lunch on a work trip, and one colleague just didn't pay him back. He had to keep reminding him, and he said it made him feel embarrassed and awkward. But he had to do it.

Benazir has a friend who hasn't paid for a year. They reminded him two or three times, and then they just let it go, because asking again felt worse than losing the money.

That feeling is what this whole project is about.`);
}

// 3. Research approach
pres.addSection({ title: "Research" });
{
  const s = content("Research", "I asked people about their last real outing, not about an app");
  const stats = [["19", "people interviewed"], ["9", "in-depth conversations"], ["4", "kinds of groups"]];
  stats.forEach(([num, label], i) => {
    const x = 0.6 + i * 2.75;
    card(s, x, 1.6, 2.5, 2.2);
    s.addText(num, T({ x: x + 0.3, y: 1.8, w: 2.0, h: 1.1, fontSize: 60, bold: true, color: C.accent1, fontFace: THEME.headFontFace, objectName: `stat-${i}` }));
    s.addText(label, T({ x: x + 0.3, y: 2.95, w: 2.0, h: 0.6, fontSize: 15, color: C.text1, objectName: `statlabel-${i}` }));
  });
  s.addText("The other 10 were shorter, casual conversations. They raised the same points and no new ones.", T({ x: 0.6, y: 4.1, w: 7.9, h: 0.6, fontSize: 13, color: C.accent5, objectName: "note" }));
  const groups = ["Friends and family, monthly outings", "Trip groups", "Colleagues on work travel", "Weekend friend groups"];
  s.addText("Who", T({ x: 9.0, y: 1.6, w: 3.7, h: 0.4, fontSize: 16, bold: true, color: C.text2, objectName: "who-h" }));
  s.addText(groups.map((g, i) => ({ text: g, options: { bullet: true, breakLine: i < groups.length - 1, paraSpaceAfter: 6 } })), T({ x: 9.0, y: 2.05, w: 3.7, h: 1.9, fontSize: 15, objectName: "who" }));
  card(s, 0.6, 4.9, 12.1, 1.6, C.background2);
  s.addText([
    { text: "Every conversation followed one recent outing: ", options: { bold: true, color: C.text2 } },
    { text: "who paid, how it was split, what happened to the money, how it felt to ask (or to be asked), and what they use today. Both sides: people who usually pay and people who usually owe." },
  ], T({ x: 0.95, y: 5.15, w: 11.4, h: 1.2, fontSize: 16, valign: "middle", objectName: "method" }));
  s.addNotes(`I spoke to nineteen people. Nine of those were proper, longer conversations, and the other ten were quick chats that kept bringing up the same things.

I tried to hear both sides: people who usually pay, and people who usually owe. Friend groups, a family circle, trip groups, colleagues.

And instead of asking "would you use an app like this", I asked each person to walk me through the last time they split something. From the bill, to the money actually coming back.`);
}

// 4. Money map
{
  const s = content("Research", "Where shared money actually goes");
  const rows = [
    ["Movies and meals", "About monthly · the organiser pays", "Close friends pay in 1–3 days. One occasional member hasn't paid in a year"],
    ["Weekend outings", "A different person pays at each place", "Often not split at all, so one person ends up paying more over time"],
    ["Trips", "Several people pay for different things", "Added up days later; the \u201Cwho paid what\u201D talk turns into an argument"],
    ["Work travel", "One colleague pays for taxis and lunch", "A colleague needed reminder after reminder"],
    ["Small amounts", "\u20B9100–150, whoever is there", "Too small to ask about, but they add up to \u20B9500–600"],
  ];
  rows.forEach(([what, who, what2], i) => {
    const y = 1.55 + i * 1.03;
    card(s, 0.6, y, 12.1, 0.88);
    dot(s, 0.85, y + 0.19, i + 1);
    s.addText(what, T({ x: 1.6, y, w: 2.6, h: 0.88, valign: "middle", fontSize: 17, bold: true, color: C.text2, objectName: `mm-what-${i}` }));
    s.addText(who, T({ x: 4.3, y, w: 3.6, h: 0.88, valign: "middle", fontSize: 14, color: C.accent5, objectName: `mm-who-${i}` }));
    s.addText(what2, T({ x: 8.0, y, w: 4.5, h: 0.88, valign: "middle", fontSize: 14, objectName: `mm-out-${i}` }));
  });
  s.addNotes(`This is where the money actually goes.

Movies and dinners, about once a month, and usually the organiser pays. Weekend plans, where a different person pays at each place and often nobody splits at all, so over time one person just pays more.

Trips, where four people pay for different things and someone adds it all up later. Work travel. And the small stuff: a hundred, a hundred and fifty rupees. Too small to ask about. But Yathin pointed out it quietly adds up to five or six hundred.`);
}

// 5. Insight 1
{
  const s = content("Research", "Insight 1: the pain is asking again, not the maths");
  card(s, 0.6, 1.55, 5.3, 4.9, C.accent1);
  s.addText([
    { text: "Everyone who paid already had a tool that splits the bill.", options: { fontSize: 22, bold: true, color: C.background1, breakLine: true } },
    { text: "What they all described was the discomfort of asking twice, and the friend on the other end feeling chased.", options: { fontSize: 17, color: C.accent6, paraSpaceBefore: 14 } },
  ], T({ x: 1.0, y: 1.95, w: 4.5, h: 2.8, objectName: "insight1-main" }));
  s.addText([
    { text: "So what: ", options: { bold: true, color: C.accent3 } },
    { text: "reminders should come from a schedule, not from a friend pressing a button. Few, private, and then stop.", options: { color: C.background1 } },
  ], T({ x: 1.0, y: 4.9, w: 4.5, h: 1.3, fontSize: 15, objectName: "insight1-so" }));
  const ev = [
    ["Benazir", "Reminded 2–3 times, then stopped asking"],
    ["Mahima", "\u201CInitially, I was comfortable in the 1st, 2nd go. 3rd go, 4th… it felt irritating.\u201D"],
    ["Akshat", "\u201CEmbarrassed and awkward, but I had to do it.\u201D"],
    ["Yathin", "On a reminder a friend sends at 2 AM: \u201Cthis guy is not sleeping and expecting me to pay\u201D"],
  ];
  ev.forEach(([who, what], i) => {
    const y = 1.55 + i * 1.25;
    card(s, 6.2, y, 6.5, 1.1);
    s.addText(who, T({ x: 6.5, y, w: 1.4, h: 1.1, valign: "middle", fontSize: 15, bold: true, color: C.accent1, objectName: `ev-who-${i}` }));
    s.addText(what, T({ x: 7.9, y, w: 4.6, h: 1.1, valign: "middle", fontSize: 14, objectName: `ev-what-${i}` }));
  });
  s.addNotes(`The first and biggest insight surprised me a bit. Nobody struggles with the maths. Every single person who paid already had Splitwise or a UPI split.

What hurts is asking again. Benazir stopped after two or three reminders. Mahima said by the third time it gets irritating. Akshat felt embarrassed.

And from the other side, Yathin said if a friend presses a reminder at 2 AM, he'd think: this guy is not sleeping and expecting me to pay. So a reminder from a friend doesn't really fix it. It just moves the awkwardness to the other person.`);
}

// 6. Insights 2 & 3
{
  const s = content("Research", "Two more patterns behind unpaid money");
  const cols = [
    ["2", "Unpaid money sits with people who don't organise",
      "Close friends pay the same day. Money goes missing with the occasional member, the colleague, the friend's friend. They don't want another app; they want the pay button they already have.",
      "\u201CYou can literally see the pay button like you do the regular payment… that is far more easier.\u201D (Yathin)",
      "Pay from a link with any UPI app. Nothing to install."],
    ["3", "Arguments start with several payers or uneven bills",
      "Drinks, veg and non-veg, the activity only two people did. When several people paid, the after-trip money talk goes badly.",
      "\u201CPost holiday, it is a very bad discussion to have.\u201D (Yathin)",
      "One shared record of who paid, split by who took part."],
  ];
  cols.forEach(([num, head, body, q, so], i) => {
    const x = 0.6 + i * 6.2;
    card(s, x, 1.55, 5.9, 4.95);
    dot(s, x + 0.35, 1.85, num);
    s.addText(head, T({ x: x + 1.05, y: 1.8, w: 4.6, h: 0.9, fontSize: 19, bold: true, color: C.text2, objectName: `i-head-${i}` }));
    s.addText(body, T({ x: x + 0.35, y: 2.85, w: 5.2, h: 1.5, fontSize: 15, objectName: `i-body-${i}` }));
    s.addText(q, T({ x: x + 0.35, y: 4.35, w: 5.2, h: 0.9, fontSize: 14, italic: true, color: C.accent1, objectName: `i-q-${i}` }));
    s.addText([{ text: "So what: ", options: { bold: true, color: C.accent2 } }, { text: so }], T({ x: x + 0.35, y: 5.45, w: 5.2, h: 0.8, fontSize: 15, objectName: `i-so-${i}` }));
  });
  s.addNotes(`Two more things came up again and again.

One: the money that goes unpaid isn't with close friends. They pay the same day. It's the occasional member, the colleague, the friend's friend. And these people don't want another app. They want to pay from the UPI app they already use.

Two: arguments start when several people pay, or when not everyone had everything. Drinks, veg and non-veg, the activity only two people did. Yathin called the after-trip money talk "a very bad discussion".`);
}

// 7. Personas
{
  const s = content("Research", "Two people to design for");
  const ps = [
    ["Rohan, 26", "The organiser who pays", [["Wants", "His money back without chasing anyone"], ["Hates", "Asking the same friend a third time"], ["Needs", "Reminders that come from the app, not from him"]]],
    ["Kabir, 24", "The friend who owes", [["Wants", "To pay in one tap from his usual UPI app"], ["Hates", "Feeling chased, or installing another app"], ["Needs", "A link straight to his share and a pay button"]]],
  ];
  ps.forEach(([name, role, rows], i) => {
    const x = 0.6 + i * 6.2;
    card(s, x, 1.55, 5.9, 3.85);
    s.addShape(pres.shapes.OVAL, { x: x + 0.35, y: 1.85, w: 0.9, h: 0.9, fill: { color: i ? C.accent2 : C.accent1 }, line: { type: "none" }, objectName: `avatar-${i}` });
    s.addText(name[0], T({ x: x + 0.35, y: 1.85, w: 0.9, h: 0.9, align: "center", valign: "middle", fontSize: 30, bold: true, color: C.background1, objectName: `avatar-l-${i}` }));
    s.addText([{ text: name, options: { fontSize: 22, bold: true, color: C.text2, breakLine: true } }, { text: role, options: { fontSize: 15, color: C.accent5 } }], T({ x: x + 1.45, y: 1.85, w: 4.2, h: 0.95, objectName: `p-name-${i}` }));
    rows.forEach(([k, v], j) => {
      s.addText(k, T({ x: x + 0.35, y: 3.05 + j * 0.72, w: 1.1, h: 0.6, fontSize: 15, bold: true, color: i ? C.accent2 : C.accent1, objectName: `p-k-${i}-${j}` }));
      s.addText(v, T({ x: x + 1.45, y: 3.05 + j * 0.72, w: 4.2, h: 0.6, fontSize: 15, objectName: `p-v-${i}-${j}` }));
    });
  });
  card(s, 0.6, 5.65, 12.1, 0.95, C.accent6);
  s.addText([
    { text: "Not for: ", options: { bold: true, color: C.text2 } },
    { text: "close groups that settle within a day. Two people told me today's tools are already enough for them, and I believe them." },
  ], T({ x: 0.95, y: 5.65, w: 11.4, h: 0.95, valign: "middle", fontSize: 15, objectName: "notfor" }));
  s.addNotes(`So I ended up with two people to design for.

Rohan pays. He's fine asking once. He hates asking a third time.

Kabir owes. He'll happily pay if it's one tap, but he hates feeling chased and he won't install anything new.

And I want to be honest here: two people told me today's tools are already enough for them. Close groups that settle in a day don't need Evenly. That's not who I'm building for.`);
}

// 8. Problem statement
{
  const s = dark("Research", "The problem");
  s.addText([
    { text: "People who pay upfront for outings, trips and work travel want their money back without asking twice.", options: { fontSize: 24, color: C.background1, breakLine: true } },
    { text: "Even with apps that do the maths, they still have to keep reminding whoever hasn't paid, and after two or three tries they give up or start to resent it.", options: { fontSize: 20, color: C.accent6, paraSpaceBefore: 16, breakLine: true } },
    { text: "Evenly does the reminding, privately, and makes paying back a two-tap thing.", options: { fontSize: 20, color: C.accent3, bold: true, paraSpaceBefore: 16 } },
  ], { placeholder: "body" });
  s.addNotes(`Putting that together, here's the problem.

People who pay upfront for outings, trips and work travel want their money back without having to ask twice. Today, even with apps that do the maths, they still have to keep reminding whoever hasn't paid. And after two or three tries they either give up, or they start to resent it.

So Evenly does the reminding for them, privately, and makes paying back a two-tap thing.`);
}

// 9. Competitors
pres.addSection({ title: "Solution" });
{
  const s = content("Solution", "Everyone splits the bill. Nobody takes away the asking");
  const H = (t, hl) => ({ text: t, options: { bold: true, color: hl ? C.background1 : C.text2, fill: { color: hl ? C.accent1 : C.background2 }, fontSize: 15 } });
  const R = (t) => ({ text: t, options: { fontSize: 14, color: C.text1 } });
  const E = (t) => ({ text: t, options: { fontSize: 14, bold: true, color: C.accent1, fill: { color: C.accent6 } } });
  const rows = [
    [H(""), H("Splitwise"), H("GPay / PhonePe / Paytm split"), H("WhatsApp + cash"), H("Evenly", true)],
    [{ text: "Who reminds", options: { bold: true, fontSize: 14 } }, R("The payer"), R("The payer presses \u201Csend reminder\u201D"), R("The payer, in the group chat"), E("The app: private, days 3, 5, 7, then stops")],
    [{ text: "Friend who owes needs", options: { bold: true, fontSize: 14 } }, R("Splitwise, then a UPI app"), R("That same UPI app"), R("Nothing"), E("Any UPI app, from a link")],
    [{ text: "Who sees who owes", options: { bold: true, fontSize: 14 } }, R("The group"), R("The group"), R("The whole chat"), E("Only the two people involved")],
    [{ text: "Proof it was paid", options: { bold: true, fontSize: 14 } }, R("Either side records it"), R("Payment in the app"), R("Word of mouth"), E("The person paid confirms it")],
  ];
  s.addTable(rows, { x: 0.6, y: 1.55, w: 12.1, colW: [2.2, 2.2, 2.75, 2.25, 2.7], rowH: 0.78, valign: "middle", border: { type: "solid", pt: 1, color: HEX.accent6 }, margin: 0.1, fontFace: THEME.bodyFontFace });
  s.addText([
    { text: "Where they win: ", options: { bold: true, color: C.accent2 } },
    { text: "they're already installed and trusted, and the friend pays without leaving the app. That's my biggest risk." },
  ], T({ x: 0.6, y: 5.75, w: 12.1, h: 0.7, fontSize: 15, objectName: "compwin" }));
  s.addNotes(`There's plenty out there already. Splitwise does the maths really well. Google Pay, PhonePe and Paytm all have split features now, and paying is right there.

But look at the first row. In every one of them, it's still the payer who has to ask. And everyone in the group can see who owes.

That's the gap. And to be fair to them, they win on being already installed and trusted. I'll come back to that risk at the end.`);
}

// 10. Prioritisation
{
  const s = content("Solution", "15 ideas, ranked by how much they move settlement");
  const feats = [["Pay with UPI in two taps", 192], ["Payer confirms receipt", 144], ["Private reminders 3/5/7", 84], ["Invite link + one-time code", 84], ["Private balances", 64], ["Equal, exact, multi-payer", 64], ["Real SMS sign-in", 32], ["Pay everything to one person", 24], ["Part payments", 18], ["Phone notifications", 15], ["AI receipt scan", 10], ["WhatsApp reminders", 5], ["Itemised receipt split", 3], ["Scan packs / trip pass", 0.8]];
  hbar(s, { x: 0.6, y: 1.4, w: 7.4, h: 5.45, labelW: 2.5, items: feats, title: "RICE score (reach \u00D7 impact \u00D7 confidence \u00F7 effort)", fontSize: 12, valueSize: 11, gap: 0.3 });
  const lists = [
    ["v1, built and live", C.accent1, "Everything a group needs to go from bill to confirmed payment: the top 6, plus SMS sign-in, paying one person, part payments, notifications and receipt scan", 1.55],
    ["v2", C.accent3, "WhatsApp reminders, itemised receipt splits, scan packs / trip pass", 1.0],
    ["Cut on purpose (not scored)", C.accent2, "Leaderboard of who pays fastest: it shames people. Also no write-off button and no wallet", 1.25],
    ["How I scored", C.accent5, "Reach and confidence are my estimates from research; effort is the days it took to build", 0.95],
  ];
  let ly = 1.45;
  lists.forEach(([h, col, body, hh], i) => {
    card(s, 8.3, ly, 4.4, hh, i === 3 ? C.background1 : C.background2);
    s.addText([{ text: h, options: { bold: true, fontSize: 15, color: col, breakLine: true } }, { text: body, options: { fontSize: 13, paraSpaceBefore: 4 } }], T({ x: 8.55, y: ly + 0.12, w: 3.95, h: hh - 0.2, objectName: `v-${i}` }));
    ly += hh + 0.15;
  });
  s.addNotes(`I listed fifteen ideas and scored fourteen of them with RICE, mostly on how much each one would move the settlement rate.

Paying with UPI in two taps and the payer confirming came out on top, then the private reminders and the invite link. Part payments scored lower, but they took half a day, so they went in too. Things like itemised receipts and WhatsApp reminders went to v2.

The fifteenth I cut without even scoring it: a leaderboard of who pays fastest. That just shames people. I also left out a write-off button, and there's no wallet. Evenly never touches the money.`);
}

// 11. The loop
{
  const s = content("Solution", "The loop: from the bill to settled, without anyone asking");
  const steps = [["Log once", "Type it or scan the receipt; split by who took part"], ["Friend opens link", "One code, no app. Sees only their own share"], ["App reminds", "Privately on day 3, 5 and 7, then it stops"], ["Pay with UPI", "Any UPI app, full amount or just part of it for now"], ["Payer confirms", "Only then does it count as settled"]];
  const w = 2.2, gap = 0.275;
  steps.forEach(([h, b], i) => {
    const x = 0.6 + i * (w + gap);
    card(s, x, 1.6, w, 2.9, i === 4 ? C.accent1 : C.background2);
    dot(s, x + 0.25, 1.85, i + 1, i === 4 ? C.accent3 : C.accent1);
    s.addText(h, T({ x: x + 0.25, y: 2.55, w: w - 0.4, h: 0.5, fontSize: 18, bold: true, color: i === 4 ? C.background1 : C.text2, objectName: `step-h-${i}` }));
    s.addText(b, T({ x: x + 0.25, y: 3.1, w: w - 0.4, h: 1.3, fontSize: 14, color: i === 4 ? C.background1 : C.text1, objectName: `step-b-${i}` }));
    if (i < 4) s.addText("\u2192", T({ x: x + w - 0.02, y: 2.75, w: gap + 0.04, h: 0.5, align: "center", fontSize: 20, bold: true, color: C.accent1, objectName: `arrow-${i}` }));
  });
  const rules = [["Never holds money", "UPI goes straight between friends"], ["Private by default", "Nobody else sees who owes"], ["AI only reads receipts", "It never decides who pays or how to split"]];
  rules.forEach(([h, b], i) => {
    const x = 0.6 + i * 4.1;
    s.addText([{ text: h, options: { bold: true, color: C.accent1, breakLine: true } }, { text: b, options: { color: C.text1 } }], T({ x, y: 5.0, w: 3.8, h: 1.2, fontSize: 15, objectName: `rule-${i}` }));
  });
  s.addNotes(`Here's the loop I built.

The payer logs the bill once, by typing it or scanning the receipt. Each friend gets a link, verifies with a one-time code, and sees only their own share. If they forget, Evenly reminds them privately on day three, five and seven, and then it stops. They pay from any UPI app.

One small thing from research here. Akshat felt his colleague was partly waiting for his salary to come in. When you only have part of the money, you usually pay nothing and then forget about it. So before paying, you can change the amount and pay just some of it now. Evenly works out what's left and keeps reminding only for that. Nobody has to do the maths. And only the person who was paid can mark it as received. That confirmation is the only thing that counts as settled.

Three rules I didn't bend: Evenly never holds money, nobody else sees who owes, and the AI only reads receipts. It never decides who pays or how to split.`);
}

// 12. Screens + demo
{
  const s = content("Solution", "What the friend and the payer actually see");
  const shots = [[SHOTS + "1-guest-invite-preview.png", "Invite: no amounts until you verify"], [SHOTS + "2-guest-private-balance.png", "Only your own share"], [SHOTS + "3-pay-with-upi.png", "Pay with any UPI app"], [SHOTS + "5-creditor-confirms.png", "Payer confirms it arrived"], [SHOTS + "7-receipt-scan-review-top.png", "Receipt scan, always reviewed"]];
  const w = 2.05, h = w * 1098 / 540, gap = 0.46;
  shots.forEach(([p, cap], i) => {
    const x = 0.6 + i * (w + gap);
    s.addImage({ path: p, x, y: 1.4, w, h, rounding: false, altText: cap, objectName: `shot-${i}` });
    s.addText(cap, T({ x, y: 1.5 + h, w, h: 0.6, fontSize: 12, color: C.accent5, objectName: `shot-cap-${i}` }));
  });
  s.addNotes(`These are the real screens. The invite shows who invited you, but no amounts until you verify your number. Then just your own share and one button.

Let me show you how this works live.

[LIVE DEMO, about 3.5 minutes. Switch to the browser in phone view.]
1. As the payer: open a group, add a dinner. Scan a receipt, check the amount, split it equally. "I log it once, and Evenly works out every share."
2. Open the invite link in a second window: "My friend sees who invited them but no amounts. They verify their number with a code, and now they only see their own share."
3. Tap Pay with UPI and show that you can edit the amount to pay part of it. Then "I have paid". "UPI opens with the amount filled in. If you can only pay some of it today, change it. Evenly keeps track of the rest. Reporting pauses the reminders."
4. Back as the payer: confirm received. "Only I can mark it received. That's what counts as settled."
5. Show the notifications settings: "If they forget, Evenly reminds them privately on days 3, 5 and 7, and then stops. I never have to ask."
6. Open /admin for a few seconds: "And this is where I track the numbers, which I'll show you next."`);
}

// 13. North Star
pres.addSection({ title: "Metrics" });
{
  const s = content("Metrics", "North Star: money settled within 7 days, per week");
  card(s, 0.6, 1.55, 12.1, 1.75, C.accent1);
  s.addText([
    { text: "\u20B9 settled within 7 days, every week", options: { fontSize: 30, bold: true, color: C.background1, fontFace: THEME.headFontFace, breakLine: true } },
    { text: "Counted only when the person who was paid confirms it. \u201CI have paid\u201D alone doesn't count, and deleting an expense doesn't help.", options: { fontSize: 16, color: C.accent6, paraSpaceBefore: 8 } },
  ], T({ x: 1.0, y: 1.55, w: 11.3, h: 1.75, valign: "middle", objectName: "nsm" }));
  const inputs = [["Users onboarded", "People who joined a real group and are part of a shared expense"], ["Repeat groups", "Groups with expenses on 2 or more different days"], ["Settlement rate", "Share of money owed, by value, confirmed within 7 days"]];
  inputs.forEach(([h, b], i) => {
    const x = 0.6 + i * 4.2;
    card(s, x, 3.75, 3.7, 2.2);
    s.addText([{ text: h, options: { bold: true, fontSize: 19, color: C.text2, breakLine: true } }, { text: b, options: { fontSize: 14, paraSpaceBefore: 6 } }], T({ x: x + 0.3, y: 3.95, w: 3.1, h: 1.8, objectName: `input-${i}` }));
    if (i < 2) s.addText("\u00D7", T({ x: x + 3.7, y: 4.5, w: 0.5, h: 0.6, align: "center", fontSize: 30, bold: true, color: C.accent2, objectName: `times-${i}` }));
  });
  s.addText("Own accounts and test groups are left out of every number.", T({ x: 0.6, y: 6.2, w: 12.1, h: 0.4, fontSize: 13, color: C.accent5, objectName: "excl" }));
  s.addNotes(`So how do I know if it's working?

My North Star is the rupees settled within seven days, each week. And it only counts when the person who got paid confirms it. Saying "I have paid" isn't enough, and deleting an expense doesn't help.

It only goes up if three things go up together: more people join, groups come back, and more of the money actually gets paid.`);
}

// 14. Scoreboard
{
  const s = content("Metrics", "The scoreboard today (25 Dec)");
  const big = [["8", "users onboarded", "joined a group and are part of a shared expense"], ["1", "repeat group", "logged expenses on 2+ different days"], ["17.9%", "settlement rate", "\u20B91,288 of \u20B97,204 owed on expenses 7+ days old, confirmed within 7 days"]];
  big.forEach(([num, label, sub], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.5, 3.85, 2.45);
    s.addText(num, T({ x: x + 0.3, y: 1.65, w: 3.3, h: 1.0, fontSize: 56, bold: true, color: C.accent1, fontFace: THEME.headFontFace, valign: "middle", objectName: `sb-n-${i}` }));
    s.addText([{ text: label, options: { bold: true, fontSize: 17, color: C.text2, breakLine: true } }, { text: sub, options: { fontSize: 13, color: C.accent5 } }], T({ x: x + 0.3, y: 2.7, w: 3.3, h: 1.15, objectName: `sb-l-${i}` }));
  });
  s.addText("Where the money stands", T({ x: 0.6, y: 4.2, w: 6, h: 0.4, fontSize: 16, bold: true, color: C.text2, objectName: "gbg-h" }));
  const groups = [["7 of 10", "friends tapped \u201CI have paid\u201D within 3 days", C.accent1], ["Only 17.9%", "of the money is confirmed by the payer in 7 days", C.accent3], ["3 amounts", "still unpaid after all 3 reminders", C.accent2]];
  groups.forEach(([g, st, col], i) => {
    const y = 4.65 + i * 0.62;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y: y + 0.14, w: 0.24, h: 0.24, fill: { color: col }, line: { type: "none" }, objectName: `gdot-${i}` });
    s.addText([{ text: g + "  ", options: { bold: true } }, { text: st }], T({ x: 1.0, y, w: 6.6, h: 0.52, valign: "middle", fontSize: 15, objectName: `g-${i}` }));
  });
  card(s, 8.1, 4.2, 4.6, 2.35, C.background2);
  s.addText([
    { text: "Guardrails", options: { bold: true, fontSize: 16, color: C.text2, breakLine: true } },
    { text: "0 \u201Cnot received\u201D disputes (of 5 reviewed)", options: { bullet: true, breakLine: true } },
    { text: "0 people left a group", options: { bullet: true, breakLine: true } },
    { text: "0 expenses deleted late", options: { bullet: true, breakLine: true } },
    { text: "9 private reminders sent", options: { bullet: true } },
  ], T({ x: 8.4, y: 4.35, w: 4.1, h: 2.1, fontSize: 14, paraSpaceAfter: 3, objectName: "guardrails" }));
  s.addText("Admin export, 25 Dec. It includes my two small test groups, which hold very little of the money.", T({ x: 0.6, y: 6.6, w: 7.3, h: 0.35, fontSize: 11, color: C.accent5, objectName: "sb-note" }));
  s.addNotes(`Here's where it stands today. These numbers come straight from my admin dashboard, and they include my two small test groups, which hold very little of the money.

Eight people onboarded. And one group, The Trippers, has come back and logged expenses on a second day.

The settlement rate finally has a number: seventeen point nine percent. Of about seven thousand two hundred rupees owed on expenses that are at least a week old, around twelve hundred and ninety was confirmed paid within seven days.

That's low, but look at what sits underneath it. Seven out of ten friends said "I have paid" within three days. So people are willing to pay. The money gets stuck in two places: friends who never joined the group, and payments the payer still hasn't confirmed.

On the guardrails, nothing is going wrong between friends: no disputes, nobody left a group, nothing deleted late. Nine reminders went out, and three amounts are still unpaid after all three. Those I don't chase any further.`);
}

// 15. Funnel
{
  const s = content("Metrics", "Where groups drop off");
  const steps = [["Groups created", 5], ["A second person joined", 3], ["Logged a shared expense", 3], ["2+ active members", 2], ["Settled money within 7 days", 2], ["Came back on another day", 1]];
  const fcol = [C.accent1, C.accent2, C.accent1, C.accent1, C.accent1, C.accent2];
  hbar(s, { x: 0.6, y: 1.45, w: 7.2, h: 5.1, labelW: 2.5, items: steps.map((x, i) => [x[0], x[1], fcol[i]]), title: "Real groups at each step (17 Dec)", fontSize: 13, valueSize: 14, gap: 0.3 });
  const drops = [["Getting the second person in", "2 of 5 groups never got one. In Doomsday the payer logged \u20B93,200 alone; the friend never opened the app."], ["Coming back", "Only The Trippers so far. Groups come back at the next outing, so this one needs weeks, not days."]];
  drops.forEach(([h, b], i) => {
    const y = 1.55 + i * 2.15;
    card(s, 8.1, y, 4.6, 1.95);
    s.addText([{ text: h, options: { bold: true, fontSize: 17, color: C.accent2, breakLine: true } }, { text: b, options: { fontSize: 14, paraSpaceBefore: 6 } }], T({ x: 8.4, y: y + 0.2, w: 4.0, h: 1.6, objectName: `drop-${i}` }));
  });
  s.addText("By 25 Dec: 9 groups, 5 got a second person within 48 hours; 7 of 10 invited friends joined.", T({ x: 8.1, y: 5.95, w: 4.6, h: 0.65, fontSize: 13, color: C.accent5, objectName: "invited" }));
  s.addNotes(`This is the group funnel as it stood on the seventeenth.

Five real groups created. Three got a second person in. Two have more than one active member, and only one has come back on another day.

So there are two places I'm losing groups. First, getting the second person in. In Doomsday, the person who paid logged three thousand two hundred rupees on their own, and the friend never opened the app. Second, coming back. Groups only come back at their next outing, so that one takes weeks, not days.

Since this chart, it's grown a bit: nine groups now, five of them got a second person in within forty-eight hours, and seven of ten invited friends have joined.`);
}

// 16. OKRs
{
  const s = content("Metrics", "OKRs: where I'm on track and where I'm not");
  const H = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.accent1 }, fontSize: 14 } });
  const O = (t) => ({ text: t, options: { bold: true, fontSize: 14, color: C.text2, fill: { color: C.background2 } } });
  const R = (t) => ({ text: t, options: { fontSize: 14 } });
  const S = (t, col) => ({ text: t, options: { fontSize: 14, bold: true, color: col } });
  const rows = [
    [H("Objective"), H("Key result"), H("Target"), H("Now")],
    [O("O1. Friends pay back without anyone asking"), R("Settlement rate (payer-confirmed, 7 days)"), R("60%"), S("17.9%", C.accent2)],
    [O(""), R("\u201CI have paid\u201D marked not received"), R("\u2264 5%"), S("0%  on track", C.accent1)],
    [O("O2. Groups make Evenly how they split"), R("Users onboarded"), R("20"), S("8", C.accent2)],
    [O(""), R("Groups with expenses on 2+ days"), R("5"), S("1", C.accent2)],
    [O(""), R("Groups where a second person joined in 48 h"), R("60%"), S("56% (5 of 9)  close", C.accent1)],
    [O("O3. Learn what people would pay for"), R("Organisers offered the paid scan pack"), R("5"), S("Not started", C.accent2)],
    [O(""), R("Feedback conversations with real users"), R("6"), S("1", C.accent2)],
  ];
  s.addTable(rows, { x: 0.6, y: 1.5, w: 12.1, colW: [3.6, 4.6, 1.3, 2.6], rowH: 0.6, valign: "middle", border: { type: "solid", pt: 1, color: HEX.accent6 }, margin: 0.08, fontFace: THEME.bodyFontFace });
  s.addNotes(`These were my OKRs, and I'll be straight with you: I'm well short on most of them.

The settlement rate is seventeen point nine percent against a target of sixty. Eight users against twenty. One repeat group against five. I haven't run the pricing test yet, and I've only had one proper feedback conversation.

What's on track: no disputes at all, and five of nine groups got a second person in within two days, close to the sixty percent I was aiming for.`);
}

// 17. Learned + experiment
{
  const s = content("Metrics", "What real use taught me, and the next experiment");
  const obs = [["Receipt scan works for people", "A group member who tried it liked how easy it was."], ["Friends start their own groups", "At least 2 groups were started by someone other than me."], ["Reminders aren't reaching phones", "0 of 8 onboarded people turned on phone notifications, so reminders only show inside the app."]];
  obs.forEach(([h, b], i) => {
    const y = 1.5 + i * 1.6;
    card(s, 0.6, y, 6.0, 1.4, i === 2 ? C.accent6 : C.background2);
    s.addText([{ text: h, options: { bold: true, fontSize: 17, color: i === 2 ? C.accent2 : C.text2, breakLine: true } }, { text: b, options: { fontSize: 14, paraSpaceBefore: 4 } }], T({ x: 0.9, y: y + 0.18, w: 5.4, h: 1.1, objectName: `obs-${i}` }));
  });
  card(s, 6.9, 1.5, 5.8, 4.6, C.accent1);
  s.addText([
    { text: "Next experiment", options: { bold: true, fontSize: 20, color: C.accent3, breakLine: true } },
    { text: "Ask for notifications right after a friend joins, and say why:", options: { fontSize: 16, color: C.background1, paraSpaceBefore: 10, breakLine: true } },
    { text: "\u201CGet a quiet reminder from Evenly, instead of a message from your friend.\u201D", options: { fontSize: 16, italic: true, color: C.accent6, paraSpaceBefore: 6, breakLine: true } },
    { text: "Measure: share of onboarded people with notifications on, and settlement rate", options: { fontSize: 14, color: C.background1, bullet: true, paraSpaceBefore: 14, breakLine: true } },
    { text: "Success: at least half turn them on", options: { fontSize: 14, color: C.background1, bullet: true, breakLine: true } },
    { text: "Guardrail: nobody leaves a group because of it", options: { fontSize: 14, color: C.background1, bullet: true } },
  ], T({ x: 7.25, y: 1.75, w: 5.1, h: 4.2, objectName: "experiment" }));
  s.addNotes(`A few things real use has taught me.

One person tried the receipt scan and really liked how easy it was. At least two groups were started by someone other than me, which is a nice sign.

But the one that worried me: not one of the eight people onboarded has turned on phone notifications. So my reminders are only reaching people inside the app, which kind of defeats the point. And it shows: three amounts are still unpaid after all three reminders.

So my next experiment is to ask for notifications right after someone joins, and tell them why: you'll get a quiet reminder from the app, instead of a message from your friend. I'll measure how many turn it on and whether more money gets settled in seven days, and I'll watch that nobody leaves a group because of it.`);
}

// 18. GTM
pres.addSection({ title: "Go to market" });
{
  const s = content("Go to market", "Go-to-market: start with the person who pays");
  s.addText([
    { text: "Who first", options: { bold: true, color: C.accent1, fontSize: 17, breakLine: true } },
    { text: "Trip groups and colleagues, where money actually went unpaid", options: { bullet: true, breakLine: true } },
    { text: "Friend groups with occasional members", options: { bullet: true, breakLine: true } },
    { text: "How", options: { bold: true, color: C.accent1, fontSize: 17, paraSpaceBefore: 12, breakLine: true } },
    { text: "Through the person who usually pays, in person or on WhatsApp. They bring the whole group in with one link", options: { bullet: true, breakLine: true } },
    { text: "The pitch", options: { bold: true, color: C.accent1, fontSize: 17, paraSpaceBefore: 12, breakLine: true } },
    { text: "\u201CPut the bill in Evenly. It reminds them so you don't have to, and they pay you on UPI in two taps.\u201D", options: { italic: true } },
  ], T({ x: 0.6, y: 1.5, w: 5.6, h: 4.6, fontSize: 15, paraSpaceAfter: 4, objectName: "gtm" }));
  // growth loop as 4 nodes in a square
  const nodes = [["Payer logs a bill", 7.0, 1.55], ["Friends get a link and pay without being asked", 9.95, 1.55], ["Next outing, a friend is the payer", 9.95, 3.9], ["They start their own group", 7.0, 3.9]];
  nodes.forEach(([t, x, y], i) => {
    card(s, x, y, 2.7, 1.55, i === 3 ? C.accent1 : C.background2);
    s.addText(t, T({ x: x + 0.2, y, w: 2.3, h: 1.55, valign: "middle", align: "center", fontSize: 15, bold: true, color: i === 3 ? C.background1 : C.text2, objectName: `loop-${i}` }));
  });
  const arr = [["\u2192", 9.7, 2.1], ["\u2193", 11.05, 3.1], ["\u2190", 9.7, 4.45], ["\u2191", 8.1, 3.1]];
  arr.forEach(([a, x, y], i) => s.addText(a, T({ x, y, w: 0.5, h: 0.6, align: "center", valign: "middle", fontSize: 24, bold: true, color: C.accent2, objectName: `loop-a-${i}` })));
  s.addText("So far: 10 friends invited, 7 joined; at least 2 groups started by someone other than me.", T({ x: 7.0, y: 5.75, w: 5.7, h: 0.8, fontSize: 14, color: C.accent5, objectName: "acq" }));
  s.addNotes(`For go-to-market, I'm starting with the person who usually pays. They feel this the most, and they bring everyone else in with one link. Trips and colleague groups first, because that's where money actually went unpaid in my research.

The growth loop is simple. Someone logs a bill, friends pay without being asked. And next time, one of those friends is the one paying, and they already know where to put it.

It's early, but there's a bit of that already: ten friends were invited, seven joined, and at least two groups were started by someone other than me.`);
}

// 19. Monetisation
{
  const s = content("Go to market", "How Evenly could make money");
  card(s, 0.6, 1.5, 3.9, 2.4, C.accent6);
  s.addText([{ text: "Free, always", options: { bold: true, fontSize: 18, color: C.text2, breakLine: true } }, { text: "Logging, reminders and confirming. The friend who owes never pays anything.", options: { fontSize: 14, paraSpaceBefore: 6 } }], T({ x: 0.9, y: 1.7, w: 3.3, h: 2.0, objectName: "free" }));
  const offers = [["\u20B919", "for 10 receipt scans", "First scan free for everyone"], ["\u20B949", "trip pass, 30 days", "Unlimited scans and itemised splits for one group"]];
  offers.forEach(([p, h, b], i) => {
    const x = 4.75 + i * 4.0;
    card(s, x, 1.5, 3.75, 2.4);
    s.addText(p, T({ x: x + 0.3, y: 1.65, w: 3.2, h: 0.85, fontSize: 40, bold: true, color: C.accent1, fontFace: THEME.headFontFace, objectName: `price-${i}` }));
    s.addText([{ text: h, options: { bold: true, fontSize: 16, color: C.text2, breakLine: true } }, { text: b, options: { fontSize: 14 } }], T({ x: x + 0.3, y: 2.55, w: 3.2, h: 1.2, objectName: `offer-${i}` }));
  });
  s.addText([{ text: "For", options: { bold: true, color: C.accent1, fontSize: 16, breakLine: true } }, { text: "The organiser saves the most time, and the one person who tried the receipt scan liked how easy it was.", options: { fontSize: 14 } }], T({ x: 0.6, y: 4.25, w: 5.9, h: 1.3, objectName: "for" }));
  s.addText([{ text: "Against", options: { bold: true, color: C.accent2, fontSize: 16, breakLine: true } }, { text: "Two people in research said they wouldn't need anything more. Willingness to pay looks low.", options: { fontSize: 14 } }], T({ x: 6.85, y: 4.25, w: 5.85, h: 1.3, objectName: "against" }));
  card(s, 0.6, 5.7, 12.1, 0.85, C.background2);
  s.addText([{ text: "Test before building: ", options: { bold: true, color: C.text2 } }, { text: "offer the scan pack to 5 organisers of active groups and count who actually pays, not who says they would." }], T({ x: 0.9, y: 5.7, w: 11.5, h: 0.85, valign: "middle", fontSize: 15, objectName: "wtp" }));
  s.addNotes(`On money. Logging, reminders and confirming stay free, and the friend who owes never pays anything.

The person who might pay is the organiser, for convenience. Something like a pack of receipt scans, or a trip pass for one group.

Honestly, the evidence is thin right now. One person liked the scan, but two people in my research said they wouldn't pay for anything more. So my next step isn't to build payments. It's to offer the scan pack to five organisers and see who actually pays.`);
}

// 19b. Guardrails (showcase version only: SHOWCASE=1)
if (process.env.SHOWCASE) {
  pres.addSection({ title: "Guardrails" });
  const s = content("Guardrails", "Guardrails: what Evenly will never do");
  const rules = [
    ["Never holds money", "UPI goes straight from one friend to another"],
    ["No one sees anyone else's balance", "No public lists, rankings or leaderboard"],
    ["No amounts before a friend verifies", "A forwarded link gives nothing away"],
    ["Reminders are capped", "Days 3, 5 and 7 at 10 AM, then they stop. No late fees"],
    ["Only the payer confirms", "No fake settlements, nothing written off"],
    ["The AI only reads receipts", "Never decides the split, never saves on its own, never makes up a value"],
  ];
  s.addText("Rules the product never breaks", T({ x: 0.6, y: 1.4, w: 7.2, h: 0.45, fontSize: 17, bold: true, color: C.accent1, objectName: "gr-h1" }));
  rules.forEach(([h, b], i) => {
    const y = 1.95 + i * 0.78;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y: y + 0.12, w: 0.22, h: 0.22, fill: { color: C.accent1 }, line: { type: "none" }, objectName: `gr-dot-${i}` });
    s.addText([{ text: h, options: { bold: true, color: C.text2, breakLine: true } }, { text: b, options: { fontSize: 13, color: C.accent5 } }], T({ x: 1.0, y, w: 6.8, h: 0.72, fontSize: 15, objectName: `gr-r-${i}` }));
  });
  card(s, 8.1, 1.4, 4.6, 5.2, C.background2);
  s.addText([
    { text: "Numbers that warn me", options: { bold: true, fontSize: 17, color: C.text2, breakLine: true } },
    { text: "(25 Dec)", options: { fontSize: 12, color: C.accent5, breakLine: true } },
    { text: "0", options: { bold: true, fontSize: 28, color: C.accent1, fontFace: THEME.headFontFace, paraSpaceBefore: 8, breakLine: true } },
    { text: "\u201CI have paid\u201D marked not received (of 5)", options: { fontSize: 13, breakLine: true } },
    { text: "0", options: { bold: true, fontSize: 28, color: C.accent1, fontFace: THEME.headFontFace, paraSpaceBefore: 6, breakLine: true } },
    { text: "people left a group", options: { fontSize: 13, breakLine: true } },
    { text: "0", options: { bold: true, fontSize: 28, color: C.accent1, fontFace: THEME.headFontFace, paraSpaceBefore: 6, breakLine: true } },
    { text: "expenses deleted late", options: { fontSize: 13, breakLine: true } },
    { text: "3", options: { bold: true, fontSize: 28, color: C.accent2, fontFace: THEME.headFontFace, paraSpaceBefore: 6, breakLine: true } },
    { text: "amounts unpaid after all 3 reminders: Evenly stops there", options: { fontSize: 13 } },
  ], T({ x: 8.4, y: 1.55, w: 4.0, h: 4.95, objectName: "gr-nums" }));
  s.addNotes(`Before I close, I want to talk about guardrails, because this product sits between friends and money.

The rules first. Evenly never holds money. Nobody sees anyone else's balance. A friend sees no amounts until they verify. Reminders are capped at three, then they stop. Only the person who was paid can confirm. And the AI only reads receipts.

Then the numbers I watch. Not-received reports: zero of five. People who left a group: zero. Late deletions: zero. And three amounts are unpaid after all three reminders, and for those Evenly doesn't chase any further.

If any of the first three start going up, Evenly is causing friction between friends, and that matters more to me than the settlement rate.`);
}

// 20. Close
pres.addSection({ title: "Close" });
{
  const s = dark("Close", "What's next");
  s.addText([
    { text: "Biggest risks", options: { bold: true, color: C.accent3, fontSize: 18, breakLine: true } },
    { text: "Google Pay or PhonePe add scheduled reminders  ·  friends don't join from a link  ·  notifications stay off", options: { color: C.background1, fontSize: 17, breakLine: true } },
    { text: "Next 30 days", options: { bold: true, color: C.accent3, fontSize: 18, paraSpaceBefore: 18, breakLine: true } },
    { text: "Run the notification experiment  ·  feedback with 3 groups, 2 people each  ·  the scan-pack pricing test", options: { color: C.background1, fontSize: 17, breakLine: true } },
    { text: "The maths was never the hard part. The asking is.  Thank you.", options: { color: C.accent6, fontSize: 20, italic: true, paraSpaceBefore: 22 } },
  ], { placeholder: "body" });
  s.addNotes(`To close.

The biggest risk is that Google Pay or PhonePe add scheduled reminders. The second is friends not joining from a link, like in Doomsday. And the third is notifications staying off.

For the next thirty days: run the notification experiment, do proper feedback with three groups, two people each, and run the pricing test.

If there's one thing I learned, it's that the maths was never the hard part. The asking is.

Thank you. Happy to take questions.`);
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
