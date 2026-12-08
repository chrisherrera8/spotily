import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import PlaylistCard from './PlaylistCard'

// the width of each playlist name; the names are 120 pixels wide
const nameWidths = {"Chill": 40, "A Very Long Playlist Name": 200}
// the name animations started, with the name's text
let slides

const playlistCard = (name) => render(<PlaylistCard playlist={{id: name, name, images: []}}/>)

const card = (name) => screen.getByText(name).closest(".playlist_card")

beforeEach(() => {
    slides = []
    vi.stubGlobal("matchMedia", () => ({matches: false}))
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function () {
        return nameWidths[this.textContent] ?? 0
    })
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(120)
    Element.prototype.animate = function (keyframes, options) {
        const slide = {name: this.textContent, keyframes, options, cancelled: false}
        slides.push(slide)
        return {cancel: () => { slide.cancelled = true }}
    }
})

afterEach(() => {
    cleanup()
    delete Element.prototype.animate
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("a long playlist name slides to its end and back on hover", () => {
    playlistCard("A Very Long Playlist Name")

    fireEvent.mouseEnter(card("A Very Long Playlist Name"))

    // 80 hidden pixels at 40 pixels a second, with a second's wait at each end
    expect(slides.map(slide => slide.name)).toEqual(["A Very Long Playlist Name"])
    expect(slides[0].options.duration).toBe(2 * (1000 + 2000))
    expect(slides[0].keyframes.map(frame => frame.transform))
        .toEqual(["translateX(0)", "translateX(0)", "translateX(-80px)", "translateX(-80px)", "translateX(0)"])
})

test("a playlist name that fits doesn't slide", () => {
    playlistCard("Chill")

    fireEvent.mouseEnter(card("Chill"))

    expect(slides).toEqual([])
})

test("the playlist name stops sliding when the mouse leaves", () => {
    playlistCard("A Very Long Playlist Name")
    fireEvent.mouseEnter(card("A Very Long Playlist Name"))

    fireEvent.mouseLeave(card("A Very Long Playlist Name"))

    expect(slides[0].cancelled).toBe(true)
})
