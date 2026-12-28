# Poolcheck

A free draft helper for League of Legends ranked players: https://poolcheck.1yian.com

Put the ten picks on the board and it compares the champions you already play: how each did in that lane in pro games, what damage, crowd control and front line it adds, and your own saved results.

Pro game records come from Leaguepedia, CC BY-SA 3.0. The counts derived from them in `public/data` carry the same license.

Poolcheck is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## Run it

    npm install
    npx vite

`node check.mjs` runs the browser checks against `npx vite preview --port 5311`.
`data/build.py` rebuilds the data from the Leaguepedia files in `data/raw`.
