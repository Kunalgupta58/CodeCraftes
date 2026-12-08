/* BriefReady evaluation set: 20 hand-labelled client requests + metrics.
   Labels: C = slots the client clearly confirmed; U = vague phrases a human would flag.
   Missing = every applicable slot not in C. Runs in Node (node evalset.js) and in the browser. */
(function (root) {
  const CASES = [
    { g: 'website', t: 'Build a modern website quickly', C: ['deliverable'], U: ['modern', 'quickly'] },
    { g: 'design', t: "Need a logo for my bakery, clean and simple, by next Friday. I'll send the name.", C: ['deliverable', 'deadline', 'content'], U: ['clean and simple', 'next Friday'] },
    { g: 'app', t: 'Make an app like Zomato for my city ASAP', C: ['deliverable'], U: ['like Zomato', 'ASAP'] },
    { g: 'website', t: "Hi! Hope you're good. We need a 5 page website for our dental clinic — Home, About, Services, Gallery and Contact pages. Should have online booking and a WhatsApp button. Budget is ₹25,000, 50% advance. Need it live by 20 January 2027. I'll send the photos and text. Colours should be blue and white. 2 rounds of revisions. Best regards", C: ['deliverable', 'scope', 'features', 'content', 'design', 'deadline', 'budget', 'revisions'], U: [] },
    { g: 'content', t: 'Need 10 blog posts on personal finance, around 1200 words each. Budget Rs 8000 total. Deliver as Google Docs by 30 Dec.', C: ['deliverable', 'scope', 'budget', 'done', 'deadline'], U: [] },
    { g: 'video', t: 'Can you make a nice Instagram reel for my cafe? Something catchy. Need it soon.', C: ['deliverable', 'platform'], U: ['nice', 'catchy', 'soon'] },
    { g: 'website', t: 'Looking for a professional e-commerce website for my clothing brand. Should have payment gateway, cart, and order tracking. I have brand guidelines. Budget around 40k. My partner will approve the final design.', C: ['deliverable', 'features', 'design', 'budget', 'responsibilities'], U: ['professional'] },
    { g: 'website', t: 'Bhai ek website chahiye apne gym ke liye, accha sa modern type, jaldi chahiye. Photos main bhej dunga. Budget 15 hazaar hai.', C: ['deliverable', 'content', 'budget'], U: ['accha sa', 'modern type', 'jaldi'] },
    { g: 'website', t: "Need a landing page for our SaaS product launch on 15 January. 3 sections: hero, pricing, signup form. We'll provide copy. Hosting on Vercel.", C: ['deliverable', 'deadline', 'scope', 'features', 'content', 'platform'], U: [] },
    { g: 'design', t: 'Logo + business cards for my law firm. Something elegant. 3 concepts please, final files in SVG and PDF. Budget $300, 50% upfront.', C: ['deliverable', 'scope', 'done', 'budget'], U: ['elegant'] },
    { g: 'app', t: 'Want an app for my coaching institute with login, video lectures, tests and payments. Android first. Need it in 2 months. Rates should be reasonable.', C: ['deliverable', 'features', 'platform', 'deadline'], U: ['reasonable', 'in 2 months'] },
    { g: 'website', t: 'Hi, need some changes in my website. Make it look better and faster. Thanks', C: ['deliverable'], U: ['some', 'better', 'faster'] },
    { g: 'design', t: "Design a poster for our college fest TechNova on 22 Feb. Theme: cyberpunk, neon colours. A3 size, print-ready PDF. I'll send the sponsor logos. Need it by 10 Feb.", C: ['deliverable', 'deadline', 'design', 'done', 'content'], U: [] },
    { g: 'website', t: 'Need a website like Airbnb but for farm stays in Himachal. Users should be able to search, book and pay. Budget is flexible. Timeline: ASAP.', C: ['deliverable', 'features'], U: ['like Airbnb', 'flexible', 'ASAP'] },
    { g: 'content', t: 'Write a product description for 25 products on my Shopify store, SEO friendly, around 100 words each. Rs 50 per product.', C: ['deliverable', 'scope', 'platform', 'budget'], U: ['SEO friendly'] },
    { g: 'website', t: "Client: Need a portfolio website, minimal.\nMe: Sure! What's your budget and deadline?\nClient: Budget 12k, deadline 5 January. I will send my resume and project images.", C: ['deliverable', 'budget', 'deadline', 'content'], U: ['minimal'] },
    { g: 'website', t: '08/12/2026, 10:15 pm - Rohit Sharma: Hey, I need a website for my restaurant\n08/12/2026, 10:16 pm - Aman: Sure, how many pages?\n08/12/2026, 10:20 pm - Rohit Sharma: 4 pages - home, menu, gallery, contact. Online ordering bhi chahiye. Budget 20k-25k.\n08/12/2026, 10:21 pm - Rohit Sharma: kal tak ho jayega?', C: ['deliverable', 'scope', 'features', 'budget', 'deadline'], U: ['kal tak'] },
    { g: 'video', t: 'Need someone to edit 3 YouTube videos, 10-12 mins each, add subtitles and thumbnails. Raw footage will be shared on Drive. Paying 1500 per video.', C: ['deliverable', 'scope', 'platform', 'content', 'budget'], U: [] },
    { g: 'design', t: 'Mujhe apni shop ke liye ek logo chahiye, simple sa. 2-3 options dikha dena. Parso tak chahiye.', C: ['deliverable', 'scope', 'deadline'], U: ['simple sa', 'Parso tak'] },
    { g: 'app', t: 'We need a mobile app for iOS and Android for our gym chain — class booking, membership payments, push notifications. Launch by 1 March 2027. We will own the source code. Budget ₹3 lakh, milestone payments. 2 rounds of revisions per milestone. Done when approved by our ops head and live on both stores.', C: ['deliverable', 'platform', 'features', 'deadline', 'ownership', 'budget', 'revisions', 'done', 'responsibilities'], U: [] },
  ];

  // SET B: written after the rules were frozen and scored blind ONCE (FROZEN_B below).
  // Rules were then fixed using it, so later scores on set B are no longer blind.
  const FROZEN_B = { 'Cited quotes found verbatim in original': 100, 'Invented facts in generated briefs': 0, 'Recall of vague terms': 55.6, 'Precision of vague-term flags': 100, 'Precision of Confirmed items': 96.9, 'Recall of Confirmed items': 81.6, 'Recall of missing decision slots': 98.7 };
  const HELDOUT = [
    { g: 'website', t: 'I want a website for my yoga studio. Should look calm and premium. Class schedule and online booking needed. Can you do it within 3 weeks?', C: ['deliverable', 'features', 'deadline'], U: ['calm', 'premium', 'within 3 weeks'] },
    { g: 'design', t: 'Need a menu card design for my restaurant, 2 pages, front and back. Our colours are maroon and gold. Print file in PDF. Budget 3000 rupees.', C: ['deliverable', 'scope', 'design', 'done', 'budget'], U: [] },
    { g: 'content', t: 'Looking for someone to write engaging captions for our brand Instagram, around 30 posts a month. Tone should be fun. Payment monthly.', C: ['deliverable', 'scope', 'platform'], U: ['engaging', 'fun', 'around 30'] },
    { g: 'app', t: 'Build me an app like Uber for tractors. Farmers should book tractors and pay online. Both android and ios. Budget 2 lakh.', C: ['deliverable', 'features', 'platform', 'budget'], U: ['like Uber'] },
    { g: 'website', t: 'Can you redesign our company website? Current one is outdated. Keep the same 6 pages. We will send new content by Monday. Final approval by our CEO.', C: ['deliverable', 'scope', 'content', 'responsibilities'], U: ['outdated', 'by Monday'] },
    { g: 'video', t: 'Need a 60 second explainer animation for our fintech app. Script is ready. Deadline 31 January. Deliver MP4 in 1080p.', C: ['deliverable', 'scope', 'content', 'deadline', 'done'], U: [] },
    { g: 'website', t: 'Mere coaching centre ki website banani hai, 4-5 pages. Fees online pay ho sake. Kitne paise lagenge? 10 din mein ho jayegi?', C: ['deliverable', 'scope', 'features'], U: ['4-5 pages', '10 din'] },
    { g: 'design', t: 'Need social media creatives for Diwali sale, around 8 posts, festive and vibrant. Logo attached. Need by 25 Oct.', C: ['deliverable', 'scope', 'content', 'deadline'], U: ['festive', 'vibrant', 'around 8'] },
    { g: 'website', t: 'Shopify store setup for my jewellery brand. 20 products to upload, I will share photos and prices. Payment gateway with COD. Unlimited revisions please.', C: ['deliverable', 'scope', 'content', 'features', 'platform'], U: ['Unlimited revisions'] },
    { g: 'content', t: 'Need a resume and LinkedIn profile rewrite. Make it stand out. ASAP please, interview next week.', C: ['deliverable', 'platform'], U: ['stand out', 'ASAP', 'next week'] },
  ];

  function evaluate(B, date, set) {
    set = set || CASES;
    let cTP = 0, cFP = 0, cFN = 0, mTP = 0, mFN = 0, uTP = 0, uFN = 0, uFP = 0, quotes = 0, quotesOk = 0, briefQ = 0, briefInvented = 0;
    const rows = [];
    for (const c of set) {
      const r = B.analyze(c.t, { messageDate: date || '2026-12-08' });
      const engC = new Set(r.items.filter(i => i.label === 'confirmed').map(i => i.slot));
      const expC = new Set(c.C);
      const tp = [...engC].filter(s => expC.has(s)), fp = [...engC].filter(s => !expC.has(s)), fn = [...expC].filter(s => !engC.has(s));
      cTP += tp.length; cFP += fp.length; cFN += fn.length;
      const expM = r.slots.map(s => s.id).filter(s => !expC.has(s));
      const engM = new Set(r.missing.map(m => m.slot));
      const mhit = expM.filter(s => engM.has(s)); mTP += mhit.length; mFN += expM.length - mhit.length;
      const engU = r.items.filter(i => i.label === 'unclear' || i.label === 'resolved').map(i => i.quote.toLowerCase());
      const uFound = c.U.filter(u => engU.some(q => q.includes(u.toLowerCase()) || u.toLowerCase().includes(q)));
      uTP += uFound.length; uFN += c.U.length - uFound.length;
      const extra = engU.filter(q => !c.U.some(u => q.includes(u.toLowerCase()) || u.toLowerCase().includes(q)));
      uFP += extra.length;
      for (const it of r.items) { quotes++; if (c.t.slice(it.start, it.end) === it.quote) quotesOk++; }
      const brief = B.brief(r);
      for (const m of brief.matchAll(/“([^”]+)”/g)) { briefQ++; if (!c.t.includes(m[1])) briefInvented++; }
      rows.push({ text: c.t, group: c.g, kind: r.kind, missedConfirmed: fn, extraConfirmed: fp, missedVague: c.U.filter(u => !uFound.includes(u)), extraVague: extra });
    }
    const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 100);
    return {
      n: set.length,
      metrics: [
        { name: 'Cited quotes found verbatim in original', value: pct(quotesOk, quotes), unit: '%', target: 100, detail: `${quotesOk}/${quotes}` },
        { name: 'Invented facts in generated briefs', value: briefInvented, unit: '', target: 0, lower: true, detail: `${briefQ} brief quotes checked` },
        { name: 'Recall of vague terms', value: pct(uTP, uTP + uFN), unit: '%', target: 85, detail: `${uTP}/${uTP + uFN} (baseline 82%, Femmer et al.)` },
        { name: 'Precision of vague-term flags', value: pct(uTP, uTP + uFP), unit: '%', target: 59, detail: `${uFP} extra flags (baseline 59%)` },
        { name: 'Precision of Confirmed items', value: pct(cTP, cTP + cFP), unit: '%', target: 90, detail: `${cTP}/${cTP + cFP} slots` },
        { name: 'Recall of Confirmed items', value: pct(cTP, cTP + cFN), unit: '%', target: 80, detail: `${cTP}/${cTP + cFN} slots` },
        { name: 'Recall of missing decision slots', value: pct(mTP, mTP + mFN), unit: '%', target: 80, detail: `${mTP}/${mTP + mFN}` },
      ],
      rows,
    };
  }
  const api = { CASES, HELDOUT, FROZEN_B, evaluate };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    if (require.main === module) {
      for (const [nm, set] of [['DEV (tuned)', CASES], ['SET B (blind first run frozen; now tuned)', HELDOUT]]) { console.log('\n## ' + nm); const res = evaluate(require('./engine.js'), null, set);
      for (const m of res.metrics) console.log((m.lower ? m.value <= m.target : m.value >= m.target) ? 'PASS' : 'FAIL', m.name.padEnd(42), m.value + m.unit, '| target', m.target + m.unit, '|', m.detail);
      for (const r of res.rows) if (r.missedConfirmed.length + r.extraConfirmed.length + r.missedVague.length + r.extraVague.length)
        console.log('-', r.text.slice(0, 60).replace(/\n/g, ' '), JSON.stringify({ kind: r.kind, mc: r.missedConfirmed, xc: r.extraConfirmed, mv: r.missedVague, xv: r.extraVague })); }
    }
  } else root.BriefEval = api;
})(this);
