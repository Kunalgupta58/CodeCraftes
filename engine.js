/* BriefReady engine — rule-based, runs fully in the browser. No AI, no network. */
(function (root) {
  'use strict';

  const SLOTS = [
    { id: 'deliverable', name: 'Deliverable' },
    { id: 'scope', name: 'Scope' },
    { id: 'features', name: 'Features' },
    { id: 'content', name: 'Content' },
    { id: 'design', name: 'Design direction' },
    { id: 'responsibilities', name: 'Approval / responsibilities' },
    { id: 'deadline', name: 'Deadline' },
    { id: 'budget', name: 'Budget & payment' },
    { id: 'revisions', name: 'Revisions' },
    { id: 'done', name: 'Definition of done' },
    { id: 'platform', name: 'Platform / hosting' },
    { id: 'ownership', name: 'Ownership' },
  ];
  const SLOT_NAME = Object.fromEntries(SLOTS.map(s => [s.id, s.name]));
  // Slots that don't apply to a given kind of deliverable
  const SKIP = { design: ['features', 'platform'], content: ['features'], video: ['features'], service: ['features', 'ownership'] };

  const DELIVERABLES = [
    [/\b(seo audit|social media management|google ads|meta ads|facebook ads|instagram ads|ad campaigns?|digital marketing|marketing campaign|lead generation|seo services?)\b/i, 'service'],
    [/\b(e-?commerce (?:website|site|store)|shopify store|online store|booking system|web portal|crm|erp|saas (?:platform|product|app)|chatbot|news portal|blog website|landing page|web ?app(?:lication)?|website|web ?site|portfolio site|dashboard)\b/i, 'web'],
    [/\b(android app|ios app|iphone app|mobile app|flutter app|mobile game|game|app)\b/i, 'app'],
    [/\b(logo|brand(?:ing)? kit|branding|poster|flyer|banner|business cards?|brochure|menu card|visiting cards?|ui design|ux design|mockups?|wireframes?|thumbnails?|packaging design|illustrations?|social media (?:posts?|creatives?)|instagram posts?|pitch deck|presentation|ppt|infographics?|t-?shirt designs?|label design|merch(?:andise)? design|stickers?)\b/i, 'design'],
    [/\b(blog posts?|blogs?|articles?|website copy|copywriting|newsletters?|scripts?|captions?|e-?book|content writing|product descriptions?|resume|cv|linkedin profile|press release|translation|ad copy|email campaign|product listings?)\b/i, 'content'],
    [/\b(promo video|voice ?over|podcast editing|motion graphics|intro video|youtube shorts|shorts|youtube videos?|videos?|reels?|video editing|animation)\b/i, 'video'],
  ];

  const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|a couple of)';
  const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const ABS_DATE = new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}(?:,?\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}[\\/.-]\\d{1,2}[\\/.-]\\d{2,4})\\b`, 'gi');
  const DEADLINE_CUE = /\b(by|before|deadline|due|till|until|deliver|ready|launch|live|need(?:ed)? (?:it|this)?|submit|complete|finish|tak|chahiye|timeline)\b/i;
  const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const REL_DATE = /\b(?:(?:by|on|before|till|until)\s+)?(?:(next|this|coming)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\b|\b(tomorrow|day after tomorrow|tonight|today|end of (?:the |this |next )?(?:week|month)|next week|next month|this week(?:end)?|in\s+\d+\s+(?:days?|weeks?|months?)|within\s+(?:\d+|a|one|two|three)\s+(?:days?|weeks?|months?)|kal tak|parso tak|parson tak|agle hafte(?: tak)?|is hafte(?: tak)?|agle mahine(?: tak)?|mahine ke end tak|\d+\s+din(?: mein| me| tak)?)\b/gi;
  const AMOUNT = /(?:₹|rs\.?|inr|\$|usd|€|£)\s?\d[\d,]*(?:\.\d+)?\s*(?:k|lakhs?|lacs?|l|thousand)?(?:\s*-\s*\d[\d,]*\s*(?:k|lakhs?)?)?\b|\b\d[\d,]*\s*(?:hazaar|hazar|hajar|hazār)\b|\b\d[\d,]*(?:\.\d+)?\s*(?:k|lakhs?|lacs?|thousand)?\s*(?:rs\b|rupees|inr|usd|dollars|\/-)/gi;
  const BUDGET_NUM = /\b(?:budget|pay(?:ing)?|price|cost|charge|quote|fees?|rate)\b[^.!?\n]{0,25}?\b(\d[\d,]*\s*(?:k|lakhs?|lacs?|thousand)?(?:\s*-\s*\d[\d,]*\s*(?:k|lakhs?)?)?)(?![\d\/])\b/gi;

  // Vague-term dictionary: [regex, category, slot]
  const VAGUE = [
    [/\b(a\.?s\.?a\.?p|quickly|quick|urgent(?:ly)?|soon|at the earliest|immediately|right away|jaldi(?: se)?|jald|turant|abhi chahiye)\b/gi, 'urgency', 'deadline'],
    [/\b(whenever|no rush|take your time|flexible timeline)\b/gi, 'flexible', 'deadline'],
    [/\b(acc?h+a sa|acha sa|achha sa|sundar|badhiya|mast|zabardast|dhansu|modern type|modern sa|modern|clean|calm|festive|outdated|stand out|warm|royal|cute|minimal(?:istic)?|sleek|elegant|stylish|trendy|premium|classy|attractive|beautiful|nice|cool|catchy|eye-catching|unique|creative|fresh|vibrant|fancy|aesthetic|luxurious|bold|fun|playful|good[- ]looking)\b/gi, 'style', 'design'],
    [/\b(professional|high[- ]quality|better|faster|top[- ]notch|good|great|best|amazing|awesome|perfect|impactful|engaging)\b/gi, 'quality', 'design'],
    [/\b(user[- ]friendly|intuitive|easy to use|seo[- ]friendly|scalable|robust|secure|smooth)\b/gi, 'quality', 'features'],
    [/\b(?:around|about|approx\.?|roughly)\s+\d+\s+(?:posts|pages|screens|products|videos|articles|reels|items)\b|\b\d+\s*-\s*\d+\s+(?:pages|screens)\b/gi, 'quantity', 'scope'],
    [/\b(simple sa|basic sa|normal sa|chhota sa|chota sa|simple|basic|standard|normal)\b/gi, 'simple', 'scope'],
    [/\b(kuch|thode|bahut saare|bohot saare|some|a few|few|several|many|lots of|a lot of|multiple|etc\.?|and so on|and more|everything|all (?:the )?features)\b/gi, 'quantity', 'scope'],
    [/\b(budget is flexible|flexible budget|open budget|budget (?:is )?no issue|kam budget|budget kam|sasta|sasti|kam paise|cheap|affordable|low budget|reasonable|budget[- ]friendly|not too expensive|nominal|minimal cost|best price)\b/gi, 'budget', 'budget'],
    [/\b(jitne (?:bhi )?changes|unlimited (?:revisions|changes)|as many (?:changes|revisions)(?: as needed)?|until (?:i'?m|we'?re|i am|we are) (?:happy|satisfied))\b/gi, 'revisions', 'revisions'],
  ];
  // Phrases where a vague word is just politeness, not a requirement
  const EXCLUDE = /\b(best regards|all the best|good (?:morning|evening|afternoon|day|night)|hope (?:you(?:'re| are)|u r) (?:good|well|doing good)|great day|quick question|nice to (?:meet|e?-?meet|connect)|sounds good|looks good|thank you so much|some time\b(?= to)|good work|great work)\b/gi;
  const LIKE_REF = /\b(?:like|similar to|same as|inspired by|copy of|clone of)\s+(?:the\s+)?((?:[A-Z][\w&'.-]*)(?:\s+[A-Z][\w&'.-]*)?|[a-z0-9-]+\.(?:com|in|io|co|app))/g;

  const FEATURES = /\b(login|log-?in|sign ?up|signup|registration|payment gateway|online payments?|payments?|cart|checkout|search|filters?|contact form|enquiry form|booking|appointments?|live chat|chat|notifications?|admin panel|cms|blog section|gallery|google maps?|maps?|reviews?|ratings?|order tracking|delivery tracking|tracking|multi-?language|whatsapp (?:button|integration)|newsletter signup|analytics|seo|dark mode|wishlist|coupons?|invoices?|online ordering|pay online|online pay\w*|cash on delivery|cod|class schedule|push notifications|subtitles|class booking|membership)\b/gi;
  const SCOPE_COUNT = new RegExp(`\\b${NUM}\\s+(?:[a-z-]+\\s+)?(?:pages?|screens?|sections?|posts?|articles?|blogs?|concepts?|options?|designs?|variations?|videos?|reels?|products?|logos?|banners?|slides?|words?|minutes?|mins?|seconds?|secs?)\\b`, 'gi');
  const PAGE_NAMES = /\b(home|about(?: us)?|contact(?: us)?|services|pricing|gallery|faq|portfolio|team|testimonials|menu|shop|careers)\b/gi;
  const CONTENT_CLIENT = /\b(?:i'?ll|i will|we'?ll|we will|i can|we can|i'?m going to|i shall)\s+(?:send|provide|share|give|supply|upload|email|mail)\b[^.!?\n,;]*/gi;
  const CONTENT_YOU = /\b(?:you|u)\s+(?:will\s+|need to\s+|should\s+|have to\s+|can\s+|please\s+)?(?:write|provide|source|create|arrange|handle)\s+(?:the\s+|all\s+)?(?:content|text|copy|images|photos|pictures)\b/gi;
  const CONTENT_HI = /[^.!?\n,;]{0,30}\b(?:bhej|de|send kar|provide kar|share kar)\s?(?:dunga|dungi|denge|doonga|doongi|dena)\b/gi;
  const CONTENT_PASSIVE = /\b(?:raw footage|footage|content|images|photos|files|text|assets|copy)\s+(?:will be|would be|is being)\s+(?:shared|provided|sent|given|uploaded)\b[^.!?\n,;]*/gi;
  const CONTENT_READY = /\b(?:content|text|copy|images|photos|logo|pictures|script|brief|files?)\s+(?:is\s+|are\s+)?(?:ready|available|attached|done)\b/gi;
  const DESIGN_CONF = /https?:\/\/[^\s)]+|#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|\b(?:brand guidelines|style guide|brand colou?rs?)\b|\b(?:dark|light) (?:mode|theme)\b|\b(?:red|blue|green|black|white|gold(?:en)?|yellow|orange|pink|purple|brown|gr[ae]y|navy|maroon|beige|teal|pastel)(?:\s*(?:and|&|,)\s*(?:red|blue|green|black|white|gold(?:en)?|yellow|orange|pink|purple|brown|gr[ae]y|navy|maroon|beige|teal|pastel))*\s+(?:colou?rs?|theme|palette|tones?)\b|\b(?:colou?rs?|theme|palette)\s*(?:should be|:|-|=|are|is)\s*[a-z#0-9 ,&]+/gi;
  const REVISIONS = new RegExp(`\\b${NUM}\\s+(?:baar\\s+|rounds?\\s+of\\s+)?(?:revisions?|changes|iterations|corrections)\\b|\\b(?:revisions?|changes)\\s*[:=-]\\s*${NUM}\\b`, 'gi');
  const DONE = /\b(?:done when|finished when|complete when|considered (?:done|complete)|final files?(?: in| as)?|deliver(?:ed)? (?:it )?(?:as|in)|go(?:es)? live|live on (?:my|our|the) (?:domain|site)|(?:png|jpe?g|svg|pdf|eps|psd|figma|mp4|mov|docx?|google docs?|source files?|ai files?)(?:\s*(?:,|and|&|\+|\/)\s*(?:png|jpe?g|svg|pdf|eps|psd|figma|mp4|mov|docx?|source files?|ai files?))*\b)/gi;
  const PLATFORM = /\b(android|ios|iphone|both platforms|wordpress|shopify|wix|webflow|squarespace|instagram|youtube|linkedin|facebook|play ?store|app ?store|hosting|my domain|our domain|domain name|aws|vercel|netlify|godaddy|hostinger|react|django|flutter)\b/gi;
  const RESP = /\b(?:(?:i|we|my (?:partner|boss|manager|team|co-?founder)|our (?:team|manager))\s+(?:will\s+|would\s+)?(?:approve|review|sign off|decide|give (?:final )?approval)|approved by [\w ]{2,25}|final approval (?:by|from|with) [\w ]{2,25}|final (?:say|approval|decision) (?:is|will be) (?:with|by) [\w ]{2,25}|point of contact (?:is|will be) [\w ]{2,25})\b/gi;
  const OWNERSHIP = /\b(?:full (?:rights|ownership)|ownership|copyright|ip rights|exclusive rights|(?:i|we) (?:will )?own (?:the|all)[\w ]{0,20}|hand over (?:the )?source (?:code|files))\b/gi;

  // ---------- helpers ----------
  function sentences(text) {
    const out = []; const re = /[^.!?\n]+[.!?]*/g; let m;
    while ((m = re.exec(text))) out.push({ start: m.index, end: m.index + m[0].length });
    return out;
  }
  function sentenceOf(sents, pos) { return sents.find(s => pos >= s.start && pos < s.end) || { start: 0, end: 0 }; }
  function all(re, text) { re.lastIndex = 0; const out = []; let m; while ((m = re.exec(text))) { out.push(m); if (m[0] === '') re.lastIndex++; } return out; }
  function overlaps(a, b) { return a.start < b.end && b.start < a.end; }
  function fmtDate(d) { return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function resolveRelative(phrase, base) {
    if (!base) return null;
    const p = phrase.toLowerCase();
    let m;
    if (/day after tomorrow|pars?on? tak/.test(p)) return [fmtDate(addDays(base, 2))];
    if (/tomorrow|kal tak/.test(p)) return [fmtDate(addDays(base, 1))];
    if ((m = p.match(/(\d+)\s+din/))) return [fmtDate(addDays(base, +m[1]))];
    if (/agle hafte|next week/.test(p)) return ['the week of ' + fmtDate(addDays(base, 7 - base.getDay() + 1))];
    if (/is hafte|this week/.test(p)) return [fmtDate(addDays(base, (5 - base.getDay() + 7) % 7))];
    if (/agle mahine|next month/.test(p)) return [new Date(base.getFullYear(), base.getMonth() + 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })];
    if (/mahine ke end/.test(p)) return [fmtDate(new Date(base.getFullYear(), base.getMonth() + 1, 0))];
    if (/today|tonight/.test(p)) return [fmtDate(base)];
    if ((m = p.match(/(?:in|within)\s+(\d+|a|one|two|three)\s+(day|week|month)/))) {
      const n = { a: 1, one: 1, two: 2, three: 3 }[m[1]] || +m[1];
      const days = m[2] === 'day' ? n : m[2] === 'week' ? 7 * n : 30 * n;
      return [fmtDate(addDays(base, days))];
    }
    if (/end of (?:the |this )?month/.test(p)) return [fmtDate(new Date(base.getFullYear(), base.getMonth() + 1, 0))];
    if (/end of next month/.test(p)) return [fmtDate(new Date(base.getFullYear(), base.getMonth() + 2, 0))];
    if (/end of (?:the |this )?week/.test(p)) return [fmtDate(addDays(base, (5 - base.getDay() + 7) % 7))];
    const wd = WEEKDAYS.findIndex(w => p.includes(w) || new RegExp('\\b' + w.slice(0, 3) + '\\b').test(p));
    if (wd >= 0) {
      let diff = (wd - base.getDay() + 7) % 7; if (diff === 0) diff = 7;
      const first = addDays(base, diff);
      if (/next/.test(p)) return [fmtDate(first), fmtDate(addDays(first, 7))]; // "next Friday" is genuinely ambiguous
      return [fmtDate(first)];
    }
    return null;
  }

  // ---------- chat thread parsing ----------
  // Supports WhatsApp exports ("08/12/2026, 10:15 pm - Name: msg", "[08/12/26, 10:15:02 PM] Name: msg")
  // and simple "Client: / Me:" transcripts. Only the client's own words count as evidence.
  const WA = /^\s*\[?(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4}),?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\]?\s*[-–]?\s*([^:\n]{1,40}):\s?/i;
  const SIMPLE = /^\s*(client|customer|me|you|i|freelancer|designer|developer|agency)\s*[:\-–]\s?/i;
  const FREELANCER = /^(me|you|i|freelancer|designer|developer|agency)$/i;
  function parseThread(text) {
    const lines = []; const re = /[^\n]*(?:\n|$)/g; let m;
    while ((m = re.exec(text)) && m[0] !== '') lines.push({ start: m.index, text: m[0] });
    const segs = []; let cur = null, client = null, any = false;
    for (const ln of lines) {
      let h = ln.text.match(WA), speaker = null, date = null, hlen = 0;
      if (h) { speaker = h[4].trim(); let y = +h[3]; if (y < 100) y += 2000; date = `${y}-${String(h[2]).padStart(2, '0')}-${String(h[1]).padStart(2, '0')}`; hlen = h[0].length; }
      else if ((h = ln.text.match(SIMPLE))) { speaker = h[1]; hlen = h[0].length; }
      if (speaker) {
        any = true;
        if (!client && !FREELANCER.test(speaker)) client = speaker;
        const isClient = /^(client|customer)$/i.test(speaker) || (!FREELANCER.test(speaker) && speaker === client);
        cur = { start: ln.start, hend: ln.start + hlen, end: ln.start + ln.text.length, speaker, isClient, date };
        segs.push(cur);
      } else if (cur) cur.end = ln.start + ln.text.length;
      else { cur = { start: ln.start, hend: ln.start, end: ln.start + ln.text.length, speaker: null, isClient: true, date: null }; segs.push(cur); }
    }
    if (!any) return { isThread: false, client: null, segs: [{ start: 0, hend: 0, end: text.length, isClient: true, date: null }] };
    return { isThread: true, client, segs };
  }
  function mask(text, thread) {
    if (!thread.isThread) return text;
    const a = text.split('');
    for (const s of thread.segs) for (let i = s.start; i < s.end; i++)
      if ((!s.isClient || i < s.hend) && a[i] !== '\n') a[i] = ' ';
    return a.join('');
  }

  // ---------- main ----------
  function analyze(text, opts = {}) {
    const thread = parseThread(text);
    const T = mask(text, thread); // same length & offsets as text; freelancer lines + headers blanked
    const firstDate = (thread.segs.find(s => s.isClient && s.date) || {}).date;
    const msgDate = firstDate || opts.messageDate || null;
    const baseFor = pos => { const s = thread.segs.find(g => pos >= g.start && pos < g.end); const d = (s && s.date) || msgDate; return d ? new Date(d + 'T00:00:00') : null; };
    const msgIndex = pos => thread.segs.findIndex(g => pos >= g.start && pos < g.end);
    const sents = sentences(T);
    const items = [];
    let uid = 0;
    const push = (label, slot, m, extra = {}) => {
      const start = m.index, quote = m[0].replace(/[\s,;:]+$/, '');
      items.push(Object.assign({ id: 'i' + (++uid), label, slot, quote, start, end: start + quote.length, msg: msgIndex(start) }, extra));
    };
    const excluded = all(EXCLUDE, T).map(m => ({ start: m.index, end: m.index + m[0].length }));

    // Deliverable: earliest mention in the client's words decides the kind
    let kind = 'unknown', best = null;
    for (const [re, k] of DELIVERABLES) { re.lastIndex = 0; const m = re.exec(T); if (m && (!best || m.index < best.m.index)) best = { m, k }; }
    if (best) {
      kind = best.k; const m = best.m;
      const after = T.slice(m.index + m[0].length).match(/^[ \t]+for[ \t]+(?:my|our|a|an|the)[ \t]+[\w'-]+(?:[ \t]+(?!by\b|in\b|and\b|with\b|on\b)[\w'-]+)?/i);
      const mm = { index: m.index, 0: m[0] + (after ? after[0] : '') };
      push('confirmed', 'deliverable', mm, { value: cap(mm[0].trim()) });
    }

    for (const m of all(SCOPE_COUNT, T)) push('confirmed', 'scope', m, { value: m[0] });
    for (const s of sents) {
      const seg = T.slice(s.start, s.end);
      if (/\bpages?\b/i.test(seg)) { const names = all(PAGE_NAMES, seg); if (names.length >= 2) {
        const a = names[0].index, b = names[names.length - 1].index + names[names.length - 1][0].length;
        push('confirmed', 'scope', { index: s.start + a, 0: seg.slice(a, b) }, { value: 'Pages: ' + names.map(n => cap(n[0])).join(', ') }); } }
    }
    if (!(SKIP[kind] || []).includes('features')) for (const m of all(FEATURES, T)) push('confirmed', 'features', m, { value: cap(m[0]) });
    for (const m of all(CONTENT_CLIENT, T)) push('confirmed', 'content', m, { value: 'Client supplies: ' + m[0].replace(/^.*?\b(send|provide|share|give|supply|upload|email|mail)\b\s*/i, '').trim() });
    for (const m of all(CONTENT_YOU, T)) push('confirmed', 'content', m, { value: 'Freelancer supplies the content' });
    for (const m of all(CONTENT_READY, T)) push('confirmed', 'content', m, { value: cap(m[0]) });
    for (const m of all(CONTENT_PASSIVE, T)) push('confirmed', 'content', m, { value: 'Client supplies: ' + m[0].split(/\s+(?:will|would|is)\s/)[0] });
    for (const m of all(CONTENT_HI, T)) { const q = m[0].replace(/^\s+/, ''); push('confirmed', 'content', { index: m.index + (m[0].length - q.length), 0: q }, { value: 'Client supplies: ' + q.replace(/\b(main|mai|hum|ham)\b/gi, '').replace(/\s?(bhej|de|send kar|provide kar|share kar)\s?\w+$/i, '').replace(/\s+/g, ' ').trim() }); }
    for (const m of all(DESIGN_CONF, T)) push('confirmed', 'design', m, { value: m[0].trim() });
    for (const m of all(RESP, T)) push('confirmed', 'responsibilities', m, { value: cap(m[0]) });
    for (const m of all(OWNERSHIP, T)) push('confirmed', 'ownership', m, { value: cap(m[0]) });
    for (const m of all(REVISIONS, T)) push('confirmed', 'revisions', m, { value: m[0] });
    for (const m of all(DONE, T)) push('confirmed', 'done', m, { value: cap(m[0]) });
    if (!(SKIP[kind] || []).includes('platform')) for (const m of all(PLATFORM, T)) push('confirmed', 'platform', m, { value: cap(m[0]) });

    const amounts = all(AMOUNT, T).concat(all(BUDGET_NUM, T).map(m => { const i = m[0].lastIndexOf(m[1]); return { index: m.index + i, 0: m[1] }; }));
    for (const m of amounts) push('confirmed', 'budget', m, { value: m[0].replace(/[\s,;:]+$/, ''), amount: true });
    for (const m of all(/\b(?:\d{1,3}\s?%\s*(?:advance|upfront|in advance)|advance payment|half (?:in )?advance|pay(?:ment)? (?:on|after) delivery|milestone payments?)\b/gi, T))
      push('confirmed', 'budget', m, { value: 'Payment terms: ' + m[0] });

    for (const m of all(ABS_DATE, T)) {
      const s = sentenceOf(sents, m.index), seg = T.slice(s.start, s.end);
      if (DEADLINE_CUE.test(seg)) push('confirmed', 'deadline', m, { value: m[0], date: true });
      else push('unclear', 'deadline', m, { cat: 'datecheck', note: 'A date is mentioned, but not clearly as the deadline.' });
    }
    for (const m of all(REL_DATE, T)) {
      const q = m[0];
      if (/^(?:mon|tue|wed|thu|fri|sat|sun)$/i.test(q.trim())) continue; // bare abbreviations are too risky
      const res = resolveRelative(q, baseFor(m.index));
      const s = sentenceOf(sents, m.index), seg = T.slice(s.start, s.end);
      if (DEADLINE_CUE.test(seg) || /^(by|before|till|until|within|in)\b|tak$/i.test(q)) push('confirmed', 'deadline', m, { value: q + (res ? ` (≈ ${res.join(' or ')})` : ''), relative: true });
      push('unclear', 'deadline', m, { cat: 'reldate', resolved: res, note: res ? (res.length > 1 ? `Could mean ${res.join(' or ')}.` : `Resolves to ${res[0]} from the message date — confirm.`) : 'Relative date — depends on when the message was sent.' });
    }

    // Vague terms
    const vague = [];
    const EXTRA = (opts.extraVague || []).filter(x => x && x.term && x.term.length > 1).map(x => [new RegExp('(?<![\\p{L}\\p{N}])(' + x.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![\\p{L}\\p{N}])', 'giu'), x.cat || 'quality', x.slot || 'design']);
    for (const [re, cat, slot] of VAGUE.concat(EXTRA)) for (const m of all(re, T)) {
      const span = { start: m.index, end: m.index + m[0].length };
      if (excluded.some(e => overlaps(e, span))) continue;
      vague.push({ start: span.start, end: span.end, cat, slot });
    }
    for (const m of all(LIKE_REF, T)) {
      if (/^(this|that|these|those|it|the)$/i.test(m[1])) continue;
      vague.push({ start: m.index, end: m.index + m[0].length, cat: 'likeref', slot: kind === 'design' ? 'design' : 'features', ref: m[1] });
    }
    vague.sort((a, b) => a.start - b.start || b.end - a.end);
    const merged = [];
    for (const v of vague) {
      const prev = merged[merged.length - 1];
      if (prev && v.start < prev.end) continue;
      if (prev && /^\s*(?:and|,|&|or|\s)\s*$/i.test(T.slice(prev.end, v.start)) && v.cat !== 'likeref' && prev.cat !== 'likeref' && v.cat !== 'urgency' && prev.cat !== 'urgency') { prev.end = v.end; prev.cats.push(v.cat); continue; }
      merged.push(Object.assign({ cats: [v.cat] }, v));
    }
    const hasAmount = amounts.length > 0;
    for (const v of merged) {
      const s = sentenceOf(sents, v.start), seg = T.slice(s.start, s.end), after = T.slice(v.end, s.end);
      if (v.cat === 'urgency' && (all(ABS_DATE, seg).length || all(REL_DATE, seg).length)) continue;
      if (v.cat === 'budget' && hasAmount && !/flexible|open|no issue/i.test(T.slice(v.start, v.end))) continue;
      SCOPE_COUNT.lastIndex = 0;
      if (v.cat === 'simple' && v.cats.length === 1 && (SCOPE_COUNT.test(after) || /:\s*\w+|\w+,\s*\w+,?\s*(?:and)?\s*\w+/.test(after))) { SCOPE_COUNT.lastIndex = 0; continue; }
      SCOPE_COUNT.lastIndex = 0;
      const cat = v.cats.includes('style') ? 'style' : v.cat;
      push('unclear', cat === 'style' ? 'design' : v.slot, { index: v.start, 0: text.slice(v.start, v.end) }, { cat, ref: v.ref });
    }

    // De-duplicate
    const seen = new Set();
    const deduped = items.filter(it => { const k = it.label + it.slot + it.start + ':' + it.end; if (seen.has(k)) return false; seen.add(k); return true; });
    const pageSpans = deduped.filter(it => it.slot === 'scope' && /^Pages:/.test(it.value || ''));
    let final = deduped.filter(it => !(it.label === 'confirmed' && deduped.some(o => o !== it && o.label === 'confirmed' && o.slot === it.slot && o.start <= it.start && o.end >= it.end && (o.end - o.start) > (it.end - it.start))))
      .filter(it => !(it.slot === 'features' && pageSpans.some(p => overlaps(p, it))))
      .filter(it => !(it.slot === 'budget' && it.amount && deduped.some(o => o !== it && o.slot === 'budget' && o.amount && overlaps(o, it) && (o.end - o.start) > (it.end - it.start))));

    // Conflicts: two different deadlines / amounts. Same message => both Unclear. Later message => newer wins.
    for (const slot of ['deadline', 'budget']) {
      const vals = final.filter(it => it.label === 'confirmed' && it.slot === slot && (slot === 'budget' ? it.amount : it.date));
      const norm = v => v.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (new Set(vals.map(v => norm(v.quote))).size < 2) continue;
      const lastMsg = Math.max(...vals.map(v => v.msg));
      for (const v of vals) {
        if (thread.isThread && v.msg < lastMsg) { v.label = 'superseded'; v.note = 'Replaced by a later client message.'; }
        else if (vals.filter(o => o.msg === v.msg).length > 1 && new Set(vals.filter(o => o.msg === v.msg).map(o => norm(o.quote))).size > 1) { v.label = 'unclear'; v.cat = 'conflict'; v.others = vals.filter(o => o !== v && o.msg === v.msg).map(o => o.quote); v.note = 'Conflicts with: ' + v.others.map(q => `“${q}”`).join(', '); }
      }
    }
    // Unclear wording later answered by a concrete value (e.g. "ASAP" ... later "by 20 Jan")
    for (const it of final) {
      if (it.label !== 'unclear' || !['urgency', 'budget', 'flexible', 'reldate'].includes(it.cat)) continue;
      const ans = final.find(o => o.label === 'confirmed' && o.slot === it.slot && (o.date || o.amount) && o !== it);
      if (ans) { it.label = 'resolved'; it.note = `Answered: “${ans.quote}”`; }
    }

    // ---- QUOTE VERIFIER: an item without a verbatim source cannot exist ----
    const verified = []; let dropped = 0;
    for (const it of final) {
      const ok = text.slice(it.start, it.end) === it.quote && T.slice(it.start, it.end) === it.quote; // must be the client's words
      if (ok) { it.verified = true; verified.push(it); } else dropped++;
    }
    verified.sort((a, b) => a.start - b.start);
    const applicable = SLOTS.filter(s => !(SKIP[kind] || []).includes(s.id));
    const missing = applicable.filter(s => !verified.some(it => it.label === 'confirmed' && it.slot === s.id))
      .map(s => ({ id: 'm-' + s.id, label: 'missing', slot: s.id }));
    return { text, kind, items: verified, missing, slots: applicable, dropped, messageDate: msgDate, thread: { isThread: thread.isThread, client: thread.client, messages: thread.segs.filter(s => s.isClient).length } };
  }

  function finalizeMissing(r) {
    r.missing = r.slots.filter(s => !r.items.some(it => it.label === 'confirmed' && it.slot === s.id)).map(s => ({ id: 'm-' + s.id, label: 'missing', slot: s.id }));
    return r;
  }
  // When should the rules ask for help? (rules-first, AI-fallback)
  function confidence(r) {
    const reasons = [];
    const words = (r.text.match(/[\p{L}]+/gu) || []).length;
    if (r.kind === 'unknown') reasons.push('Could not tell what is being made');
    if (/[\u0900-\u097F]/.test(r.text)) reasons.push('Devanagari text — rules cover English/Hinglish only');
    const hits = r.items.length;
    if (words > 35 && hits < 3) reasons.push(`Long request (${words} words) but only ${hits} rule matches`);
    else if (words > 80 && hits / words < 0.05) reasons.push('Few rule matches for the length of the request');
    return { low: reasons.length > 0, reasons };
  }
  // Merge AI candidates. Each must be an exact substring of the CLIENT's words, or it is blocked.
  const LABELS = ['confirmed', 'unclear'], CATS = ['style', 'quality', 'urgency', 'flexible', 'simple', 'quantity', 'budget', 'revisions', 'likeref', 'reldate', 'datecheck', 'conflict', 'other'];
  function mergeAI(r, cands) {
    const T = mask(r.text, parseThread(r.text)); let added = 0, blocked = 0, uid = 0;
    for (const c of Array.isArray(cands) ? cands : []) {
      if (!c || typeof c.quote !== 'string' || !SLOT_NAME[c.slot] || !LABELS.includes(c.label)) { blocked++; continue; }
      const quote = c.quote.trim(); if (quote.length < 2 || quote.length > 160) { blocked++; continue; }
      let i = -1, from = 0, pos;
      while ((pos = T.indexOf(quote, from)) >= 0) { if (r.text.slice(pos, pos + quote.length) === quote) { i = pos; break; } from = pos + 1; }
      if (i < 0) { blocked++; continue; }
      const span = { start: i, end: i + quote.length };
      if (r.items.some(o => o.slot === c.slot && overlaps(o, span))) continue; // rules already have it
      if (!r.slots.some(s => s.id === c.slot)) continue;
      r.items.push({ id: 'ai' + (++uid), label: c.label, slot: c.slot, quote, start: i, end: i + quote.length, value: typeof c.value === 'string' ? c.value.slice(0, 120) : undefined, cat: CATS.includes(c.cat) ? c.cat : (c.label === 'unclear' ? 'other' : undefined), verified: true, ai: true });
      added++;
    }
    r.items.sort((a, b) => a.start - b.start);
    r.ai = { added, blocked };
    if (r.kind === 'unknown') { // let a verified AI deliverable decide the job type (via its English value)
      const d = r.items.find(it => it.ai && it.slot === 'deliverable' && it.label === 'confirmed' && it.value);
      if (d) for (const [re, k] of DELIVERABLES) { re.lastIndex = 0; if (re.test(d.value)) { r.kind = k; r.slots = SLOTS.filter(s => !(SKIP[k] || []).includes(s.id)); r.items = r.items.filter(it => r.slots.some(s => s.id === it.slot)); break; } }
    }
    return finalizeMissing(r);
  }

  // Exposed for the demo "tamper test": feed a fabricated item through the same verifier.
  function verify(result, item) { return result.text.slice(item.start, item.end) === item.quote && mask(result.text, parseThread(result.text)).slice(item.start, item.end) === item.quote; }

  // ---------- questions ----------
  const MISSING_Q = {
    deliverable: () => 'What exactly do you need me to make (website, app, logo, content, video…)?',
    scope: k => ({ service: 'Which channels, and for how long (e.g. 3 months)? How many posts/campaigns?', web: 'How many pages do you need, and which ones (e.g. Home, About, Services, Contact)?', app: 'Which screens do you need, and roughly how many?', design: 'How many initial concepts/options would you like to see?', content: 'How many pieces do you need, and roughly how long each (word count)?', video: 'How many videos, and what length for each?' }[k] || 'How big is the job — how many pages, screens or items?'),
    features: k => k === 'app' ? 'What must the app do — e.g. login, search, cart, payments, order tracking, notifications?' : 'What must it do — e.g. contact form, booking, payments, login, admin panel?',
    content: () => 'Who will provide the text, images and logo — you or me?',
    design: () => 'Do you have a style in mind — brand colours, fonts, or 2–3 reference examples you like?',
    responsibilities: () => 'Who on your side will review and give final approval?',
    deadline: () => 'What is the exact deadline, and do you need anything earlier (milestones)?',
    budget: () => 'What budget do you have in mind, and how would you like to handle payment (e.g. advance + on delivery)?',
    revisions: () => 'How many rounds of revisions should be included?',
    done: k => ({ service: 'How will we measure success — leads, traffic, followers or sales? Any target number?', web: 'When do we call it done — live on your domain, or handed over as files?', app: 'Is it done when it is live on the Play Store/App Store, or when you receive a working build?', design: 'Which final file formats do you need (e.g. PNG, SVG, PDF, source file)?', content: 'In what form should the final content be delivered (Google Doc, published on your site, SEO-ready)?', video: 'What final format and resolution do you need?' }[k] || 'How will we know the work is finished?'),
    platform: k => ({ service: 'Which platforms/accounts will we work on, and will I get access?', app: 'Android, iOS, or both?', web: 'Do you already have a domain and hosting, or should I arrange them?', content: 'Where will this be published?', video: 'Which platform is it for (YouTube, Instagram Reels, etc.)?' }[k] || 'Where will it run or be published?'),
    ownership: () => 'Should full rights and source files transfer to you after the final payment?',
  };
  function unclearQ(it) {
    const q = it.quote;
    switch (it.cat) {
      case 'urgency': return `You mentioned "${q}" — what exact date do you need it by?`;
      case 'flexible': return `You said "${q}" — is there still a target date I should plan around?`;
      case 'style': return `You said "${q}" — could you share 2–3 examples that feel "${q}" to you?`;
      case 'quality': return `You said "${q}" — what would make it "${q}" for you? Any example or measurable expectation?`;
      case 'simple': return `You said "${q}" — can you list exactly which pages/features you need?`;
      case 'quantity': return `You said "${q}" — how many exactly, or can you list them?`;
      case 'budget': return `You said "${q}" — what budget range do you have in mind?`;
      case 'revisions': return `You said "${q}" — can we agree on a fixed number of revision rounds?`;
      case 'likeref': return `You said "${q}" — which specific features or parts of ${it.ref} do you want?`;
      case 'reldate': return it.resolved ? (it.resolved.length > 1 ? `You said "${q}" — do you mean ${it.resolved.join(' or ')}?` : `You said "${q}" — just confirming, that's ${it.resolved[0]}, right?`) : `You said "${q}" — which exact date is that?`;
      case 'conflict': return `You mentioned ${[q].concat(it.others || []).map(x => '"' + x + '"').join(' and ')} — which one is correct?`;
      case 'datecheck': return `You mentioned "${q}" — is that the final deadline?`;
      case 'other': return `You said "${q}" — could you be more specific?`;
      default: return `Could you clarify "${q}"?`;
    }
  }

  const MISSING_HI = {
    deliverable: () => 'Exactly kya banana hai — website, app, logo ya kuch aur?',
    scope: k => ({ service: 'Kaun se channels, aur kitne time ke liye (jaise 3 mahine)? Kitne posts/campaigns?', web: 'Kitne pages chahiye, aur kaun-kaun se (Home, About, Services, Contact)?', app: 'Kaun-kaun si screens chahiye, roughly kitni?', design: 'Shuru mein kitne concepts/options dekhna chahenge?', content: 'Kitne pieces chahiye, aur har ek kitna lamba (word count)?', video: 'Kitne videos, aur har ek ki length kitni?' }[k] || 'Kaam kitna bada hai — kitne pages, screens ya items?'),
    features: k => k === 'app' ? 'App mein kya-kya hona chahiye — login, search, cart, payments, order tracking, notifications?' : 'Isme kya-kya features chahiye — contact form, booking, payments, login, admin panel?',
    content: () => 'Text, images aur logo kaun dega — aap ya main?',
    design: () => 'Koi style socha hai — brand colours, fonts, ya 2–3 reference examples jo aapko pasand hon?',
    responsibilities: () => 'Aapki side se final approval kaun dega?',
    deadline: () => 'Exact deadline kya hai? Beech mein koi milestone chahiye?',
    budget: () => 'Budget kitna socha hai, aur payment kaise karenge (advance + delivery pe)?',
    revisions: () => 'Kitne rounds of revisions include karein?',
    done: k => ({ service: 'Success kaise measure karenge — leads, traffic, followers ya sales? Koi target number?', web: 'Kaam "done" kab maanenge — aapke domain pe live hone pe, ya files handover pe?', app: 'Done kab maanenge — Play Store/App Store pe live hone pe, ya working build milne pe?', design: 'Final files kis format mein chahiye (PNG, SVG, PDF, source file)?', content: 'Final content kis form mein chahiye (Google Doc, website pe published, SEO-ready)?', video: 'Final format aur resolution kya chahiye?' }[k] || 'Kaam complete kab maana jayega?'),
    platform: k => ({ service: 'Kaun se platforms/accounts pe kaam hoga, aur access milega?', app: 'Android, iOS, ya dono?', web: 'Domain aur hosting already hai, ya main arrange karun?', content: 'Ye kahan publish hoga?', video: 'Kis platform ke liye hai (YouTube, Instagram Reels, etc.)?' }[k] || 'Ye kahan chalega ya publish hoga?'),
    ownership: () => 'Final payment ke baad saare rights aur source files aapke — theek hai?',
  };
  function unclearHi(it) {
    const q = it.quote, A = `Aapne "${q}" bola`;
    switch (it.cat) {
      case 'urgency': return `${A} — exact kis date tak chahiye?`;
      case 'flexible': return `${A} — phir bhi koi target date rakh lein?`;
      case 'style': return `${A} — 2–3 examples share kar sakte hain jo aapko "${q}" lagte hain?`;
      case 'quality': return `${A} — aapke liye "${q}" ka matlab kya hai? Koi example?`;
      case 'simple': return `${A} — exactly kaun se pages/features chahiye, list kar denge?`;
      case 'quantity': return `${A} — exactly kitne?`;
      case 'budget': return `${A} — budget range kitni hai?`;
      case 'revisions': return `${A} — fixed number of revision rounds decide kar lein?`;
      case 'likeref': return `${A} — ${it.ref} ke kaun se specific features chahiye?`;
      case 'reldate': return it.resolved ? (it.resolved.length > 1 ? `${A} — matlab ${it.resolved.join(' ya ')}?` : `${A} — matlab ${it.resolved[0]}, right?`) : `${A} — exact date kya hogi?`;
      case 'conflict': return `Aapne ${[q].concat(it.others || []).map(x => '"' + x + '"').join(' aur ')} dono bola — kaunsa sahi hai?`;
      case 'datecheck': return `Aapne "${q}" mention kiya — kya ye final deadline hai?`;
      default: return `"${q}" thoda clear kar denge?`;
    }
  }
  function questions(result, state = {}, lang = 'en') {
    const UQ = lang === 'hi' ? unclearHi : unclearQ, MQ = lang === 'hi' ? MISSING_HI : MISSING_Q;
    const out = [];
    for (const it of result.items) if (labelOf(it, state) === 'unclear') out.push(UQ(it));
    const unclearSlots = new Set(result.items.filter(it => labelOf(it, state) === 'unclear').map(it => it.slot));
    for (const m of result.missing) {
      if (state[m.id] === 'dismissed') continue;
      if (confirmedFor(result, m.slot, state).length) continue;
      if (unclearSlots.has(m.slot)) continue; // already asked via the unclear item
      out.push(MQ[m.slot](result.kind));
    }
    return [...new Set(out)];
  }
  function labelOf(it, state) { return state[it.id] || it.label; }
  function confirmedFor(result, slot, state) { return result.items.filter(it => it.slot === slot && labelOf(it, state) === 'confirmed'); }

  // ---------- brief (built ONLY from confirmed items) ----------
  function brief(result, state = {}) {
    const conf = result.items.filter(it => labelOf(it, state) === 'confirmed');
    const d = conf.find(it => it.slot === 'deliverable');
    const lines = [`# Project Brief — ${d ? d.value : 'Untitled project'}`, '', '_Built only from what the client stated. Every line quotes the client’s own words._', ''];
    for (const s of result.slots) {
      const its = conf.filter(it => it.slot === s.id); if (!its.length) continue;
      lines.push(`## ${s.name}`);
      const seenV = new Set();
      for (const it of its) { const v = it.value || it.quote; if (seenV.has(v.toLowerCase())) continue; seenV.add(v.toLowerCase());
        lines.push(`- ${v} — “${it.quote}”${state[it.id] === 'confirmed' && it.label !== 'confirmed' ? ' _(accepted by you)_' : ''}${it.relative ? ' _(relative date — confirm exact day)_' : ''}`); }
      lines.push('');
    }
    const open = [];
    for (const it of result.items) if (labelOf(it, state) === 'unclear') open.push(`- ${SLOT_NAME[it.slot]}: “${it.quote}” is unclear`);
    for (const m of result.missing) if (state[m.id] !== 'dismissed' && !confirmedFor(result, m.slot, state).length) open.push(`- ${SLOT_NAME[m.slot]}: not stated`);
    if (open.length) lines.push('## Still open — not part of the agreed scope yet', ...open, '');
    return lines.join('\n');
  }

  const api = { analyze, questions, brief, verify, confidence, mergeAI, SLOTS, SLOT_NAME, labelOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BriefReady = api;
})(this);
