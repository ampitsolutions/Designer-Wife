# Dev environment

New features are built and tested against a separate **dev** database before they touch your real one.
Everything here is free.

| | Real (production) | Dev |
|---|---|---|
| Supabase project | `Designer-Wife` | `Designer-Wife-dev` (`hqkcryylcspufrrwsuoo`) |
| Website | https://ampitsolutions.github.io/Designer-Wife/ | https://ampitsolutions.github.io/Designer-Wife/preview/ |
| Logins | yours | `neel.test@example.com`, `bhargavi.test@example.com` (password: GitHub secret `DEV_TEST_PASSWORD`) |
| Badge | none | **TEST VERSION · dev data** at the top |

Dev has the same tables and access rules as production, 10 sample clothes, and sharing set up:
test-Bhargavi shares with test-Neel as **View**, test-Neel shares with test-Bhargavi as **Edit**.

## How a feature ships

1. Claude builds it on a branch. Database changes go to **dev first** (Supabase connector).
2. Pull request → **Test** workflow: typecheck, logic tests, phone bundle, then a real browser signs in as
   both test users and clicks through (`e2e/`).
3. Want to try it yourself? Claude pushes the branch to `preview` → in ~3 min it's live at `/preview/`
   (sign in with a test login).
4. You say ship → merge to `main` → real website + phone update. Database change applied to production.

## One-time setup (you)

GitHub → repo **Settings → Secrets and variables → Actions → New repository secret**:
`DEV_TEST_PASSWORD` = the test password Claude gave you. Without it, browser tests are skipped (with a warning).

## Commands

```bash
npm run dev        # Expo Go on your phone, using dev data
npm run dev:web    # website locally, using dev data
npm test           # logic tests
DEV_TEST_PASSWORD=… npm run test:e2e   # browser tests against dev
```

Dev settings live in `config/dev.json` (the anon key is public; row level security protects the data).

## Notes

- Free Supabase projects pause after a week without use. If tests fail with a network error, open
  Supabase → Designer-Wife-dev → **Restore**.
- Google sign-in isn't set up on dev (not needed for tests).
- AI features (tagging, outfit ideas) need the `stylist` function + a Gemini key on dev; not set up yet.
- Preview deep links: refreshing on a page inside `/preview/` returns you to the preview's home.
