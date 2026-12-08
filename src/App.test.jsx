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

const gym = {
    id: "gym",
    snapshot_id: "1",
    name: "Gym",
    uri: "spotify:playlist:gym",
    images: [],
    tracks: {items: [{track: {
        id: "dont-stop",
        name: "Don't Stop Me Now",
        artists: [{name: "Queen", href: "https://api.spotify.com/v1/artists/queen"}],
        album: {images: []},
    }}]},
}

// the answers a test sends when it chooses
let sendArtist
let artistResponse
let sendGym
let gymResponse
let sendQueen
let queenResponse

const deferred = (body) => {
    let send
    const response = new Promise(resolve => {
        send = () => resolve({ok: true, json: () => Promise.resolve(body)})
    })
    return [response, send]
}

const json = (body) => Promise.resolve({ok: true, json: () => Promise.resolve(body)})

const respond = (url) => {
    const {pathname} = new URL(url)
    if (pathname === "/v1/me/playlists") return json({items: [
        {id: "road", name: "Road Trip", images: []},
        {id: "gym", name: "Gym", images: []},
    ]})
    if (pathname === "/v1/playlists/road") return json(roadTrip)
    if (pathname === "/v1/playlists/gym") return gymResponse
    if (pathname === "/v1/artists/adele") return artistResponse
    if (pathname === "/v1/artists/queen") return queenResponse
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
const sidebarPlaylist = (name) => screen.getByText(name, {selector: ".sidebar span"}).closest(".sidebar_single_playlist")
const homeRecord = () => document.querySelector(".body_info .playlist_card")
const homeTitle = () => document.querySelector(".body_info h2").textContent

// opens the app and waits for the home page
const openHomeAndWait = async () => {
    sendArtist()
    app()
    await screen.findByText("Hello")
}

const homeRecordDisc = () => homeRecord().querySelector(".vinyl_record")
const sidebarRecord = (name) => sidebarPlaylist(name).querySelector(".vinyl_record")
// jsdom lays nothing out, so this puts everything somewhere on screen
const layOutOnScreen = () => vi.spyOn(Element.prototype, "getBoundingClientRect")
    .mockReturnValue({left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100})

// the record flights started, which a test lands when it chooses
let flights

// from here on the cards turn over and the records fly, landing right away
const turnCardsAndLandRecordsAtOnce = () => {
    vi.stubGlobal("matchMedia", () => ({matches: false}))
    Element.prototype.animate = function () {
        const animation = {cancel: () => {}, onfinish: null}
        if (this.classList.contains("record_flight")) queueMicrotask(() => animation.onfinish())
        return animation
    }
}

// from here on the records fly until the test lands them
const flyRecords = () => {
    vi.stubGlobal("matchMedia", () => ({matches: false}))
    Element.prototype.animate = function () {
        const animation = {cancel: () => {}, onfinish: null}
        if (this.classList.contains("record_flight")) flights.push(animation)
        return animation
    }
}

const loadingScreen = () => screen.queryByRole("status", {name: "Loading your music"})

beforeEach(() => {
    resetSpotifyFetch()
    resetPlaylistArtists()
    window.history.replaceState(null, "", "/")
    flights = []
    ;[artistResponse, sendArtist] = deferred({id: "adele", name: "Adele", images: []})
    ;[gymResponse, sendGym] = deferred(gym)
    ;[queenResponse, sendQueen] = deferred({id: "queen", name: "Queen", images: []})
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

test("a clicked playlist's record shows and spins right away, while the last playlist's artists and songs stay", async () => {
    await openHomeAndWait()

    fireEvent.click(sidebarPlaylist("Gym"))

    expect(homeTitle()).toBe("Gym")
    expect(homeRecord().classList.contains("playlist_card_spinning")).toBe(true)
    expect(artistCard("Adele")).not.toBeNull()
    expect(screen.queryByText("Hello")).not.toBeNull()
})

test("the clicked playlist's artists turn over before its songs", async () => {
    await openHomeAndWait()
    turnCardsAndLandRecordsAtOnce()
    fireEvent.click(sidebarPlaylist("Gym"))
    expect(artistCard("Queen")).toBeNull()

    sendGym()
    sendQueen()

    await waitFor(() => expect(artistCard("Queen")).not.toBeNull())
    expect(artistCard("Adele")).toBeNull()
    expect(screen.queryByText("Hello")).not.toBeNull()
    expect(screen.queryByText("Don't Stop Me Now")).toBeNull()
})

test("once the artists have turned over, the clicked playlist's songs replace the last ones and the record stops", async () => {
    await openHomeAndWait()
    turnCardsAndLandRecordsAtOnce()
    fireEvent.click(sidebarPlaylist("Gym"))

    sendGym()
    sendQueen()

    await screen.findByText("Don't Stop Me Now", {}, {timeout: 2000})
    expect(screen.queryByText("Hello")).toBeNull()
    expect(artistCard("Queen")).not.toBeNull()
    expect(homeRecord().classList.contains("playlist_card_spinning")).toBe(false)
})

test("a playlist that can't be loaded stops spinning and the last playlist shows again", async () => {
    gymResponse = Promise.resolve({ok: false, status: 500, statusText: "Server Error", json: () => Promise.resolve(null)})
    await openHomeAndWait()

    fireEvent.click(sidebarPlaylist("Gym"))

    await waitFor(() => expect(homeTitle()).toBe("Road Trip"))
    expect(homeRecord().classList.contains("playlist_card_spinning")).toBe(false)
    expect(screen.queryByText("Hello")).not.toBeNull()
})

test("the clicked record flies to the top of the page, which hides its record until it lands", async () => {
    await openHomeAndWait()
    flyRecords()

    fireEvent.click(sidebarPlaylist("Gym"))

    expect(flights).toHaveLength(1)
    expect(document.querySelectorAll(".record_flight")).toHaveLength(1)
    expect(homeRecordDisc().style.visibility).toBe("hidden")
    expect(sidebarPlaylist("Gym").classList.contains("sidebar_single_playlist_selected")).toBe(true)
})

test("once the clicked record lands, it shows at the top of the page", async () => {
    await openHomeAndWait()
    flyRecords()
    fireEvent.click(sidebarPlaylist("Gym"))

    flights[0].onfinish()

    expect(homeRecordDisc().style.visibility).toBe("")
    expect(document.querySelector(".record_flight")).toBeNull()
})

test("the artists wait for the clicked record to land", async () => {
    await openHomeAndWait()
    flyRecords()
    fireEvent.click(sidebarPlaylist("Gym"))

    sendGym()
    sendQueen()

    await waitFor(() => expect(fetch).toHaveBeenCalledWith("https://api.spotify.com/v1/artists/queen", expect.anything()))
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(artistCard("Queen")).toBeNull()
    expect(artistCard("Adele")).not.toBeNull()
})

test("the last playlist's record flies back, and its sleeve stays empty until it lands", async () => {
    await openHomeAndWait()
    layOutOnScreen()
    flyRecords()

    fireEvent.click(sidebarPlaylist("Gym"))

    expect(flights).toHaveLength(2)
    expect(sidebarRecord("Road Trip").style.visibility).toBe("hidden")
})

test("once both records have landed, the last one shows in its sleeve and the clicked one at the top", async () => {
    await openHomeAndWait()
    layOutOnScreen()
    flyRecords()
    fireEvent.click(sidebarPlaylist("Gym"))

    flights.forEach(flight => flight.onfinish())

    expect(sidebarRecord("Road Trip").style.visibility).toBe("")
    expect(homeRecordDisc().style.visibility).toBe("")
    expect(document.querySelector(".record_flight")).toBeNull()
})

test("the top record stays hidden while the clicked one is still flying, after the last one has flown back", async () => {
    await openHomeAndWait()
    layOutOnScreen()
    flyRecords()
    fireEvent.click(sidebarPlaylist("Gym"))

    flights[0].onfinish()

    expect(sidebarRecord("Road Trip").style.visibility).toBe("")
    expect(homeRecordDisc().style.visibility).toBe("hidden")
})
