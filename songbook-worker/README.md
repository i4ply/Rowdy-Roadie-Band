# Songbook — hosted version

The same song list as `../songbook`, but running as a Cloudflare Worker with the
data in D1 instead of a local SQLite file, so it has a URL the band can open on
their phones.

Live site: <https://rowdyroadieband.freebuff.page>

Local development runs against a database of its own (`wrangler.dev.toml`, state
in `.wrangler/dev`), so a test there never touches the band's list — see
[Local development](#local-development).

## What differs from the local version

| | `../songbook` | here |
| --- | --- | --- |
| Server | `node:http` | Worker `fetch` handler |
| Storage | `node:sqlite` file | D1 (`env.DB`) |
| Front end | same `public/` files | same `public/` files |
| Lookup + export | `src/lookup.js`, `src/export.js` | identical copies |

The two are independent: adding a song on the hosted site does not change
`songbook/data/songs.db`, and vice versa.

There are no logins. Anyone with the URL can add, edit and delete songs, and
everyone shares one library.

### YouTube links

Stored per song in `youtube_url` and resolved the same way as the local version —
the public YouTube results page, since there is no keyless API; karaoke,
instrumental and cover uploads are skipped, and an official lyric video is used
only as the last resort, when nothing better is on offer. Deployments created
before this feature get the column from a guarded `ALTER TABLE` inside
`ensureSchema`, on the first request after deploy.

## Layout

```
worker.js        API routes, JSON responses, falls back to env.ASSETS
src/store.js     D1 queries (async; .bind(...).first() everywhere)
src/lookup.js    iTunes + ReccoBeats lookup, unchanged
src/export.js    txt / csv / print renderers, unchanged
public/          index.html, styles.css, app.js
deploy.json      deployment manifest (entrypoint, modules, assets)
wrangler.toml    local dev only — the deployed config comes from the platform
```

The schema is created on the first API request (`ensureSchema`), so there is no
migration step: `songs`, `setlists`, `setlist_songs`, and the unique ISRC index.

## Local development

The dev server uses a database of its own: `wrangler.dev.toml` names a separate
database (`songbook-dev`) and `npm run dev` keeps its state in `.wrangler/dev`,
so nothing typed into it can reach the band's list.

```bash
npm install          # wrangler only
npm run dev          # http://127.0.0.1:3003, database in .wrangler/dev
npm run dev:seed     # optional: three "LOCAL ONLY" songs, one with a long note
```

`npm run dev` is `wrangler dev --config wrangler.dev.toml --ip 0.0.0.0 --port
3003 --persist-to .wrangler/dev`. To use it as a preview, point the preview at
port 3003 (in Freebuff, the dev-server preview for that port).

**Check which library a page is showing before typing into it.** The development
one holds the three `LOCAL ONLY` songs; the band's holds 67. If a preview shows
the real list, the local server is not running: a preview hostname with nothing
behind it can display the deployed site instead, and an edit made there goes to
production. When in doubt, stop and run `curl -s
http://127.0.0.1:3003/api/songs | head -c 200` — if that fails, there is no dev
server to preview.

To start from an empty development library, stop the server and delete
`.wrangler/dev`; the schema is recreated on the next request, and `npm run
dev:seed` refills it. Deleting `.wrangler/dev` never affects `.wrangler/state`
(the plain local config's database) or the deployed site.

## Seeding an existing library

`POST /api/import` with `{ "songs": [ ... ] }` (max 500) fills an **empty**
library, preserving `created_at`, and returns `409` once any song exists, so it
cannot overwrite a live list. `data/library.json` is the export from the local
SQLite database used to seed this deployment.

## Deploying

Deployment goes through Freebuff Sites with `deploy.json` as the manifest; the
platform injects the `DB` binding and serves `public/` as static assets. Deploy
again after changing any file in `public/` or `src/`, then check the preview
before publishing production.
