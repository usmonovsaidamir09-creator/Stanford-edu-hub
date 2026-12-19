# Mafia online setup

The website uses the existing Google sign-in. Each player needs to be signed in on their own phone or computer.

1. In Supabase SQL Editor, run `profile.sql`. It limits profile reads to the signed-in user's own row and the configured admin; it also protects the visit counter and profile update function.
2. In the same SQL Editor, run `mafia-online.sql`. It creates online rooms and server-checked game actions. The browser cannot read the tables directly, which keeps roles and votes private.
3. Publish the website files from this folder to the existing GitHub Pages repository. The online room UI polls the server every few seconds, so Realtime setup is not needed.
4. Open the site while online once on each device. Afterward, cached local games can open offline on that device. Online rooms, Google sign-in, profile data, and AI grading need internet.

The online version uses Mafia and Citizen roles. The existing offline pass-the-phone Mafia and Alias games remain available. The online round advances after all living players eligible for that phase submit a choice; if a player leaves mid-round, the room waits for that player's choice.
