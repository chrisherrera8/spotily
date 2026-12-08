import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import VolumeControl from './VolumeControl'
import { DataLayer } from '../state/DataLayer'
import { initialState, reducer } from '../state/reducer'

const spotify_player = {setVolume: vi.fn()}

const app = () => (
    <DataLayer initialState={{...initialState, spotify_player}} reducer={reducer}>
        <VolumeControl/>
    </DataLayer>
)

const volume = () => screen.getByRole("slider", {name: "Volume"}).getAttribute("aria-valuenow")

beforeEach(() => {
    spotify_player.setVolume.mockClear()
    // jsdom has no layout: the triangle is 100px tall, from the top of the page
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({top: 0, height: 100})
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

test("sets the volume to the point pressed on the triangle", () => {
    render(app())
    const triangle = screen.getByRole("slider", {name: "Volume"})

    fireEvent.pointerDown(triangle, {clientY: 25})

    expect(spotify_player.setVolume).toHaveBeenCalledWith(0.75)
    expect(volume()).toBe("75")
})

test("follows the pointer while dragging, down to silence", () => {
    render(app())
    const triangle = screen.getByRole("slider", {name: "Volume"})

    fireEvent.pointerDown(triangle, {clientY: 50})
    fireEvent.pointerMove(triangle, {clientY: 150})

    expect(spotify_player.setVolume).toHaveBeenLastCalledWith(0)
    expect(volume()).toBe("0")
})

test("doesn't change the volume when the pointer only passes over", () => {
    render(app())
    const triangle = screen.getByRole("slider", {name: "Volume"})

    fireEvent.pointerDown(triangle, {clientY: 50})
    fireEvent.pointerUp(triangle, {clientY: 50})
    fireEvent.pointerMove(triangle, {clientY: 80})

    expect(spotify_player.setVolume).toHaveBeenCalledTimes(1)
    expect(volume()).toBe("50")
})

test("turns the volume down with the arrow keys", () => {
    render(app())
    const triangle = screen.getByRole("slider", {name: "Volume"})

    fireEvent.keyDown(triangle, {key: "ArrowDown"})

    expect(spotify_player.setVolume).toHaveBeenCalledWith(0.95)
    expect(volume()).toBe("95")
})

test("mutes the music when the volume button is clicked", () => {
    render(app())
    const button = screen.getByRole("button", {name: "Mute"})

    fireEvent.click(button)

    expect(spotify_player.setVolume).toHaveBeenCalledWith(0)
    expect(volume()).toBe("0")
    expect(screen.queryByRole("button", {name: "Unmute"})).not.toBeNull()
})

test("unmutes back to the volume it had before muting", () => {
    render(app())
    const triangle = screen.getByRole("slider", {name: "Volume"})
    fireEvent.pointerDown(triangle, {clientY: 40})
    fireEvent.pointerUp(triangle, {clientY: 40})
    const mute = screen.getByRole("button", {name: "Mute"})
    fireEvent.click(mute)
    const unmute = screen.getByRole("button", {name: "Unmute"})

    fireEvent.click(unmute)

    expect(spotify_player.setVolume).toHaveBeenLastCalledWith(0.6)
    expect(volume()).toBe("60")
    expect(screen.queryByRole("button", {name: "Mute"})).not.toBeNull()
})

test("unmutes to the volume from before it was dragged down to silence", () => {
    render(app())
    const triangle = screen.getByRole("slider", {name: "Volume"})
    fireEvent.pointerDown(triangle, {clientY: 30})
    fireEvent.pointerUp(triangle, {clientY: 30})
    fireEvent.pointerDown(triangle, {clientY: 70})
    fireEvent.pointerMove(triangle, {clientY: 90})
    fireEvent.pointerMove(triangle, {clientY: 110})
    fireEvent.pointerUp(triangle, {clientY: 110})
    const unmute = screen.getByRole("button", {name: "Unmute"})

    fireEvent.click(unmute)

    expect(spotify_player.setVolume).toHaveBeenLastCalledWith(0.7)
    expect(volume()).toBe("70")
})
