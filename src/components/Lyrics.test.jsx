import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

import Lyrics from './Lyrics'
import { DataLayerContext } from '../state/DataLayer'

const hello = {track: {id: "hello", name: "Hello", artists: [{name: "Adele"}]}}
const skyfall = {track: {id: "skyfall", name: "Skyfall", artists: [{name: "Adele"}]}}

const helloLyrics = {
    lyrics: "Hello, it's me\nI was wondering",
    syncedLyrics: [{timeMs: 1000, text: "Hello, it's me"}, {timeMs: 2000, text: "I was wondering"}]
}
const skyfallLyrics = {
    lyrics: "This is the end",
    syncedLyrics: [{timeMs: 1000, text: "This is the end"}]
}

// each song's response, as a promise so a test can delay it
let responses
// what the Spotify player answers when asked for its state
let playerState
// lets a test hold the player's answer to a seek
let finishSeek

const spotify_player = {
    getCurrentState: vi.fn(() => Promise.resolve(playerState)),
    seek: vi.fn(() => new Promise(resolve => { finishSeek = resolve })),
}
const dispatch = vi.fn()

const playerAt = (position, {track} = hello) => ({position, track_window: {current_track: track}})

const app = ({isExpanded = true, ...state} = {}) => (
    <DataLayerContext.Provider value={[{trackSelected: hello, isPlaying: false, spotify_player, seeks: 0, ...state}, dispatch]}>
        <Lyrics isExpanded={isExpanded}/>
    </DataLayerContext.Provider>
)

const currentLine = () => document.querySelector('[aria-current="true"]')?.textContent
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

beforeEach(() => {
    playerState = playerAt(0)
    spotify_player.getCurrentState.mockClear()
    spotify_player.seek.mockClear()
    dispatch.mockClear()
    responses = {Hello: Promise.resolve(helloLyrics), Skyfall: Promise.resolve(skyfallLyrics)}
    vi.stubGlobal("fetch", url => Promise.resolve({json: () => responses[url.searchParams.get("songName")]}))
    // jsdom has no layout: the observer reports once, and a test sets the sizes it needs
    vi.stubGlobal("ResizeObserver", class {
        constructor(callback) { this.callback = callback }
        observe() { this.callback() }
        disconnect() {}
    })
    Element.prototype.scrollTo = vi.fn()
    vi.spyOn(console, "log").mockImplementation(() => {})
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("shows each synced line on its own", async () => {
    render(app())
    await screen.findByText("Hello, it's me")
    screen.getByText("I was wondering")
})

test("shows plain lyrics when the song has no timestamps", async () => {
    responses.Hello = Promise.resolve({lyrics: "plain words", syncedLyrics: []})
    render(app())
    await screen.findByText("plain words")
})

test("drops the old song's lines when the next song has no lyrics", async () => {
    const {rerender} = render(app())
    await screen.findByText("Hello, it's me")
    responses.Skyfall = Promise.reject(new Error("204"))
    rerender(app({trackSelected: skyfall}))
    await screen.findByText("No Lyrics")
    expect(screen.queryByText("Hello, it's me")).toBeNull()
})

test("ignores lyrics that arrive after another song was selected", async () => {
    let sendHello
    responses.Hello = new Promise(resolve => { sendHello = resolve })
    const {rerender} = render(app())
    rerender(app({trackSelected: skyfall}))
    await screen.findByText("This is the end")
    sendHello(helloLyrics)
    await wait(0)
    screen.getByText("This is the end")
})

test("highlights the last line that has started, even while paused", async () => {
    playerState = playerAt(1500)
    render(app())
    await waitFor(() => expect(currentLine()).toBe("Hello, it's me"))
})

test("highlights nothing before the first line", async () => {
    playerState = playerAt(999)
    render(app())
    await screen.findByText("Hello, it's me")
    await wait(0)
    expect(currentLine()).toBeUndefined()
})

test("follows the song while it plays and stops on pause", async () => {
    playerState = playerAt(1500)
    const {rerender} = render(app({isPlaying: true}))
    await waitFor(() => expect(currentLine()).toBe("Hello, it's me"))
    playerState = playerAt(2000)
    await waitFor(() => expect(currentLine()).toBe("I was wondering"))

    rerender(app({isPlaying: false}))
    await wait(0)
    spotify_player.getCurrentState.mockClear()
    await wait(400)
    expect(spotify_player.getCurrentState).not.toHaveBeenCalled()
    expect(currentLine()).toBe("I was wondering")
})

test("doesn't ask for the position while the card is minimized", async () => {
    render(app({isExpanded: false, isPlaying: true}))
    await screen.findByText("Hello, it's me")
    await wait(400)
    expect(spotify_player.getCurrentState).not.toHaveBeenCalled()
})

test("has no highlight while the player is still on the previous song", async () => {
    playerState = playerAt(1500)
    const {rerender} = render(app({isPlaying: true}))
    await waitFor(() => expect(currentLine()).toBe("Hello, it's me"))

    rerender(app({isPlaying: true, trackSelected: skyfall}))
    await screen.findByText("This is the end")
    await wait(400)
    expect(currentLine()).toBeUndefined()

    playerState = playerAt(1500, skyfall)
    await waitFor(() => expect(currentLine()).toBe("This is the end"))
})

test("keeps working when the song plays on another device", async () => {
    playerState = null
    render(app())
    await screen.findByText("Hello, it's me")
    await wait(0)
    expect(currentLine()).toBeUndefined()
})

test("scrolls the current line to the middle", async () => {
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300)
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(20)
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function () {
        return this.textContent === "I was wondering" ? 500 : 0
    })
    playerState = playerAt(2000)
    render(app())
    // the line's middle is at 510, and the middle of the view is 150 below its top
    await waitFor(() => expect(Element.prototype.scrollTo).toHaveBeenLastCalledWith({top: 360}))
    expect(Element.prototype.scrollTo.mock.instances[0].className).toBe("lyrics")
})

test("skips to a line when it is clicked", async () => {
    playerState = playerAt(1500)
    render(app())
    await waitFor(() => expect(currentLine()).toBe("Hello, it's me"))
    const line = screen.getByRole("button", {name: "I was wondering"})

    fireEvent.click(line)

    expect(spotify_player.seek).toHaveBeenCalledWith(2000)
    expect(currentLine()).toBe("I was wondering")
})

test("doesn't jump back while the player is still skipping to a clicked line", async () => {
    playerState = playerAt(1500)
    render(app({isPlaying: true}))
    await waitFor(() => expect(currentLine()).toBe("Hello, it's me"))
    const line = screen.getByRole("button", {name: "I was wondering"})

    fireEvent.click(line)
    await wait(300)

    expect(spotify_player.getCurrentState.mock.calls.length).toBeGreaterThan(1)
    expect(currentLine()).toBe("I was wondering")
})

test("moves the highlight when the song is skipped elsewhere while paused", async () => {
    playerState = playerAt(1500)
    const {rerender} = render(app())
    await waitFor(() => expect(currentLine()).toBe("Hello, it's me"))

    playerState = playerAt(2000)
    rerender(app({seeks: 1}))

    await waitFor(() => expect(currentLine()).toBe("I was wondering"))
})

test("tells the progress bar once the player has skipped to a line", async () => {
    render(app())
    const line = await screen.findByRole("button", {name: "I was wondering"})

    fireEvent.click(line)
    finishSeek()

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith({type: "SEEKED"}))
})
