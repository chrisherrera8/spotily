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
