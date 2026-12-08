import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import ArtistsContainer from './ArtistsContainer'

// the width of each album name; the names are 120 pixels wide
const nameWidths = {"21": 20, "Long Name": 200, "Much Longer Name": 520}
// the name animations started, with the name's text
let slides

const album = (name) => ({id: name, name, images: []})

const albums = () => render(
    <ArtistsContainer artists={Object.keys(nameWidths).map(album)} handleArtistSelection={() => {}} isSelected={() => false} isAlbum>
        <h1>Albums</h1>
    </ArtistsContainer>
)

const card = (name) => screen.getByText(name).closest(".album")

const slideOf = (name) => slides.find(slide => slide.name === name)

beforeEach(() => {
    slides = []
    vi.stubGlobal("matchMedia", () => ({matches: false}))
    vi.stubGlobal("ResizeObserver", class {
        observe() {}
        disconnect() {}
    })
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

test("a long album name slides to its end and back at the same speed however long it is", () => {
    albums()

    fireEvent.mouseEnter(card("Long Name"))
    fireEvent.mouseEnter(card("Much Longer Name"))

    // 80 and 400 hidden pixels at 40 pixels a second, with a second's wait at each end
    expect(slideOf("Long Name").options.duration).toBe(2 * (1000 + 2000))
    expect(slideOf("Much Longer Name").options.duration).toBe(2 * (1000 + 10000))
    expect(slideOf("Much Longer Name").keyframes.map(frame => frame.transform))
        .toEqual(["translateX(0)", "translateX(0)", "translateX(-400px)", "translateX(-400px)", "translateX(0)"])
})

test("a name that fits doesn't slide", () => {
    albums()

    fireEvent.mouseEnter(card("21"))

    expect(slides).toEqual([])
})

test("the name stops sliding when the mouse leaves", () => {
    albums()
    fireEvent.mouseEnter(card("Long Name"))

    fireEvent.mouseLeave(card("Long Name"))

    expect(slideOf("Long Name").cancelled).toBe(true)
})

test("names don't slide for people who asked for less motion", () => {
    vi.stubGlobal("matchMedia", () => ({matches: true}))
    albums()

    fireEvent.mouseEnter(card("Long Name"))

    expect(slides).toEqual([])
})
