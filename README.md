# FoulFeather

Website for the 2027 intra-department badminton tournament of the Department of Computer Science and Engineering, Jahangirnagar University. Organised by Aterrador 32.

- `/` a playable night court that doubles as the menu
- `/register` team registration for men's and women's doubles
- `/bracket` groups, knockout flowchart and live scores
- `/news` announcements
- `/gallery` tournament photos, open to everyone
- `/certificates` participant sign-in, entry status and certificate
- `/verify` anyone can check a certificate code; each certificate's QR code opens it
- `/admin` entries, draw, scores, news, gallery and settings

Built with Astro and Preact, hosted on Netlify, with Supabase for data and Google sign-in.

## Run it locally

```sh
pnpm install
pnpm dev
```

Without a database the site shows labelled sample data.

## Go live

**1. Supabase**

1. Create a project at [supabase.com](https://supabase.com). Singapore is the closest region to Dhaka.
2. Open the SQL editor, run each file in `supabase/migrations/` once, oldest first.
3. Under Authentication > Auth Hooks, add a **Before User Created** hook of type Postgres, schema `public`, function `before_user_created`. Only @juniv.edu accounts and admins can then sign up. Registering needs a @juniv.edu account either way.
4. Add each admin's Google address, in lowercase. Admins may use any Google account:
   ```sql
   insert into public.admins values ('someone@gmail.com');
   ```

**2. Google sign-in**

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), create an OAuth client of type "Web application". Set its redirect URI to `https://YOUR-PROJECT.supabase.co/auth/v1/callback`.
2. Publish the OAuth app, so that people outside your test list can sign in.
3. In Supabase, under Authentication > Sign In / Providers, turn on Google and paste the client ID and secret. Turn the Email provider off.
4. Under Authentication > URL Configuration, set the Site URL to your Netlify address and add `https://YOUR-SITE.netlify.app/**` to the redirect URLs.

**3. Netlify**

1. Import this repository. The build settings come from `netlify.toml`.
2. Add `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_KEY` (see `.env.example`), then deploy again. They are read at build time.

**4. First visit to `/admin`**

Under Settings, add the bKash or Nagad number, dates, venue and event link, then open registration.

## Running the tournament

1. **Entries:** match each transaction ID with the payment, then approve.
2. **Draw and scores:** choose the number of groups and draw. Enter scores as matches finish. Winners move along the knockout by themselves. **Redo or remove the draw** deletes that tournament's matches and scores; teams stay.
3. When all group matches are done, press **Send qualifiers to the knockout**.
4. **Settings:** after the final, tick **Certificates can be downloaded and verified**. Until then players see a watermarked sample and `/verify` confirms nothing.
5. **Gallery:** upload photos after the tournament. They are resized in the browser, so camera photos are fine. iPhone HEIC files must be exported as JPG first, except in Safari.

Group ranking: wins, then head-to-head if exactly two teams are level, then game difference, then point difference.

## Changing things

| What | Where |
|---|---|
| Tournament name, year, organiser | `src/config.ts`, then run `python3 scripts/build-assets.py` for the link preview |
| Footer links | `links` in `src/config.ts` |
| Certificate wording, signatures, layout | `SIGNERS` and `draw()` in `src/components/Certificates.tsx` |
| Ranking rules and draw | `src/lib/fixtures.ts` |
| Colours | top of `src/styles/global.css` |
| Artwork | replace a file in `assets-raw/`, then run `python3 scripts/build-assets.py`. Prompts are in `docs/ASSETS.md`. |

## Tests

```sh
pnpm check && pnpm test
pnpm supabase start && pnpm supabase db reset && pnpm test:db   # needs Docker, local only
```

## Licence

Code is under the [MIT License](LICENSE). The Jahangirnagar University and Aterrador logos belong to their owners.
