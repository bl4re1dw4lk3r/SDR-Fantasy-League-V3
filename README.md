# Fantasy SDR — Playroll

A Premier League-style fantasy sports web app for tracking SDR (Sales Development Rep) performance at Playroll. Five BDMs draft teams of four reps each week, score points based on real sales activity, and compete for a Takealot voucher. Built with Vite + React and Supabase for real-time sync across all devices.

---

## 1. Supabase setup

### Create a project
1. Go to [supabase.com](https://supabase.com) and sign in (free tier works fine)
2. Click **New project**, give it a name (e.g. `fantasy-sdr`), set a strong database password, choose a region close to you, and click **Create new project**
3. Wait ~1 minute for the project to finish provisioning

### Run the schema SQL
1. In the Supabase dashboard sidebar, click **SQL Editor**
2. Click **New query**
3. Open the file `supabase-setup.sql` from this repo and paste its entire contents into the editor
4. Click **Run** (or press Cmd/Ctrl + Enter)
5. You should see "Success. No rows returned."

### Get your credentials
1. In the Supabase sidebar, go to **Project Settings → API**
2. Copy the **Project URL** — this is your `VITE_SUPABASE_URL`
3. Under **Project API keys**, copy the **anon public** key — this is your `VITE_SUPABASE_ANON_KEY`

---

## 2. Local development

```bash
# Enter the repo directory
cd fantasy-sdr

# Install dependencies
npm install

# Create your local env file
cp .env.example .env.local
# Edit .env.local and paste your Supabase credentials:
#   VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
#   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Start the dev server
npm run dev
# Open http://localhost:5173
```

---

## 3. Deploy to Vercel

1. Push this repo to GitHub (create a new repo and push all files)
2. Go to [vercel.com](https://vercel.com), click **Add New → Project**, and import your GitHub repo
3. Vercel auto-detects Vite. Before clicking **Deploy**, go to **Environment Variables** and add:
   - `VITE_SUPABASE_URL` → your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` → your Supabase anon public key
4. Click **Deploy** — the app will be live in ~1 minute at a `vercel.app` URL
5. Share that URL with all BDMs. Anyone opening it sees the same live data.

---

## 4. How to use the app

### Each Monday — the draft
1. Open the app URL on a shared screen (or send the link to all BDMs)
2. Go to the **Draft Room** tab
3. The current picker is shown in the "On the clock" banner
   - Week 1 order is fixed: Theon → Henco → Adam → Blaine → Matt (repeating 4 rounds, 20 picks total)
   - Weeks 2–4: highest-scoring BDM from the previous week picks first
4. Click a rep card to draft them — ineligible categories are greyed out automatically
   - Each team must have exactly 1 Senior, 2–3 Ramped, and 0–1 Ramping
5. Once all 20 picks are made, the draft locks and Data Entry unlocks

### During the week — entering scores
1. Go to the **Data Entry** tab (only available after the draft)
2. Set each rep's tool (Outreach or Nooks) — this determines their calls threshold
3. Enter stats manually, or use the **Upload Salesforce CSV** / **Upload Outreach CSV** buttons to bulk-import
4. CSV upload: pick the file → map column names to fields → confirm. The app fuzzy-matches rep names automatically. Column mappings are saved so you only configure them once.

### End of week — advancing
1. In **Data Entry**, click **Lock week & open Week N draft**
2. The new draft order is calculated (highest points picks first) and you're taken to the Draft Room
3. Repeat for Weeks 2, 3, and 4

### Viewing standings
- **Leaderboard**: current week standings sorted by team points, with progress bars. Season totals appear once Week 2 is complete.
- **Team Sheet**: full squad cards for each BDM with per-rep stats and points. Filter by BDM at the top.

### Real-time sync
All changes are live — entering a score on one device updates everyone's leaderboard within seconds.

---

## Scoring reference

| Metric | Points |
|---|---|
| 500+ dials (Outreach users) | 10 pts |
| 800+ dials (Nooks users) | 10 pts |
| Meeting booked | 10 pts each |
| Opportunity Cat A | 20 pts each |
| Opportunity Cat B High | 15 pts each |
| Opportunity Cat B Low | 10 pts each |
| MSA signed | 25 pts each |
