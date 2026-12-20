# DOOME • Music Farm

This edition of the game runs as a Cloudflare Worker on Sites. It uses the DB binding for Duo rooms, short-lived instrument signals, player statistics and explicitly shared songs. The public dashboard only serves aggregate counts. The local Node administration console, its database and any AI credentials stay outside this deployment. Song arrangements and lyric suggestions run in the browser.

Run `npm ci`, then `npm run build` and `npm test`. The build places its Worker in dist/server, hosting configuration in dist/.openai and schema migrations in dist/drizzle. Keep the migration history when updating the Site.

Start a Duo game and let a friend scan the QR code directly in the lobby or send them the invite link. Tap the code to enlarge it. Tap again or press Escape to return to the room. In the lobby, the host can tap the dice beside the room code to replace the code and invite link. Existing players stay connected and keep their ready status. Opening a link shows a name and room confirmation. Only submitting the invitation takes a place. Both players must confirm in the lobby and at each stage. Only the writer may edit or remove a signed verse. Guest access is restored on the same browser. The shared invitation contains the room code and a reference for that specific room, never a player token. A room expires after 24 hours of inactivity.

On phones, the landscape viewport keeps the same game document across rotation. In Settings, the practice fretboard supports six guitar strings and four bass strings. Select standard tuning, Drop D or D standard to audition notes.

Duo uses a browser data channel for live gestures and revision notifications. Cloudflare STUN helps peers connect. Peers can learn each other's network address. Select Server only in Settings before joining to keep traffic on the authenticated HTTP relay. Room edits always go through the Worker. Signalling offers and answers expire after five seconds and are separate from song data.

See public/credits.txt for music samples, recordings, fonts and other assets.


For the hosting archive place the Worker in dist/server, the manifest in dist/.openai, and the generated SQL and its metadata in the top-level drizzle directory.
