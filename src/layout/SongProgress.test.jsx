import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

import SongProgress from './SongProgress'
import { DataLayerContext } from '../state/DataLayer'

const hello = {track: {id: "hello", name: "Hello", duration_ms: 295000, artists: [{name: "Adele"}]}}
const skyfall = {track: {id: "skyfall", name: "Skyfall", duration_ms: 286000, artists: [{name: "Adele"}]}}

// what the Spotify player answers when asked for its state
let playerState
// lets a test hold the player's answer to a seek
let finishSeek

const spotify_player = {
    getCurrentState: vi.fn(() => Promise.resolve(playerState)),
    seek: vi.fn(() => new Promise(resolve => { finishSeek = resolve })),
}
const dispatch = vi.fn()

const playerAt = (position, {track} = hello) => ({position, duration: track.duration_ms, track_window: {current_track: track}})

const app = (state = {}) => (
    <DataLayerContext.Provider value={[{trackSelected: hello, isPlaying: false, spotify_player, seeks: 0, ...state}, dispatch]}>
        <SongProgress/>
    </DataLayerContext.Provider>
)

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

beforeEach(() => {
    playerState = playerAt(83000)
    spotify_player.getCurrentState.mockClear()
    spotify_player.seek.mockClear()
    dispatch.mockClear()
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

test("shows how far into the song the player is, and how long the song is", async () => {
    render(app())

    await screen.findByText("1:23")

    expect(screen.queryByText("4:55")).not.toBeNull()
})

test("stays at the start while the player is still on the previous song", async () => {
    playerState = playerAt(83000, skyfall)
    render(app())

    await wait(0)

    expect(screen.queryByText("0:00")).not.toBeNull()
    expect(screen.queryByText("1:23")).toBeNull()
})

test("skips to the point the bar is moved to", async () => {
    render(app())
    await screen.findByText("1:23")
    const bar = screen.getByRole("slider", {name: "Song position"})

    fireEvent.keyDown(bar, {key: "ArrowRight"})
    finishSeek()

    await waitFor(() => expect(spotify_player.seek).toHaveBeenCalledWith(84000))
    expect(screen.queryByText("1:24")).not.toBeNull()
    expect(screen.queryByText("1:23")).toBeNull()
})

test("doesn't jump back while the player is still skipping", async () => {
    render(app({isPlaying: true}))
    await screen.findByText("1:23")
    const bar = screen.getByRole("slider", {name: "Song position"})

    fireEvent.keyDown(bar, {key: "End"})
    await wait(300)

    expect(spotify_player.getCurrentState.mock.calls.length).toBeGreaterThan(1)
    expect(screen.queryAllByText("4:55")).toHaveLength(2)
    expect(screen.queryByText("1:23")).toBeNull()
})

test("tells the lyrics once the player has skipped", async () => {
    render(app())
    await screen.findByText("1:23")
    const bar = screen.getByRole("slider", {name: "Song position"})

    fireEvent.keyDown(bar, {key: "ArrowRight"})
    finishSeek()

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith({type: "SEEKED"}))
})

test("moves when the song is skipped elsewhere while paused", async () => {
    const {rerender} = render(app())
    await screen.findByText("1:23")

    playerState = playerAt(200000)
    rerender(app({seeks: 1}))

    await screen.findByText("3:20")
    expect(screen.queryByText("1:23")).toBeNull()
})
