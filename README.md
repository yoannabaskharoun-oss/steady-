# Steady

A study website for senior students: a Results & TEA tab (gradebook plus a scaled-score and TEA estimate using QTAC's 2025 scaling data), a Coach that reviews study hours, focus ratings, deadlines and syllabus progress and plans the next session; focus and exam-pacing timers, the full QCAA syllabus (Units 1–4) for six subjects with mastery tracking, active recall with spaced repetition, a question generator for uploaded notes, a mistake log with retests, and a resource search.

It is a static site: there is no server or database to set up. Each student's data is saved in their own browser, and the **Subjects & data** menu has backup and restore (download or copy a JSON backup).

## What's in this folder

| File | What it does |
|---|---|
| `index.html` | The whole app |
| `syllabus.json` | 660 syllabus dot points (Specialist Maths, Maths Methods, Chemistry, Physics, Literature, Study of Religion) |
| `manifest.webmanifest`, `icon-192.png`, `icon-512.png` | Let people add Steady to their phone home screen like an app |
| `api/generate.js` | Optional question service (Vercel only, see below) |
| `api/coach.js` | Optional written review for the Coach tab (Vercel only, same settings) |
| `package.json` | Tells Vercel the function uses modern JavaScript |

> Open it through a web address, not by double-clicking `index.html`. Browsers block `syllabus.json` from loading on a `file://` page. To test on your computer: open a terminal in this folder, run `python3 -m http.server`, and visit http://localhost:8000.

---

## Option A: GitHub Pages (free, simplest)

1. Make a free account at https://github.com.
2. Click **New repository**. Name it `steady`, set it to **Public**, and click **Create repository**.
3. On the new repo page, click **uploading an existing file**. Drag in **everything in this folder** (including the `api` folder; Pages just ignores it), then click **Commit changes**.
4. Go to **Settings → Pages**. Under *Build and deployment*, set **Source** to *Deploy from a branch*, choose **main** and **/ (root)**, then click **Save**.
5. Wait a minute or two and refresh. Your site will be at `https://YOUR-USERNAME.github.io/steady/`.

To update it later, upload the changed files again in the repo (it redeploys by itself).

GitHub Pages can't run `api/generate.js`. If you want the question service, use Vercel.

## Option B: Vercel (free, and can run the question service)

1. Do steps 1–3 above so your code is on GitHub. Or skip GitHub and use the Vercel CLI (`npm i -g vercel`, then run `vercel` in this folder).
2. Sign in at https://vercel.com with your GitHub account.
3. Click **Add New → Project**, pick the `steady` repo and click **Deploy**. You don't need to change any settings (Framework preset: *Other*).
4. Your site will be at `https://steady-xxxx.vercel.app`. You can rename it under **Settings → Domains**.

Every time you change a file on GitHub, Vercel redeploys automatically.

### Turning on the question service and written reviews (optional)

The built-in generator runs free in the browser. It finds definitions, key terms, formulas, lists and cause-and-effect sentences, and turns them into questions. If you later want questions written by a text-generation model:

1. In Vercel, go to **Project → Settings → Environment Variables** and add:
   - `QS_BASE_URL`: your provider's OpenAI-compatible base URL (for example `https://api.provider.com/v1`, or your own server running Ollama or vLLM)
   - `QS_API_KEY`: your key (keep it here, never in `index.html`)
   - `QS_MODEL`: the model name
   - `QS_ALLOWED_ORIGIN`: your site address, e.g. `https://steady-xxxx.vercel.app`, so other sites can't spend your credit
   - `QS_DAILY_LIMIT`: optional cap per visitor per day (default 40)
2. Redeploy (**Deployments → … → Redeploy**).
3. In Steady, open **Subjects & data → Question service** and paste `https://YOUR-SITE.vercel.app/api/generate`.
4. In **Active recall**, tick **Use my question service** before you click **Generate**.
5. In **Coach**, click **Get a written review**. It sends the coach's summary to `/api/coach`: hours, goals, deadlines, focus ratings and the student's session notes. It gets back a short tutor-style review. The same variables power both.

The Coach tab works without any of this. Its analysis and next-session plan come from built-in rules that run on the student's device.

These providers charge per request, so watch your usage page. The built-in limit is basic. If lots of people use the site, add real accounts and rate limiting first.

## A custom domain

Both hosts let you connect a domain you buy (for example `steadystudy.com.au`, about $15–25 a year). GitHub: **Settings → Pages → Custom domain**. Vercel: **Settings → Domains**. Each one shows you the DNS records to add at your domain registrar.

## Before you share it widely

- **Data lives in each browser.** If a student clears their browser data, their progress goes too. Remind people to download a backup. Syncing between devices needs accounts, for example Supabase (free tier). That's a good next step.
- **Privacy.** Uploaded notes, study logs and session notes stay in the student's own browser. They're only sent anywhere when the student clicks a button that uses your service, and then they go to your provider. Most of your users will be under 18, so put a short, plain privacy note on the site saying exactly that. Choose a provider that doesn't train on submitted data.
- **Mistake photos** are stored in the browser on the device where they were added (IndexedDB). They aren't in the JSON backup.
- **Scaling data.** The TEA estimate uses raw-to-scaled points from the QTAC ATAR Report 2025. Update the `SCALE` table in `index.html` when QTAC publishes a new report.
- **Syllabus credit.** Keep the attribution line under the Syllabus matrix. The dot points are condensed from the QCAA 2025 General senior syllabuses, © State of Queensland (QCAA) 2024, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0, copyright notice: https://www.qcaa.qld.edu.au/copyright). The licence doesn't let you suggest the QCAA endorses Steady, and you may not use the QCAA logo.
- **Syllabus updates.** The QCAA revises syllabuses from time to time. To update dot points, edit `syllabus.json`. Each entry has `id`, subject `s`, unit `u`, topic `t` and dot point `d`. Keep existing `id`s the same so students' progress stays attached.
