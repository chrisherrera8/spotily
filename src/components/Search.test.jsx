import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Link } from 'react-router-dom'

import Search from './Search'
import { DataLayer } from '../state/DataLayer'
import { initialState, reducer } from '../state/reducer'
import { resetSpotifyFetch } from '../utils/spotifyFetch'

const song = (id, name) => ({id, name, uri: `spotify:track:${id}`, artists: [{name: "Adele"}], album: {images: []}})
const artist = (id, name) => ({id, name, images: []})

const adele = artist("adele", "Adele")
const hello = song("hello", "Hello")
// an album's tracks come from Spotify without the album
const skyfall = {id: "skyfall", name: "Skyfall", uri: "spotify:track:skyfall", artists: [{name: "Adele"}]}
const album25 = {id: "25", name: "25", images: []}

const searches = {
    adele: {artists: [adele], tracks: [hello]},
    queen: {artists: [artist("queen", "Queen")], tracks: [song("bohemian", "Bohemian Rhapsody")]},
}

// each search's answer, as a promise so a test can delay it
let searchResponses
let fetchMock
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
    if (pathname === "/v1/artists/adele/albums") return Promise.resolve({items: [album25]})
    if (pathname === "/v1/albums/25/tracks") return Promise.resolve({items: [skyfall]})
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
const artistCard = (name) => screen.queryAllByText(name).find(el => el.closest(".single_artist_container"))?.parentElement ?? null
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
    }
    rateLimited = {}
    resetSpotifyFetch()
    fetchMock = vi.fn(url => {
        const {pathname} = new URL(url)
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

test("shows an artist's songs after Spotify asks to slow down", async () => {
    rateLimited["/v1/albums/25/tracks"] = 1
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await screen.findByText("Skyfall")
    expect(screen.queryByText("Skyfall")).not.toBeNull()
    expect(screen.queryByText("Hello")).toBeNull()
})

test("keeps the page on screen when Spotify keeps refusing", async () => {
    rateLimited["/v1/albums/25/tracks"] = Infinity
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await waitFor(() => expect(consoleError).toHaveBeenCalled())
    expect(screen.queryByText("Hello")).not.toBeNull()
    expect(artistCard("Adele").className).toContain("selected")
    expect(screen.queryByText("Skyfall")).toBeNull()
})

test("asks for each album's tracks once, not for every song", async () => {
    app()
    search("adele")
    const adeleCard = await findArtistCard("Adele")

    fireEvent.click(adeleCard)

    await screen.findByText("Skyfall")
    expect(screen.queryByText("Skyfall")).not.toBeNull()
    expect(pathsRequested().filter(path => !path.startsWith("/v1/search")))
        .toEqual(["/v1/artists/adele/albums", "/v1/albums/25/tracks"])
})
