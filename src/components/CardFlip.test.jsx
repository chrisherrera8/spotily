import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import CardFlip from './CardFlip'

// the cards each animation was started on, with its options
let animated

const cards = (names) => names.map(name => <div key={name}>{name}</div>)

const turnedInCards = () => animated.map(({card, options}) => ({name: card.textContent, delay: options.delay}))

beforeEach(() => {
    animated = []
    vi.stubGlobal("matchMedia", () => ({matches: false}))
    // jsdom has no layout, so every card is on screen
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({left: 0, right: 100, top: 0, bottom: 100})
    Element.prototype.animate = function (keyframes, options) {
        animated.push({card: this, options})
        return {cancel() {}}
    }
})

afterEach(() => {
    cleanup()
    delete Element.prototype.animate
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("with flipIn, the first cards turn into place one after the other, after waiting", () => {
    render(<CardFlip flipKey="a" flipIn={400}>{cards(["Adele", "Queen"])}</CardFlip>)

    expect(turnedInCards()).toEqual([{name: "Adele", delay: 400}, {name: "Queen", delay: 430}])
})

test("without flipIn, the first cards are just there", () => {
    render(<CardFlip flipKey="a">{cards(["Adele", "Queen"])}</CardFlip>)

    expect(animated).toEqual([])
})

test("the first cards don't move for people who asked for less motion", () => {
    vi.stubGlobal("matchMedia", () => ({matches: true}))

    render(<CardFlip flipKey="a" flipIn={400}>{cards(["Adele", "Queen"])}</CardFlip>)

    expect(animated).toEqual([])
})
