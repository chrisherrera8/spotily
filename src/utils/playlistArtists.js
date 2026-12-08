import { spotifyFetch } from './spotifyFetch'

// each playlist's artists, so the home page can show them as soon as it opens
// (the app loads the first playlist's before it opens, and coming back from search finds them here)
const requests = new Map(); // key -> promise of the artists
const loaded = new Map(); // key -> the artists, once they have arrived

// a changed playlist gets a new snapshot_id
const keyOf = (playlist) => `${playlist.id} ${playlist.snapshot_id}`;

// the first artist of each song, once each, in the playlist's order
export const fetchPlaylistArtists = (playlist, token) => {
    const key = keyOf(playlist);
    if (requests.has(key)) return requests.get(key);

    const hrefs = [];
    const names = [];
    for (const item of playlist.tracks?.items ?? []) {
        // a local file or a removed song can have no track or no artist
        const artist = item.track?.artists?.[0];
        if (!artist?.href || names.includes(artist.name)) continue;
        names.push(artist.name);
        hrefs.push(artist.href);
    }

    let failed = false;
    const request = Promise.all(hrefs.map(href => spotifyFetch(href, token).catch(error => {
        console.error(error);
        failed = true;
        return null;
    }))).then(artists => {
        const found = artists.filter(Boolean);
        // ask again next time for the ones that failed
        if (failed) requests.delete(key);
        else loaded.set(key, found);
        return found;
    });
    requests.set(key, request);
    return request;
};

// the playlist's artists if they have arrived already, otherwise undefined
export const loadedPlaylistArtists = (playlist) => playlist && loaded.get(keyOf(playlist));

// for tests
export const resetPlaylistArtists = () => {
    requests.clear();
    loaded.clear();
};
