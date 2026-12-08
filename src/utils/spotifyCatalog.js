import { spotifyFetch } from './spotifyFetch'

const API = "https://api.spotify.com/v1";
const TOP_TRACKS = 10;

// Spotify took the top tracks endpoint away from Development Mode apps in February 2026;
// once it says so, stop asking
let topTracksUnavailable = false;

// Spotify sends long lists a page at a time, with a link to the next page
const getAllPages = async (url, token) => {
    const items = [];
    let next = url;
    while (next) {
        const page = await spotifyFetch(next, token);
        items.push(...page.items);
        next = page.next;
    }
    return items;
};

export const getArtistAlbums = (artist, token) => {
    const url = new URL(`${API}/artists/${artist.id}/albums`);
    url.searchParams.set("include_groups", "album");
    return getAllPages(url, token);
};

// search ranks an artist's songs by popularity, so its first results are their most popular songs
const searchTopTracks = async (artist, token) => {
    const url = new URL(`${API}/search`);
    url.searchParams.set("q", `artist:"${artist.name}"`);
    url.searchParams.set("type", "track");
    url.searchParams.set("limit", TOP_TRACKS);
    const data = await spotifyFetch(url, token);
    // another artist can have a similar name
    return data.tracks.items.filter(track => track.artists.some(({id}) => id === artist.id));
};

export const getTopTracks = async (artist, token) => {
    if (!topTracksUnavailable) {
        try {
            const data = await spotifyFetch(`${API}/artists/${artist.id}/top-tracks?market=from_token`, token);
            return data.tracks.slice(0, TOP_TRACKS);
        } catch (error) {
            if (error.status !== 403 && error.status !== 404) throw error;
            topTracksUnavailable = true;
        }
    }
    return searchTopTracks(artist, token);
};

// an album's tracks come without the album, which has the cover, so it is added here
export const getAlbumTracks = async (album, token) => {
    const tracks = await getAllPages(`${API}/albums/${album.id}/tracks`, token);
    return tracks.map(track => ({...track, album}));
};

// for tests: start again by asking for top tracks
export const resetSpotifyCatalog = () => { topTracksUnavailable = false; };
