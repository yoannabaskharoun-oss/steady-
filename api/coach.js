// Steady written review (optional).
// Runs as a Vercel serverless function at /api/coach.
// Steady's Coach tab already analyses everything on the student's device with built-in rules.
// This function turns that summary into a short, tutor-style written review using a
// text-generation model of YOUR choice (any OpenAI-compatible /chat/completions endpoint,
// including a self-hosted one). It uses the same environment variables as api/generate.js:
//   QS_BASE_URL, QS_API_KEY, QS_MODEL, QS_ALLOWED_ORIGIN, QS_DAILY_LIMIT

const hits = new Map();

export default async function handler(req, res) {
  const origin = process.env.QS_ALLOWED_ORIGIN || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  if (origin !== '*' && req.headers.origin && req.headers.origin !== origin) {
    return res.status(403).json({ error: 'Origin not allowed' });
  }

  const { QS_BASE_URL, QS_API_KEY, QS_MODEL } = process.env;
  if (!QS_BASE_URL || !QS_MODEL) return res.status(501).json({ error: 'Service is not configured' });

  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const key = 'coach|' + ip + '|' + new Date().toISOString().slice(0, 10);
  const limit = Math.max(1, Math.round(Number(process.env.QS_DAILY_LIMIT || 40) / 4)); // reviews are bigger, allow fewer
  hits.set(key, (hits.get(key) || 0) + 1);
  if (hits.get(key) > limit) return res.status(429).json({ error: 'Daily limit reached' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const summary = JSON.stringify(body.summary || {}).slice(0, 16000);

  const system = [
    'You are a supportive, honest study coach for a Queensland senior secondary student (Years 11-12, QCE/ATAR).',
    'You receive a JSON summary of their logged study: hours against weekly, monthly and yearly goals, hours per subject,',
    'focus ratings (1-5), upcoming internal assessment deadlines, syllabus progress, recall and mistake-log data, recent session notes,',
    'and findings already computed by rules.',
    'Write a review of 180-280 words in plain English, addressed to the student as "you", in 4 short paragraphs:',
    '1) an honest overall verdict on whether they are doing enough this week, this month and this year, using their numbers;',
    '2) what is going well, specifically;',
    '3) the two or three most important things to change, each with a concrete action for the next few days;',
    '4) a plan for their next session and one encouraging sentence that is earned by the data, not generic.',
    'Never invent numbers that are not in the summary. Do not promise any ATAR or result.',
    'If the data suggests very long hours or tiredness, recommend rest and sleep. If notes suggest distress, gently suggest talking to a trusted adult or school counsellor.',
    'No headings, no bullet points, no emoji.'
  ].join(' ');

  try {
    const r = await fetch(QS_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(QS_API_KEY ? { Authorization: 'Bearer ' + QS_API_KEY } : {}) },
      body: JSON.stringify({ model: QS_MODEL, temperature: 0.4, messages: [{ role: 'system', content: system }, { role: 'user', content: summary }] })
    });
    if (!r.ok) return res.status(502).json({ error: 'Provider error ' + r.status });
    const data = await r.json();
    const feedback = String(data?.choices?.[0]?.message?.content || '').trim().slice(0, 4000);
    if (!feedback) return res.status(502).json({ error: 'Empty response' });
    return res.status(200).json({ feedback });
  } catch (e) {
    return res.status(500).json({ error: 'Could not write a review' });
  }
}
