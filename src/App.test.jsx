import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

import App from './App'
import { DataLayer } from './state/DataLayer'
import { initialState, reducer } from './state/reducer'
import { resetSpotifyFetch } from './utils/spotifyFetch'
import { resetPlaylistArtists } from './utils/playlistArtists'

vi.mock('./utils/spotify', () => ({
    getTokenFromSpotify: () => Promise.resolve("token"),
    loginWithSpotify: () => {},
    logout: () => {},
}))
vi.mock('spotify-web-api-js', () => ({
    default: class {
        setAccessToken() {}
        getMe() { return Promise.resolve({display_name: "Sam", images: []}) }
    },
}))

const roadTrip = {
    id: "road",
    snapshot_id: "1",
    name: "Road Trip",
    uri: "spotify:playlist:road",
    images: [],
    tracks: {items: [{track: {
        id: "hello",
        name: "Hello",
        artists: [{name: "Adele", href: "https://api.spotify.com/v1/artists/adele"}],
        album: {images: []},
    }}]},
}

// the artist's answer, which a test sends when it chooses
let sendArtist
let artistResponse

const json = (body) => Promise.resolve({ok: true, json: () => Promise.resolve(body)})

const respond = (url) => {
    const {pathname} = new URL(url)
    if (pathname === "/v1/me/playlists") return json({items: [{id: "road", name: "Road Trip", images: []}]})
    if (pathname === "/v1/playlists/road") return json(roadTrip)
    if (pathname === "/v1/artists/adele") return artistResponse
    return Promise.reject(new Error(`unexpected ${url}`))
}

// the loaded images say so right away
class LoadingImage {
    set src(url) { queueMicrotask(() => this.onload()) }
}

const app = () => render(
    <DataLayer initialState={initialState} reducer={reducer}>
        <App/>
    </DataLayer>
)

// the song rows show the artist's name too
const artistCard = (name) => screen.queryAllByText(name).find(el => el.closest(".single_artist_container")) ?? null
const loadingScreen = () => screen.queryByRole("status", {name: "Loading your music"})

beforeEach(() => {
    resetSpotifyFetch()
    resetPlaylistArtists()
    window.history.replaceState(null, "", "/")
    artistResponse = new Promise(resolve => {
        sendArtist = () => resolve({ok: true, json: () => Promise.resolve({id: "adele", name: "Adele", images: []})})
    })
    vi.stubGlobal("fetch", vi.fn(respond))
    vi.stubGlobal("Image", LoadingImage)
    // the cards don't turn over
    vi.stubGlobal("matchMedia", () => ({matches: true}))
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} })
    vi.spyOn(console, "log").mockImplementation(() => {})
    vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
    cleanup()
    delete Element.prototype.animate
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("shows the loading screen until the playlist's artists arrive, then opens the home page with them in place", async () => {
    app()
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("https://api.spotify.com/v1/artists/adele", expect.anything()))
    expect(loadingScreen()).not.toBeNull()
    expect(screen.queryByText("Hello")).toBeNull()

    sendArtist()

    await screen.findByText("Hello")
    expect(artistCard("Adele")).not.toBeNull()
    expect(screen.queryByText("Road Trip", {selector: "h2"})).not.toBeNull()
    expect(loadingScreen()).toBeNull()
})

test("opens the home page with the songs when the artists can't be loaded", async () => {
    artistResponse = Promise.resolve({ok: false, status: 500, statusText: "Server Error", json: () => Promise.resolve(null)})
    app()

    await screen.findByText("Hello")

    expect(artistCard("Adele")).toBeNull()
    expect(loadingScreen()).toBeNull()
})

test("coming back from search shows the artists right away", async () => {
    sendArtist()
    app()
    await screen.findByText("Hello")
    fireEvent.click(screen.getByText("Search"))

    fireEvent.click(screen.getByText("Home"))

    expect(artistCard("Adele")).not.toBeNull()
    expect(screen.queryByText("Hello")).not.toBeNull()
})

test("the page comes in once the loading screen's logo has moved up into the top bar", async () => {
    vi.stubGlobal("matchMedia", () => ({matches: false}))
    // jsdom can't animate, so the test says when the logo's move is done
    const moves = []
    Element.prototype.animate = function () {
        const move = {cancel: () => {}, onfinish: null}
        if (this.classList.contains("loading_logo")) moves.push(move)
        return move
    }
    sendArtist()
    app()
    await waitFor(() => expect(moves).toHaveLength(1))
    expect(screen.queryByText("Hello")).toBeNull()
    expect(screen.getByAltText("Spotily").className).toBe("top_bar_logo_hidden")

    moves[0].onfinish()

    await screen.findByText("Hello")
    expect(artistCard("Adele")).not.toBeNull()
    expect(screen.getByAltText("Spotily").className).toBe("")
    expect(loadingScreen()).toBeNull()
})

test("the bars fade out on the same loading screen, instead of a new one replacing it", async () => {
    vi.stubGlobal("matchMedia", () => ({matches: false}))
    const moves = []
    Element.prototype.animate = function () {
        const move = {cancel: () => {}, onfinish: null}
        if (this.classList.contains("loading_logo")) moves.push(move)
        return move
    }
    app()
    await waitFor(() => expect(loadingScreen()).not.toBeNull())
    const screenWhileLoading = loadingScreen()

    sendArtist()

    await waitFor(() => expect(moves).toHaveLength(1))
    expect(loadingScreen()).toBe(screenWhileLoading)
    expect(screenWhileLoading.className).toContain("loading_screen_leaving")
})
