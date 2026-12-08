import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Link } from 'react-router-dom'

import Search from './Search'
import { DataLayer } from '../state/DataLayer'
import { initialState, reducer } from '../state/reducer'

const song = (id, name) => ({id, name, uri: `spotify:track:${id}`, artists: [{name: "Adele"}], album: {images: []}})
const artist = (id, name) => ({id, name, images: []})

const adele = artist("adele", "Adele")
const hello = song("hello", "Hello")
const skyfall = song("skyfall", "Skyfall")

const searches = {
    adele: {artists: [adele], tracks: [hello]},
    queen: {artists: [artist("queen", "Queen")], tracks: [song("bohemian", "Bohemian Rhapsody")]},
}

// each search's answer, as a promise so a test can delay it
let searchResponses
let fetchMock

const searchesSent = () => fetchMock.mock.calls.filter(([url]) => url.includes("/v1/search")).length

const respond = (url) => {
    const {pathname, searchParams} = new URL(url)
    if (pathname === "/v1/search") {
        const query = searchParams.get("q")
        return searchResponses[query].then(({artists, tracks}) =>
            searchParams.get("type") === "artist" ? {artists: {items: artists}} : {tracks: {items: tracks}})
    }
    if (pathname === "/v1/artists/adele/albums") return Promise.resolve({items: [{id: "25"}]})
    if (pathname === "/v1/albums/25/tracks") return Promise.resolve({items: [{id: "skyfall"}]})
    if (pathname === "/v1/tracks/skyfall") return Promise.resolve(skyfall)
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
const artistCard = (name) => screen.getAllByText(name).find(el => el.closest(".single_artist_container")).parentElement
const findArtistCard = (name) => waitFor(() => artistCard(name))

const input = () => screen.getByPlaceholderText("Search for artists, songs or albums")

const search = (text) => {
    input().value = text
    fireEvent.keyUp(input(), {code: "Enter"})
}

const goTo = async (page) => {
    fireEvent.click(screen.getByText(page))
    if (page === "Home") await screen.findByText("Home page")
}

beforeEach(() => {
    searchResponses = {
        adele: Promise.resolve(searches.adele),
        queen: Promise.resolve(searches.queen),
    }
    // the search URL is reused, so read it when fetch is called
    fetchMock = vi.fn(url => {
        const answer = respond(String(url))
        return Promise.resolve({json: () => answer})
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
    artistCard("Adele")
})

test("keeps the results after going home and back", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")

    await goTo("Home")
    expect(screen.queryByText("Hello")).toBeNull()
    await goTo("Search")

    screen.getByText("Hello")
    artistCard("Adele")
})

test("doesn't search again when coming back", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")
    const sent = searchesSent()

    await goTo("Home")
    await goTo("Search")
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))

    expect(searchesSent()).toBe(sent)
})

test("shows the last search in the box when coming back", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")

    await goTo("Home")
    await goTo("Search")

    expect(input().value).toBe("adele")
})

test("keeps the selected artist and their songs", async () => {
    app()
    search("adele")
    fireEvent.click(await findArtistCard("Adele"))
    await screen.findByText("Skyfall")

    await goTo("Home")
    await goTo("Search")

    screen.getByText("Skyfall")
    expect(artistCard("Adele").className).toContain("selected")
})

test("shows results that arrive after leaving the page", async () => {
    let sendAdele
    searchResponses.adele = new Promise(resolve => { sendAdele = resolve })
    app()
    search("adele")

    await goTo("Home")
    await act(async () => sendAdele(searches.adele))
    await goTo("Search")

    await screen.findByText("Hello")
})

test("a new search replaces the kept results", async () => {
    app()
    search("adele")
    await screen.findByText("Hello")

    await goTo("Home")
    await goTo("Search")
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
    screen.getByText("Bohemian Rhapsody")
})
