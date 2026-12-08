import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { fetchPlaylistArtists, loadedPlaylistArtists, resetPlaylistArtists } from './playlistArtists'
import { resetSpotifyFetch } from './spotifyFetch'

const href = (id) => `https://api.spotify.com/v1/artists/${id}`
const song = (id, artistId, artistName) => ({track: {id, artists: [{name: artistName, href: href(artistId)}]}})

const playlist = {
    id: "road",
    snapshot_id: "1",
    tracks: {items: [song("hello", "adele", "Adele"), song("skyfall", "adele", "Adele"), song("bohemian", "queen", "Queen")]},
}

let fetchMock
// artist ids Spotify refuses
let refused

beforeEach(() => {
    resetPlaylistArtists()
    resetSpotifyFetch()
    refused = []
    fetchMock = vi.fn(url => {
        const id = url.split("/").pop()
        if (refused.includes(id)) return Promise.resolve({ok: false, status: 500, statusText: "Server Error", json: () => Promise.resolve(null)})
        return Promise.resolve({ok: true, json: () => Promise.resolve({id, name: id})})
    })
    vi.stubGlobal("fetch", fetchMock)
    vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("asks for each artist once, in the playlist's order", async () => {
    const artists = await fetchPlaylistArtists(playlist, "token")

    expect(artists.map(artist => artist.id)).toEqual(["adele", "queen"])
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([href("adele"), href("queen")])
})

test("a playlist's artists are kept, so they are there right away the next time", async () => {
    const first = await fetchPlaylistArtists(playlist, "token")

    const again = await fetchPlaylistArtists(playlist, "token")

    expect(again).toBe(first)
    expect(loadedPlaylistArtists(playlist)).toBe(first)
    expect(fetchMock).toHaveBeenCalledTimes(2)
})

test("a changed playlist's artists are asked for again", async () => {
    await fetchPlaylistArtists(playlist, "token")

    await fetchPlaylistArtists({...playlist, snapshot_id: "2"}, "token")

    expect(fetchMock).toHaveBeenCalledTimes(4)
})

test("when an artist can't be loaded, the others are shown and the playlist is asked for again next time", async () => {
    refused = ["queen"]
    const artists = await fetchPlaylistArtists(playlist, "token")

    refused = []
    const again = await fetchPlaylistArtists(playlist, "token")

    expect(artists.map(artist => artist.id)).toEqual(["adele"])
    expect(again.map(artist => artist.id)).toEqual(["adele", "queen"])
})

test("songs without a track or an artist are left out", async () => {
    const withGaps = {id: "gaps", snapshot_id: "1", tracks: {items: [{track: null}, {track: {id: "local", artists: []}}, song("hello", "adele", "Adele")]}}

    const artists = await fetchPlaylistArtists(withGaps, "token")

    expect(artists.map(artist => artist.id)).toEqual(["adele"])
})
