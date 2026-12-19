// Steady question service (optional).
// Runs as a Vercel serverless function at /api/generate.
// It sends the student's notes to a text-generation model of YOUR choice and returns
// { questions: [ { q, a }, ... ] }. Steady works fine without this file: it falls back
// to the built-in rule-based generator that runs in the browser.
//
// Works with any provider that offers an OpenAI-compatible /chat/completions endpoint,
// including self-hosted models (e.g. Ollama or vLLM on your own server).
//
// Set these in Vercel > Project > Settings > Environment Variables:
//   QS_BASE_URL   e.g. https://your-provider.example.com/v1   (no trailing /chat/completions)
//   QS_API_KEY    your provider key (leave unset for a self-hosted model with no key)
//   QS_MODEL      the model name your provider expects
//   QS_ALLOWED_ORIGIN  optional, e.g. https://steady.vercel.app  (blocks other websites from using your key)
//   QS_DAILY_LIMIT     optional, requests allowed per visitor IP per day (default 40)

const hits = new Map(); // simple per-instance limiter; resets when the function cold-starts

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
  if (!QS_BASE_URL || !QS_MODEL) return res.status(501).json({ error: 'Question service is not configured' });

  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const day = new Date().toISOString().slice(0, 10);
  const key = ip + '|' + day;
  const limit = Number(process.env.QS_DAILY_LIMIT || 40);
  hits.set(key, (hits.get(key) || 0) + 1);
  if (hits.get(key) > limit) return res.status(429).json({ error: 'Daily limit reached' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const text = String(body.text || '').slice(0, 24000);
  const subject = String(body.subject || '').slice(0, 60);
  const count = Math.min(30, Math.max(5, Number(body.count) || 15));
  if (text.trim().split(/\s+/).length < 30) return res.status(400).json({ error: 'Not enough text' });

  const system =
    'You write revision questions for Queensland senior students (Years 11-12). ' +
    'Use ONLY facts stated in the notes. Mix recall, explain-why and apply questions. ' +
    'Answers must be short and checkable. Reply with JSON only: {"questions":[{"q":"...","a":"..."}]}';
  const user = `Subject: ${subject || 'unspecified'}\nWrite ${count} questions from these notes:\n\n${text}`;

  try {
    const r = await fetch(QS_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(QS_API_KEY ? { Authorization: 'Bearer ' + QS_API_KEY } : {}) },
      body: JSON.stringify({ model: QS_MODEL, temperature: 0.3, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] })
    });
    if (!r.ok) return res.status(502).json({ error: 'Provider error ' + r.status });
    const data = await r.json();
    const content = data?.choices?.[0]?.message?.content || '';
    const json = JSON.parse((content.match(/\{[\s\S]*\}/) || ['{}'])[0]);
    const questions = (json.questions || [])
      .filter(x => x && x.q)
      .slice(0, count)
      .map(x => ({ q: String(x.q).slice(0, 500), a: String(x.a || '').slice(0, 800) }));
    return res.status(200).json({ questions });
  } catch (e) {
    return res.status(500).json({ error: 'Could not generate questions' });
  }
}
