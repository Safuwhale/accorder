# Accorder

Read your PDFs in a calm reader, and look up word meanings, fact-check sentences
and get context without leaving the page.

**Built so far:**
- Step 1: sign up and log in, upload PDFs, and keep them in your own library on any device.
- Step 2: a focused reader with chapters, page navigation, text size, fonts, light, sepia
  and dark themes, saved reading position, and colour highlights.
- Step 3: tap any word for its meaning, highlight a passage to fact-check it (with an
  accuracy score and sources), or ask for an explanation of its context.

## Put it online (about 15 minutes, all free)

You need three free accounts: **GitHub** (you have this), **Supabase** (logins and
book storage) and **Vercel** (hosting).

### 1. Set up Supabase

1. Go to [supabase.com](https://supabase.com), sign up, and click **New project**.
   Name it `accorder`, choose any database password (save it somewhere),
   pick the region closest to you, and click **Create new project**.
2. When it's ready, open **SQL Editor** in the left menu, click **New query**,
   paste in everything from [`supabase/001_schema.sql`](supabase/001_schema.sql), and click **Run**.
   You should see "Success". Then do the same with every other numbered file in the
   [`supabase`](supabase) folder, in order (`002_highlights.sql`, and so on).
   When an update adds a new numbered file, run just that one.
3. Open **Project Settings → API Keys** and copy the **Publishable key**.
   Then open **Project Settings → Data API** and copy the **Project URL**.

### 2. Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) and sign up with your GitHub account.
2. Click **Add New → Project**, pick the `accorder` repository, and click **Import**.
3. Open **Environment Variables** and add these two:
   - `NEXT_PUBLIC_SUPABASE_URL`: the Project URL from Supabase
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the Publishable key from Supabase

   Make sure each one is enabled for both **Production** and **Preview**.
4. Click **Deploy**. After a minute or two you get a web address like
   `accorder-xyz.vercel.app`.

### 3. Turn on the AI tools (free)

1. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey), sign in with Google,
   and click **Create API key**.
2. In Vercel, open **Settings → Environment Variables** and add `GEMINI_API_KEY` with that key.
   Tick **Production** and **Preview**, then redeploy.

Word meanings use the free [Free Dictionary API](https://dictionaryapi.dev) first and only ask
the AI for words it doesn't know. Fact checks use Gemini with Google Search, which is free for
up to 500 checks a day.

### 4. Tell Supabase your web address

In Supabase, open **Authentication → URL Configuration**. Set **Site URL** to your
Vercel address (for example `https://accorder-xyz.vercel.app`), and under
**Redirect URLs** add `https://accorder-xyz.vercel.app/**`. Click **Save**.

That's it: open your address, create an account, confirm the email, and add a PDF.

> Tip: Supabase's free email sender only sends a few emails per hour. If you
> don't want to confirm by email while testing, turn off
> **Authentication → Sign In / Providers → Email → Confirm email**.

## For developers

```bash
npm install
cp .env.example .env.local   # then fill in the two values
npm run dev                  # http://localhost:3000
```

Tech: Next.js (App Router), Tailwind CSS, Supabase (Auth, Postgres, Storage), PDF.js,
Google Gemini, and the Free Dictionary API.
