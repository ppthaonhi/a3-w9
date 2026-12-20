# DOOME • Music Farm

This edition of the game runs as a Cloudflare Worker on Sites. It uses the DB binding for Duo rooms, short-lived instrument signals, player statistics and explicitly shared songs. The public dashboard only serves aggregate counts. The local Node administration console, its database and any AI credentials stay outside this deployment. Song arrangements and lyric suggestions run in the browser.

Run `npm ci`, then `npm run build` and `npm test`. The build places its Worker in dist/server, hosting configuration in dist/.openai and schema migrations in dist/drizzle. Keep the migration history when updating the Site.

Start a new Duo game and copy the invitation or scan the QR code. Opening a link shows a name and room confirmation. Only submitting the invitation takes a place. The host can start once the second player has joined. Guest access is restored on the same browser. The shared invitation contains the room code and a reference for that specific room, never a player token. A room expires after 24 hours of inactivity.

See public/credits.txt for music samples, recordings, fonts and other assets.


For the hosting archive place the Worker in dist/server, the manifest in dist/.openai, and the generated SQL and its metadata in the top-level drizzle directory.
