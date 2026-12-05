# Website version

The website is the same Expo app built for the browser. It uses the **same Supabase project** as the
phone app, so data, photos and sign-in are shared: add a shirt on the website and it's in the app.

**Address:** https://ampitsolutions.github.io/Designer-Wife/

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

## On iPhone (install as an app)

Open the address in Safari → Share → **Add to Home Screen** → Add. It gets the hanger icon and opens
full screen like an app (no Safari bars), loads fast after the first time, and still opens offline
(closet data needs a connection).

- Sign in with **email and password** inside the home-screen app. Google sign-in opens a Safari sheet
  and the session stays in Safari, not the app.
- Updates arrive by themselves: close and reopen the app after a deploy.
- Already added before this change? Delete the old icon and add it again to get the full-screen version.

## Viewport tests (part of every deploy)

Before publishing, *Deploy website* builds a test copy with a fake backend and opens Closet, Outfits,
Trips, Calendar, an item and Settings at **iPhone SE, iPhone 15, iPhone 15 Pro Max and iPad** sizes in
Chromium and WebKit (Safari's engine). It fails, and nothing is published, if any text is cut off
(chips, tab labels) or the home-screen setup is broken. Pull requests run the same tests without deploying.

Screenshots: Actions → the run → **viewport-screenshots** (download, open `playwright-report/index.html`).

Run locally: `npx playwright install chromium webkit` once, then `npm run test:web`.

## Differences from the phone app

- Camera button opens the photo picker / camera chooser from the browser.
- Confirmations ("Delete this item?") are drawn in the app.
- Dates use the browser's date picker.

## Run it locally

```bash
npx expo start --web
```
