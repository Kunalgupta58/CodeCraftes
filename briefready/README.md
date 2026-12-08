# BriefReady — verified project briefs from messy client requests
Paste a client request (email, WhatsApp, or a full WhatsApp chat export) → **Confirmed / Unclear / Missing**, every point tied to a verified quote → clarifying questions (English or Hinglish) → a brief built **only** from confirmed details.

## Why it can't hallucinate
1. Evidence-first data model: every item stores the exact quote + character offsets.
2. Quote verifier: each item is re-checked against the original *and* against the client-only view of a chat; anything else is blocked (try the in-app Tamper test).
3. Brief generator reads Confirmed items only. Missing items come from a fixed 12-slot checklist.
4. Rule engine, no AI, no network, nothing stored. Runs in the browser.

## Features
- Vague-word detection (English + Hinglish: "jaldi", "accha sa", "kal tak", "15 hazaar"…) with context checks (e.g. "ASAP" is fine if a date follows).
- WhatsApp chat import: detects the client, ignores the freelancer's lines, resolves "kal tak"/"next Friday" from each message's own date, and lets a later message override an earlier one ("Actually budget 25k").
- Conflict detection inside one message ("by 10 Jan… deadline 15 Jan").
- Completeness score, relabel/dismiss, Copy or WhatsApp-send the questions, Download the brief as .md.
- Live evaluation on 30 hand-labelled requests, in the browser.

## Evaluation (`node evalset.js`)
| Metric | Target | Set A (20, used for rules) | Set B blind run | Set B after fixes |
|---|---|---|---|---|
| Quotes verbatim | 100% | 100% | 100% | 100% |
| Invented facts in brief | 0 | 0 | 0 | 0 |
| Vague-term recall | ≥85% | 100% | 55.6% | 94.4% |
| Vague-flag precision | ≥59% | 96.4% | 100% | 100% |
| Confirmed precision | ≥90% | 100% | 96.9% | 97.4% |
| Confirmed recall | ≥80% | 100% | 81.6% | 100% |
| Missing-slot recall | ≥80% | 100% | 98.7% | 98.7% |

Set B was written after the rules were frozen and scored blind once (55.6% vague recall); then it was used to fix gaps, so "after fixes" is no longer blind. Small team-written sets are indicative only; the next step is the team's real collected requests.

## Hybrid engine (rules first, AI fallback)
```
request → cache (localStorage, keyed by text hash) → rule engine (17 ms, offline)
        → rules unsure? (unknown job type, Devanagari, long text with few matches)
        → AI fallback /api/analyze (OpenAI | Gemini | Claude) → proposes {slot,label,quote}
        → SAME quote verifier (exact substring of the client's words) → merge, tag "AI-suggested · verified"
        → result cached; "Learn this word" adds AI-found vague terms to your dictionary,
          so the rules catch them next time without any API call
```
The AI never writes the brief and never decides on its own. Phone numbers and emails are masked before sending. The switch is off by default.

### Enable the AI fallback on Vercel
Project → Settings → Environment Variables → add ONE of:
`OPENAI_API_KEY`, `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` (optional `AI_MODEL`). Redeploy.
Without a key the app works fully on rules; the AI switch shows as unavailable.

## Run / deploy
Open `index.html` (rules only), or `npx vercel dev` for the AI function locally. Tests: `node test.js`, `node evalset.js`.
Deploy (static, no build): `npx vercel --prod`, or drag the folder onto app.netlify.com/drop, or a Render Static Site.
