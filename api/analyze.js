// Vercel serverless function: AI fallback for BriefReady.
// The AI only PROPOSES items. The browser re-verifies every quote against the client's text,
// so a hallucinated or paraphrased "fact" can never reach the brief.
// Env: set ONE of ANTHROPIC_API_KEY | OPENAI_API_KEY | GEMINI_API_KEY. Optional: AI_MODEL.

const SLOTS = ['deliverable', 'scope', 'features', 'content', 'design', 'responsibilities', 'deadline', 'budget', 'revisions', 'done', 'platform', 'ownership'];
const CATS = ['style', 'quality', 'urgency', 'flexible', 'simple', 'quantity', 'budget', 'revisions', 'likeref', 'reldate', 'other'];

const SYSTEM = `You help freelancers review a client's project request. Extract requirement evidence.
Return ONLY JSON: {"items":[{"slot":"...","label":"confirmed|unclear","quote":"...","value":"...","cat":"..."}]}
Rules:
- slot is one of: ${SLOTS.join(', ')}.
- "confirmed" = stated explicitly, clear enough to act on without guessing. "unclear" = the topic is touched but the wording is vague, subjective, relative or open-ended.
- quote MUST be copied character-for-character from the CLIENT's text (shortest span that proves the point, max 80 chars). Never paraphrase, translate, fix spelling or change case.
- value: a short normalised English summary of a confirmed item (e.g. "5 pages", "₹25,000", "Android + iOS").
- cat (only for unclear): one of ${CATS.join(', ')}.
- Never infer anything that is not written. Missing information is NOT an item.
- If it is a chat, ignore lines written by the freelancer; only the client's words count.
- Text may be English, Hindi (Devanagari) or Hinglish.`;

const pii = t => t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone]');

async function callAI(text, known) {
  const user = `Client text:\n"""\n${text}\n"""\nAlready found by rules (skip these): ${JSON.stringify(known).slice(0, 2000)}`;
  const model = process.env.AI_MODEL;
  if (process.env.ANTHROPIC_API_KEY) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: model || 'claude-haiku-5-5', max_tokens: 1500, temperature: 0, system: SYSTEM, messages: [{ role: 'user', content: user }] }),
    });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
    return { provider: 'anthropic', raw: j.content?.map(c => c.text || '').join('') };
  }
  if (process.env.OPENAI_API_KEY) {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: model || 'gpt-4o-mini', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] }),
    });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
    return { provider: 'openai', raw: j.choices?.[0]?.message?.content };
  }
  if (process.env.GEMINI_API_KEY) {
    const m = model || 'gemini-2.5-flash';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
    });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
    return { provider: 'gemini', raw: j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') };
  }
  return null;
}

function parse(raw) {
  if (!raw) return [];
  const s = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
  let j; try { j = JSON.parse(s); } catch { return []; }
  return (Array.isArray(j.items) ? j.items : []).slice(0, 60).filter(i => i && SLOTS.includes(i.slot) && ['confirmed', 'unclear'].includes(i.label) && typeof i.quote === 'string')
    .map(i => ({ slot: i.slot, label: i.label, quote: String(i.quote).slice(0, 160), value: typeof i.value === 'string' ? i.value.slice(0, 120) : undefined, cat: CATS.includes(i.cat) ? i.cat : undefined }));
}

module.exports = async (req, res) => {
  const enabled = !!(process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ enabled });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!enabled) return res.status(503).json({ error: 'AI fallback not configured on this deployment' });
  let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const text = body && typeof body.text === 'string' ? body.text : '';
  if (!text.trim() || text.length > 8000) return res.status(400).json({ error: 'text must be 1–8000 characters' });
  try {
    const out = await callAI(pii(text), Array.isArray(body.known) ? body.known.slice(0, 60) : []);
    return res.status(200).json({ provider: out.provider, items: parse(out.raw) });
  } catch (e) {
    return res.status(502).json({ error: 'AI provider error: ' + String(e.message || e).slice(0, 200) });
  }
};
