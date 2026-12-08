import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Link } from 'react-router-dom'

import Search from './Search'
import { DataLayer } from '../state/DataLayer'
import { initialState, reducer } from '../state/reducer'
import { resetSpotifyFetch } from '../utils/spotifyFetch'
import { resetSpotifyCatalog } from '../utils/spotifyCatalog'

const song = (id, name, by = {id: "adele", name: "Adele"}) => ({id, name, uri: `spotify:track:${id}`, artists: [by], album: {images: []}})
const artist = (id, name) => ({id, name, images: []})

const adele = artist("adele", "Adele")
const hello = song("hello", "Hello")
const skyfall = song("skyfall", "Skyfall")
const album25 = {id: "25", name: "25", images: []}
const album21 = {id: "21", name: "21", images: []}
const queen = artist("queen", "Queen")
const sia = artist("sia", "Sia")
const bohemian = song("bohemian", "Bohemian Rhapsody", {id: "queen", name: "Queen"})
const albumOpera = {id: "opera", name: "A Night at the Opera", images: []}
// an album's tracks come from Spotify without the album
const whenWeWereYoung = {id: "young", name: "When We Were Young", uri: "spotify:track:young", artists: [{id: "adele", name: "Adele"}]}

const searches = {
    adele: {artists: [adele], tracks: [hello]},
    queen: {artists: [queen], tracks: [bohemian]},
    // Sia has no albums
    singers: {artists: [adele, queen, sia], tracks: [hello]},
    // searching for the artist's songs, when Spotify no longer gives top tracks
    'artist:"Adele"': {artists: [], tracks: [skyfall, song("other", "Someone Else's Song", {id: "adele-tribute", name: "Adele Tribute"})]},
}

// each search's answer, as a promise so a test can delay it
let searchResponses
let topTracksResponse
let queenAlbumsResponse
let queenTopTracksResponse
let fetchMock
// paths Spotify refuses, with the status it answers
let refused
// how many more times each path answers 429 Too Many Requests
let rateLimited

const pathsRequested = () => fetchMock.mock.calls.map(([url]) => new URL(url).pathname)

const searchesSent = () => fetchMock.mock.calls.filter(([url]) => url.includes("/v1/search")).length

const respond = (url) => {
    const {pathname, searchParams} = new URL(url)
    if (pathname === "/v1/search") {
        const query = searchParams.get("q")
        return searchResponses[query].then(({artists, tracks}) =>
            searchParams.get("type") === "artist" ? {artists: {items: artists}} : {tracks: {items: tracks}})
    }
    // the albums come in two pages
    if (pathname === "/v1/artists/adele/albums" && !searchParams.get("offset"))
        return Promise.resolve({items: [album25], next: "https://api.spotify.com/v1/artists/adele/albums?offset=1"})
    if (pathname === "/v1/artists/adele/albums") return Promise.resolve({items: [album21], next: null})
    if (pathname === "/v1/artists/adele/top-tracks") return topTracksResponse
    if (pathname === "/v1/artists/queen/albums") return queenAlbumsResponse
    if (pathname === "/v1/artists/sia/albums") return Promise.resolve({items: [], next: null})
    if (pathname === "/v1/artists/queen/top-tracks") return queenTopTracksResponse
    if (pathname === "/v1/artists/sia/top-tracks") return Promise.resolve({tracks: []})
    if (pathname === "/v1/me/player/play") return Promise.resolve(null)
    if (pathname === "/v1/albums/25/tracks") return Promise.resolve({items: [whenWeWereYoung], next: null})
    return Promise.reject(new Error(`unexpected ${url}`))
}

const app = () => render(
    <DataLayer initialState={{...initialState, token: "token"}} reducer={reducer}>
        <MemoryRouter initialEntries={["/search"]}>
            <Link to="/">Home</Link>
            <Link to="/search">Search</Link>
            <Route exact path="/"><p>Home page</p></Route>
            <Route path="/search"><Search/></Route>
        </MemoryRouter>
    </DataLayer>
)

// the song rows show the artist's name too
const artistCard = (name) => screen.queryAllByText(name).find(el => el.closest(".single_artist_container"))?.closest(".single_artist_container") ?? null
const albumCard = (name) => screen.queryAllByText(name).find(el => el.closest(".album"))?.closest(".album") ?? null
const findAlbumCard = (name) => waitFor(() => {
    const card = albumCard(name)
    if (!card) throw new Error(`no album card for ${name}`)
    return card
})
const findArtistCard = (name) => waitFor(() => {
    const card = artistCard(name)
    if (!card) throw new Error(`no artist card for ${name}`)
    return card
})

const input = () => screen.getByPlaceholderText("Search for artists, songs or albums")

const search = (text) => {
    input().value = text
    fireEvent.keyUp(input(), {code: "Enter"})
}

const goTo = (page) => fireEvent.click(screen.getByText(page))

const leaveAndComeBack = async () => {
    goTo("Home")
    await screen.findByText("Home page")
    goTo("Search")
}

beforeEach(() => {
    searchResponses = {
        adele: Promise.resolve(searches.adele),
        queen: Promise.resolve(searches.queen),
        'artist:"Adele"': Promise.resolve(searches['artist:"Adele"']),
        singers: Promise.resolve(searches.singers),
    }
    topTracksResponse = Promise.resolve({tracks: [skyfall]})
    queenAlbumsResponse = Promise.resolve({items: [albumOpera], next: null})
    queenTopTracksResponse = Promise.resolve({tracks: [bohemian]})
    rateLimited = {}
    refused = {}
    resetSpotifyFetch()
    resetSpotifyCatalog()
    fetchMock = vi.fn(url => {
        const {pathname} = new URL(url)
        if (refused[pathname]) {
            return Promise.resolve({
                ok: false,
                status: refused[pathname],
                headers: new Headers(),
                json: () => Promise.resolve({error: {status: refused[pathname], message: "Forbidden"}}),
            })
        }
        if (rateLimited[pathname] > 0) {
            rateLimited[pathname]--
            return Promise.resolve({
                ok: false,
                status: 429,
                headers: new Headers({"Retry-After": "0"}),
                json: () => Promise.resolve({error: {status: 429, message: "API rate limit exceeded"}}),
            })
        }
        const answer = respond(url)
        return Promise.resolve({ok: true, status: 200, headers: new Headers(), json: () => answer})
    })
    vi.stubGlobal("fetch", (url, options) => fetchMock(String(url), options))
    vi.stubGlobal("ResizeObserver", class {
        observe() {}
        disconnect() {}
    })
    vi.stubGlobal("matchMedia", () => ({matches: true}))
    vi.spyOn(console, "log").mockImplementation(() => {})
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("shows the results of a search", async () => {
    app()

    search("adele")

    await screen.findByText("Hello")
    expect(screen.queryByText("Hello")).not.toBeNull()
    expect(artistCard("Adele")).not.toBeNull()
    const searchUrls = fetchMock.mock.calls.map(([url]) => new URL(url)).filter(url => url.pathname === "/v1/search")
    expect(searchUrls.map(url => url.searchParams.get("q"))).toEqual(["adele", "adele"])
})

test("hides the results on the home page", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")

    goTo("Home")

    await screen.findByText("Home page")
    expect(screen.queryByText("Hello")).toBeNull()
})

test("keeps the results after going home and back", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")

    await leaveAndComeBack()

    expect(screen.queryByText("Hello")).not.toBeNull()
    expect(artistCard("Adele")).not.toBeNull()
})

test("doesn't search again when coming back", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")
    const sent = searchesSent()

    await leaveAndComeBack()
    // let any search started on coming back go out
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))

    expect(searchesSent()).toBe(sent)
})

test("shows the last search in the box when coming back", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")

    await leaveAndComeBack()

    expect(input().value).toBe("adele")
})

test("keeps the selected artist and their songs", async () => {
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")
    fireEvent.click(adeleCard)
    await screen.findByText("Skyfall")

    await leaveAndComeBack()

    expect(screen.queryByText("Skyfall")).not.toBeNull()
    expect(screen.queryByText("Hello")).toBeNull()
    expect(artistCard("Adele").className).toContain("selected")
})

test("shows results that arrive after leaving the page", async () => {
    let sendAdele
    searchResponses.adele = new Promise(resolve => { sendAdele = resolve })
    app()
    search("adele")
    goTo("Home")
    await screen.findByText("Home page")
    expect(screen.queryByText("Hello")).toBeNull()

    await act(async () => sendAdele(searches.adele))
    goTo("Search")

    await screen.findByText("Hello")
    expect(screen.queryByText("Hello")).not.toBeNull()
})

test("a new search replaces the kept results", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")
    await leaveAndComeBack()

    search("queen")

    await screen.findByText("Bohemian Rhapsody")
    expect(screen.queryByText("Hello")).toBeNull()
})

test("ignores results of an older search that arrive late", async () => {
    let sendAdele
    searchResponses.adele = new Promise(resolve => { sendAdele = resolve })
    app()
    search("adele")
    search("queen")
    await screen.findByText("Bohemian Rhapsody")

    await act(async () => sendAdele(searches.adele))

    await waitFor(() => expect(screen.queryByText("Hello")).toBeNull())
    expect(screen.queryByText("Bohemian Rhapsody")).not.toBeNull()
})

const waitForAdeleAndSelect = async () => {
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")
    fireEvent.click(adeleCard)
}

test("shows all of the artist's albums, from every page", async () => {
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await findAlbumCard("21")
    expect(albumCard("25")).not.toBeNull()
    expect(albumCard("21")).not.toBeNull()
})

test("a search selects the first artist and shows their albums, with the search's songs", async () => {
    app()

    search("singers")

    await screen.findByText("Hello")
    expect(artistCard("Adele").className).toContain("selected")
    expect(albumCard("21")).not.toBeNull()
    expect(albumCard("25")).not.toBeNull()
    expect(screen.queryByText("Hello")).not.toBeNull()
    expect(screen.queryByText("Songs")).not.toBeNull()
})

test("a new search replaces the albums with its first artist's", async () => {
    app()
    search("adele")
    await findAlbumCard("21")

    search("queen")

    await screen.findByText("Bohemian Rhapsody")
    expect(albumCard("A Night at the Opera")).not.toBeNull()
    expect(albumCard("25")).toBeNull()
    expect(albumCard("21")).toBeNull()
    expect(screen.queryByText("Bohemian Rhapsody")).not.toBeNull()
    expect(screen.queryByText("Hello")).toBeNull()
})

test("a new search changes the artists first, and the songs only after its first artist's albums", async () => {
    queenAlbumsResponse = new Promise(() => {})
    app()
    search("adele")
    await screen.findByText("Hello")

    search("queen")

    await waitFor(() => expect(pathsRequested()).toContain("/v1/artists/queen/albums"))
    expect(artistCard("Queen")).not.toBeNull()
    expect(artistCard("Adele")).toBeNull()
    expect(albumCard("25")).not.toBeNull()
    expect(screen.queryByText("Hello")).not.toBeNull()
    expect(screen.queryByText("Bohemian Rhapsody")).toBeNull()
})

test("clicking the artist the search selected shows their popular songs without asking for the albums again", async () => {
    app()
    search("adele")
    await findAlbumCard("21")
    const adeleCard = artistCard("Adele")

    fireEvent.click(adeleCard)

    await screen.findByText("Skyfall")
    expect(screen.queryByText("Popular songs")).not.toBeNull()
    expect(pathsRequested().filter(path => path === "/v1/artists/adele/albums")).toHaveLength(2)
})

test("keeps the last artist's albums on screen while the new artist's load", async () => {
    queenAlbumsResponse = new Promise(() => {})
    app()
    search("singers")
    const adeleCard = await findArtistCard("Adele")
    fireEvent.click(adeleCard)
    await findAlbumCard("21")

    fireEvent.click(artistCard("Queen"))

    await waitFor(() => expect(pathsRequested()).toContain("/v1/artists/queen/albums"))
    expect(albumCard("25")).not.toBeNull()
    expect(albumCard("21")).not.toBeNull()
})

test("the new artist's albums replace the last artist's", async () => {
    app()
    search("singers")
    const adeleCard = await findArtistCard("Adele")
    fireEvent.click(adeleCard)
    await findAlbumCard("21")

    fireEvent.click(artistCard("Queen"))

    await findAlbumCard("A Night at the Opera")
    expect(albumCard("A Night at the Opera")).not.toBeNull()
    expect(albumCard("25")).toBeNull()
    expect(albumCard("21")).toBeNull()
})

test("waits for the new artist's albums before changing the songs, so the albums turn over first", async () => {
    queenAlbumsResponse = new Promise(() => {})
    app()
    search("singers")
    const adeleCard = await findArtistCard("Adele")
    fireEvent.click(adeleCard)
    await screen.findByText("Skyfall")

    fireEvent.click(artistCard("Queen"))

    await waitFor(() => expect(pathsRequested()).toContain("/v1/artists/queen/top-tracks"))
    await act(() => queenTopTracksResponse)
    expect(screen.queryByText("Skyfall")).not.toBeNull()
    expect(screen.queryByText("Bohemian Rhapsody")).toBeNull()
})

test("takes the albums away when the new artist has none", async () => {
    app()
    search("singers")
    const adeleCard = await findArtistCard("Adele")
    fireEvent.click(adeleCard)
    await findAlbumCard("21")

    fireEvent.click(artistCard("Sia"))

    await waitFor(() => expect(albumCard("21")).toBeNull())
    expect(albumCard("25")).toBeNull()
    expect(screen.queryByText("Albums")).toBeNull()
})

test("shows the artist's 10 most popular songs instead of the search's", async () => {
    const popular = Array.from({length: 11}, (_, i) => song(`top${i + 1}`, `Top song ${i + 1}`))
    topTracksResponse = Promise.resolve({tracks: popular})
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await screen.findByText("Top song 1")
    expect(screen.queryByText("Top song 10")).not.toBeNull()
    expect(screen.queryByText("Top song 11")).toBeNull()
    expect(screen.queryByText("Hello")).toBeNull()
})

test("doesn't ask for an album's songs until it is clicked", async () => {
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await findAlbumCard("21")
    await screen.findByText("Skyfall")
    expect(pathsRequested().filter(path => path.startsWith("/v1/albums"))).toEqual([])
})

test("clicking an album shows its songs instead of the popular ones", async () => {
    await waitForAdeleAndSelect()
    const card = await findAlbumCard("25")
    await screen.findByText("Skyfall")

    fireEvent.click(card)

    await screen.findByText("When We Were Young")
    expect(screen.queryByText("When We Were Young")).not.toBeNull()
    expect(screen.queryByText("Skyfall")).toBeNull()
    expect(albumCard("25").className).toContain("selected")
})

test("keeps the album's songs when the popular songs arrive late", async () => {
    let sendTopTracks
    topTracksResponse = new Promise(resolve => { sendTopTracks = resolve })
    await waitForAdeleAndSelect()
    const card = await findAlbumCard("25")
    fireEvent.click(card)
    await screen.findByText("When We Were Young")

    await act(async () => sendTopTracks({tracks: [skyfall]}))

    await waitFor(() => expect(screen.queryByText("Skyfall")).toBeNull())
    expect(screen.queryByText("When We Were Young")).not.toBeNull()
})

test("finds the popular songs by searching when Spotify has removed top tracks", async () => {
    refused["/v1/artists/adele/top-tracks"] = 403
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await screen.findByText("Skyfall")
    expect(screen.queryByText("Skyfall")).not.toBeNull()
    expect(screen.queryByText("Someone Else's Song")).toBeNull()
    expect(screen.queryByText("Hello")).toBeNull()
})

test("plays the clicked song with the rest of the list, so the player can skip through it", async () => {
    app()
    search('artist:"Adele"')
    await screen.findByText("Someone Else's Song")
    const row = screen.getByText("Someone Else's Song")

    fireEvent.click(row)

    const plays = fetchMock.mock.calls.filter(([url]) => url.includes("/v1/me/player/play"))
    expect(plays.map(([, options]) => JSON.parse(options.body))).toEqual([
        {uris: ["spotify:track:skyfall", "spotify:track:other"], offset: {position: 1}},
    ])
})

test("stops asking for top tracks once Spotify says they are removed", async () => {
    refused["/v1/artists/adele/top-tracks"] = 404
    await waitForAdeleAndSelect()
    await screen.findByText("Skyfall")
    const adeleCard = artistCard("Adele")

    fireEvent.click(adeleCard)

    await waitFor(() => expect(searchesSent()).toBe(4))
    expect(pathsRequested().filter(path => path.endsWith("/top-tracks")).length).toBe(1)
})

test("shows the popular songs after Spotify asks to slow down", async () => {
    rateLimited["/v1/artists/adele/top-tracks"] = 1
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await screen.findByText("Skyfall")
    expect(screen.queryByText("Skyfall")).not.toBeNull()
    expect(screen.queryByText("Hello")).toBeNull()
})

test("keeps the page on screen when Spotify keeps refusing", async () => {
    rateLimited["/v1/artists/adele/top-tracks"] = Infinity
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    app()
    search("adele")
    await screen.findByText("Hello")
    const adeleCard = artistCard("Adele")

    fireEvent.click(adeleCard)

    await waitFor(() => expect(consoleError).toHaveBeenCalled())
    expect(screen.queryByText("Hello")).not.toBeNull()
    expect(artistCard("Adele").className).toContain("selected")
    expect(screen.queryByText("Skyfall")).toBeNull()
})
