# Google sign-in

The sign-in screen shows **Continue with Google** once Google is switched on in Supabase (until then it's hidden).
Free. Sign-ups stay off: a Google account works only if its email matches an existing Designer Wife login,
and Supabase links the two automatically.

## One-time setup (about 10 minutes)

1. **Google Cloud** — https://console.cloud.google.com → create a project (any name) →
   *APIs & Services → OAuth consent screen*: External, app name "Designer Wife", your email; add both your
   Gmail addresses as **Test users** (keeps it in Testing mode — no Google review needed).
2. *APIs & Services → Credentials → Create credentials → OAuth client ID* → **Web application**.
   Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
   (Supabase shows this exact value on its Google provider page). Copy the **Client ID** and **Client secret**.
3. **Supabase** → Authentication → Sign In / Providers → **Google** → enable, paste Client ID + secret → Save.
4. **Supabase** → Authentication → URL Configuration → **Redirect URLs** → add:
   - `https://ampitsolutions.github.io/Designer-Wife/**` (website)
   - `designerwife://**` (installed app)
   - `exp://**` (Expo Go)

Keep "Allow new users to sign up" **off**.

## How it works

- Phone: opens Google in a secure in-app browser, returns to `designerwife://auth-callback`
  (Expo Go: `exp://…/--/auth-callback`), swaps the one-time code for a session (PKCE). See `src/lib/googleAuth.ts`.
- Website: the page goes to Google and back to the site's home; Supabase reads the code from the URL.
