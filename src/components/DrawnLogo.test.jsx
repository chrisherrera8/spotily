import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'

import DrawnLogo from './DrawnLogo'
import { fake2D, fakeWebGL } from './fakeWebGL'

const STROKES = [[0, 0, 3, 1]]

// jsdom never loads images, so this one loads when the test says so
let images
class FakeImage {
    naturalWidth = 4
    naturalHeight = 2
    constructor() { images.push(this) }
}
const finishLoading = () => act(() => images.forEach((image) => image.onload()))

beforeEach(() => {
    images = []
    vi.stubGlobal("Image", FakeImage)
    // jsdom has no WebGL
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("while the logo is loading, the canvas is shown and not the plain image", () => {
    const {container} = render(<DrawnLogo src="logo.png" strokes={STROKES}/>)

    expect(container.querySelector("canvas")).not.toBeNull()
    expect(container.querySelector("img")).toBeNull()
})

test("without WebGL, the plain logo replaces the canvas once it loads", () => {
    const {container} = render(<DrawnLogo src="logo.png" strokes={STROKES}/>)

    finishLoading()

    expect(container.querySelector("img")?.getAttribute("src")).toBe("logo.png")
    expect(container.querySelector("canvas")).toBeNull()
})

test("when the logo goes away after it loads, its WebGL context is released", () => {
    const {gl, loseContext} = fakeWebGL()
    HTMLCanvasElement.prototype.getContext.mockImplementation((type) => type === "2d" ? fake2D() : gl)
    const {unmount} = render(<DrawnLogo src="logo.png" strokes={STROKES}/>)
    finishLoading()

    unmount()

    expect(loseContext).toHaveBeenCalledTimes(1)
})
