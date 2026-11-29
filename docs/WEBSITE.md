# Website version

The website is the same Expo app built for the browser. It uses the **same Supabase project** as the
phone app, so data, photos and sign-in are shared: add a shirt on the website and it's in the app.

**Address:** https://ampitsolutions.github.io/designer-wife/

It rebuilds and publishes itself on every push to `main` (GitHub Actions → *Deploy website*). Free.

## One-time setup (about 3 minutes, on github.com)

1. **Turn on Pages** — repo → Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
2. **Add two secrets** (skip if already there from the phone setup) — repo → Settings → Secrets and
   variables → Actions → *New repository secret*:
   - `EXPO_PUBLIC_SUPABASE_URL` — same value as in your `.env`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY` — same value as in your `.env`
   (The anon key is safe in a website; row level security protects the data.)
3. **Run it once** — repo → Actions → *Deploy website* → *Run workflow*. When it's green, open the address above.

Sign in with the same email and password you use in the app.

## On iPhone

Open the address in Safari → Share → **Add to Home Screen**. It opens like an app.

## Differences from the phone app

- Camera button opens the photo picker / camera chooser from the browser.
- Confirmations ("Delete this item?") use the browser's OK / Cancel box.
- Dates use the browser's date picker.

## Run it locally

```bash
npx expo start --web
```
