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

const knob = () => screen.getByRole("slider", {name: "Volume"})
const volume = () => knob().getAttribute("aria-valuenow")
// the bar that is pressed and dragged along
const bar = () => knob().closest(".MuiSlider-root")

beforeEach(() => {
    spotify_player.setVolume.mockClear()
    // jsdom has no layout: the slider is 100px wide, from the left of the page
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({left: 0, width: 100})
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

test("sets the volume to the point pressed on the slider", () => {
    render(app())
    const slider = bar()

    fireEvent.mouseDown(slider, {clientX: 75})

    expect(spotify_player.setVolume).toHaveBeenCalledWith(0.75)
    expect(volume()).toBe("75")
})

test("follows the pointer while dragging, down to silence", () => {
    render(app())
    const slider = bar()

    fireEvent.mouseDown(slider, {clientX: 50})
    fireEvent.mouseMove(document, {clientX: -50})

    expect(spotify_player.setVolume).toHaveBeenLastCalledWith(0)
    expect(volume()).toBe("0")
})

test("turns the volume down with the arrow keys", () => {
    render(app())
    const slider = knob()

    fireEvent.keyDown(slider, {key: "ArrowDown"})

    expect(spotify_player.setVolume).toHaveBeenCalledWith(0.99)
    expect(volume()).toBe("99")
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
    const slider = bar()
    fireEvent.mouseDown(slider, {clientX: 60})
    fireEvent.mouseUp(document, {clientX: 60})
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
    const slider = bar()
    fireEvent.mouseDown(slider, {clientX: 70})
    fireEvent.mouseUp(document, {clientX: 70})
    fireEvent.mouseDown(slider, {clientX: 30})
    fireEvent.mouseMove(document, {clientX: 10})
    fireEvent.mouseMove(document, {clientX: -10})
    fireEvent.mouseUp(document, {clientX: -10})
    const unmute = screen.getByRole("button", {name: "Unmute"})

    fireEvent.click(unmute)

    expect(spotify_player.setVolume).toHaveBeenLastCalledWith(0.7)
    expect(volume()).toBe("70")
})

// the popup stays open while the slider looks keyboard focused
test("lets go of the focus after a drag, so the popup can close", () => {
    render(app())
    const slider = bar()
    fireEvent.mouseDown(slider, {clientX: 40})

    fireEvent.mouseUp(document, {clientX: 40})

    expect(document.activeElement).not.toBe(knob())
    expect(document.querySelector(".volume_control .Mui-focusVisible")).toBeNull()
})

test("keeps the focus while the volume is changed with the keyboard", () => {
    render(app())
    const slider = knob()
    slider.focus()

    fireEvent.keyDown(slider, {key: "ArrowDown"})

    expect(document.activeElement).toBe(knob())
})
