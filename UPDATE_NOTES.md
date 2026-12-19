# Stanford EDU Hub update

This copy includes the requested phone layout, Telegram Premium link, bounded CEFR grading with retry, offline access to local practice, profile row-level permissions, and a basic multi-device Mafia room.

## Before publishing

1. In Supabase SQL Editor, run `profile.sql` and `mafia-online.sql` once. The first script limits `hub_profiles` to each user's own row and the admin; the second creates server-checked online Mafia rooms with hidden roles.
2. Deploy the updated `speaking-ai.ts` to the existing `speaking-ai` Edge Function so the server also stops slow AI requests. The website-side timeout still prevents an endless loading screen if this deployment is delayed.
3. Upload the website files in this folder to the root of the GitHub Pages repository. Keep the image files alongside `index.html`; the mock test refers to those filenames.
4. Open the published site online once on each device to cache the offline app shell. Online Mafia, Google sign-in, cloud profile data, and AI scoring need an internet connection.

The online Mafia version uses Mafia and Citizen roles. Everyone must be signed in and submit an action for each phase; if someone disconnects mid-round, that room waits for their action. The existing pass-the-phone Mafia and Alias games remain available offline.
