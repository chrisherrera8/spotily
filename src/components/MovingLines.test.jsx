import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import MovingLines from './MovingLines'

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
