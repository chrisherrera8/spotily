# Spotily

A Spotify web player that shows song lyrics.

## Run locally

You need Node 20.19+, 22.13+ or 24+, and a Spotify Premium account for playback.

1. Create an app in the [Spotify developer dashboard](https://developer.spotify.com/dashboard) and add `http://127.0.0.1:3000/` as a redirect URI.
2. Install dependencies and create your `.env` file:

   ```sh
   npm install
   cp .env-example .env
   ```

3. In `.env`, set `VITE_SPOTIFY_API_KEY` to your app's Client ID. Lyrics also need the lyrics backend running at `VITE_LYRICS_URL`.
4. Start the app and open http://127.0.0.1:3000 (not `localhost`, which Spotify rejects):

   ```sh
   npm start
   ```
