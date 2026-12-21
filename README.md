# DOOME • Music Farm

This edition of the game runs as a Cloudflare Worker on Sites. It uses the DB binding for Duo rooms, short-lived instrument signals, player statistics and explicitly shared songs. The public dashboard only serves aggregate counts. The local Node administration console and its database stay outside this deployment. Song arrangements run in the browser.

Run `npm ci`, then `npm run build` and `npm test`. The build places its Worker in dist/server, hosting configuration in dist/.openai and schema migrations in dist/drizzle. Keep the migration history when updating the Site.

Choose Duo and let a friend scan the partner QR in the Duo dialog or send them its invite link. Tap the code to enlarge it. Tap again or press Escape to return to the room. In the lobby, the host can tap the dice beside the room code to replace the code and invite link. Existing players stay connected and keep their ready status. Opening a link shows a name and room confirmation. Only submitting the invitation takes a place. Both players must confirm in the lobby and at each stage. Stage 1 accepts two to four sheep in total, with at most two per person. Either player can supply both required sheep. Only the writer may edit or remove a signed verse. Guest access is restored on the same browser. The shared invitation contains the room code and a reference for that specific room, never a player token. A room expires after 24 hours of inactivity.

In Stage 1, select a sheep and press Loop. Drag another sheep onto its slot to replace it or drag between slots to reorder. My chords uses the selected voicings. Suggested mix shows substitutions on the sheep. By sheep keeps each sheep’s own rhythm. Choose Fingerstyle, Strumming, Bossa nova, Classical arpeggio or Muted guitar to apply one pattern across the song. Duo shares these settings. Each player controls their own preview.

Tap BPM in Stage 1 to preview 60–180 BPM and apply it to the song, or choose Auto. Both players share the chosen tempo. In Stages 2 and 3 each player can independently listen to the guitar loop. Pin at least one verse to proceed. Older finished instrumental albums still play.

The notebook in the top right saves three drafts per stage in each local game save. In Duo, a restore merges only the musician’s own part. A draft stays on the device unless the writer explicitly requests an AI suggestion. Opening the notebook stops a bass take. A red frame indicates active recording.

**Lyric ideas** use the project's [no-ai-slop](https://github.com/petergyang/no-ai-slop) guidance. The build extracts editorial rules from `.agents/skills/no-ai-slop/SKILL.md` for the Worker prompt. Opening the editor uses `public/lyrics.js` on the device. Tapping Suggest or a topic asks the Worker for two new lines with the chosen keyword, the player's own pinned verses, the open draft and the previous AI suggestion. Room credentials, partner lyrics and names are excluded from the provider request. The client labels local fallback lines. Extra prompts live in `shared/ideas.json`. Review new lines with `eval.md` and run `npm test`.

The Worker requests `openrouter/free` only, with maximum request, input and output prices all set to zero. The owner can use the server secret `OPENROUTER_API_KEY` or the single-use OpenRouter authorization flow. Sites stores the PKCE verifier, expiring state, origin and independent AES key in the secret `DOOME_ROUTER_LINK`. The callback exchanges the code server-side and stores one AES-GCM sealed OpenRouter key in `lyric_service`. The link cannot replace an existing credential. Keep the wrapping key in Sites across releases. Revoke a key from OpenRouter's Keys page. A direct server secret takes precedence for rotation. Never put a key in the browser, Git or a public dashboard.

**Live concerts** use the audience QR in the lower-right corner of the lobby, available before choosing a mode. Guests get a sheep on the truck. Guests enter a shared meadow, choose their wool, garment and trim, then tap Ready to join automatically after Stage 3. They can tap a destination, hold the direction buttons, or use arrow keys or WASD. View stage opens sound check and Waiting room brings them back. Only public appearance, readiness and relative positions are visible to others. The Solo and Duo dialogs show the audience count. Only Duo displays a partner code. The radio button opens the audience ticket while composing. Once the mix is ready, an automatic 3–2–1 countdown leads into the concert. Audience members render the same arrangement on their devices and join in progress if late. Performers look out over the audience and can throw flowers or send hearts back. Listeners face the stage. Settings include a separate switch for reaction sounds. The first playback shares a start time. Pause and seek are local.

A public ticket discloses the title, selected performers after Stage 1, audience display names, and the finished arrangement with its lyrics. Session keys, unfinished lyrics, and player access tokens are excluded. The invitation expires after a day without activity. In Continue, use × to remove a save. The host can close the room for everyone. A second player only removes the local copy. Published albums remain available separately.

On phones, the landscape viewport keeps the same game document across rotation. In Settings, the practice fretboard supports six guitar strings and four bass strings. Select standard tuning, Drop D or D standard to audition notes.

Duo bass recording is a separate two-player vote in Stage 3. A shared round number prevents a late note or retry from crossing takes. Either participant may stop the take. The room reports recent changes without sending private drafts.

Duo uses a browser data channel for live gestures and revision notifications. Cloudflare STUN helps peers connect. Peers can learn each other's network address. Select Server only in Settings before joining to keep traffic on the authenticated HTTP relay. Room edits always go through the Worker. Signalling offers and answers expire after five seconds and are separate from song data.

See public/credits.txt for music samples, recordings, fonts and other assets.


For the hosting archive place the Worker in dist/server, the manifest in dist/.openai, and the generated SQL and its metadata in the top-level drizzle directory.
