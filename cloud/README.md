# Discord sign-in

A small Cloudflare Worker lets readers sign in with Discord and stores their progress in a D1 database. The textbook stays on GitHub Pages. Until an address is set in `src/cloud.json`, the page hides the sign-in button and works as before.

## Set up once

Steps 1 to 3 are done for this textbook: `wrangler.jsonc` holds its values, and the Worker and database are live. Follow them again only for a copy on another account.

1. **Create a Discord application** at <https://discord.com/developers/applications>. On its OAuth2 page, turn on **Public Client** and copy the client ID. No client secret is needed.
2. **Fill in `wrangler.jsonc`**: the Discord client ID, plus your D1 database's name and ID from the Cloudflare dashboard. None of these is secret. The new tables all start with `mat187_`, so an existing database is fine.
3. **Deploy from this folder**, with Node 22 or later:

   ```bash
   npm ci
   ```
   ```bash
   npx wrangler login
   ```
   ```bash
   npm run migrate
   ```
   ```bash
   npm run deploy
   ```

   The last command prints the Worker's address, such as `https://mat187-login.example.workers.dev`.
4. **Add the redirect in Discord.** On the OAuth2 page, add the Worker's address followed by `/callback`.
5. **Turn it on.** Put the Worker's address in `src/cloud.json`, run `npm run build` in the main folder, and publish.

## How it works

- Discord is asked for the `identify` scope only. The Worker keeps the Discord ID and display name and discards Discord's token.
- The code exchange uses PKCE instead of a client secret. The key behind it is made at random inside the database during setup.
- After Discord returns, the Worker sends the page a ticket that works once, for two minutes, in the browser that started the sign-in. The page swaps it for a session that ends after 90 days without use. The database holds only a hash of the session token.
- The page stores that token in browser storage, not a cookie, because browsers block cookies between `github.io` and `workers.dev`.
- Progress is always written to the browser first. A save names the version it started from. If another device saved in between, the page merges the two copies and tries again.
- Readers can delete their server data from the account panel.

`SITE` in `wrangler.jsonc` is the only address allowed to call the Worker. Change it if the textbook moves.

## Test

Run `npm run build` in the main folder, then `npm test` here. The test uses a stand-in for Discord, a local D1 database and Chrome.
