import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import MovingLines from './MovingLines'
import { fakeWebGL } from './fakeWebGL'

beforeEach(() => {
    // jsdom has no WebGL
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

test("without WebGL, the still lines are shown instead of the canvas", () => {
    const {container} = render(<MovingLines/>)

    expect(screen.queryByTestId("still-lines")).not.toBeNull()
    expect(container.querySelector("canvas")).toBeNull()
})

test("when the lines go away, their WebGL context is released", () => {
    const {gl, loseContext} = fakeWebGL()
    HTMLCanvasElement.prototype.getContext.mockReturnValue(gl)
    const {unmount} = render(<MovingLines/>)

    unmount()

    expect(loseContext).toHaveBeenCalledTimes(1)
})

test("on a canvas whose WebGL was already released, the still lines are shown", () => {
    const {gl} = fakeWebGL({lost: true})
    HTMLCanvasElement.prototype.getContext.mockReturnValue(gl)

    const {container} = render(<MovingLines/>)

    expect(screen.queryByTestId("still-lines")).not.toBeNull()
    expect(container.querySelector("canvas")).toBeNull()
})
