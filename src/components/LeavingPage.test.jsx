import React, { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Link } from 'react-router-dom'

import LeavingPage from './LeavingPage'

let reducedMotion

// remembers what was typed, to tell if the page was made again
function SearchPage() {
    const [typed, setTyped] = useState("")
    return (
        <div>
            <p>Search page</p>
            <input aria-label="query" value={typed} onChange={e => setTyped(e.target.value)}/>
            <h1 className="title">Results</h1>
        </div>
    )
}

const app = () => render(
    <MemoryRouter initialEntries={["/search"]}>
        <Link to="/">Home</Link>
        <Link to="/search">Search</Link>
        <Route exact path="/"><p>Home page</p></Route>
        <LeavingPage path="/search"><SearchPage/></LeavingPage>
    </MemoryRouter>
)

const goTo = (page) => fireEvent.click(screen.getByText(page))
const searchPage = () => screen.queryByText("Search page")
const leavingPage = () => document.querySelector(".page_leaving")

beforeEach(() => {
    reducedMotion = false
    vi.stubGlobal("matchMedia", () => ({matches: reducedMotion}))
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

test("keeps the page on screen, moving out, after going to another page", () => {
    app()

    goTo("Home")

    expect(screen.queryByText("Home page")).not.toBeNull()
    expect(searchPage()).not.toBeNull()
    expect(leavingPage()).not.toBeNull()
})

test("takes the page away once it has moved out", () => {
    app()
    goTo("Home")
    const page = leavingPage()

    fireEvent.animationEnd(page)

    expect(searchPage()).toBeNull()
    expect(screen.queryByText("Home page")).not.toBeNull()
})

test("keeps the page while the animations inside it end", () => {
    app()
    goTo("Home")
    const title = screen.getByText("Results")

    fireEvent.animationEnd(title)

    expect(searchPage()).not.toBeNull()
    expect(leavingPage()).not.toBeNull()
})

test("takes the page away right away when motion is reduced", () => {
    reducedMotion = true
    app()

    goTo("Home")

    expect(searchPage()).toBeNull()
    expect(screen.queryByText("Home page")).not.toBeNull()
})

test("coming back while it moves out keeps the same page, which stays", () => {
    app()
    fireEvent.change(screen.getByLabelText("query"), {target: {value: "adele"}})
    goTo("Home")
    const page = leavingPage()

    goTo("Search")
    fireEvent.animationEnd(page)

    expect(leavingPage()).toBeNull()
    expect(searchPage()).not.toBeNull()
    expect(screen.getByLabelText("query").value).toBe("adele")
})

test("an exact page moves out when going to a page below its path", () => {
    render(
        <MemoryRouter initialEntries={["/"]}>
            <Link to="/search">Search</Link>
            <LeavingPage exact path="/"><p>Home page</p></LeavingPage>
            <Route path="/search"><p>Search page</p></Route>
        </MemoryRouter>
    )
    goTo("Search")
    const page = leavingPage()

    fireEvent.animationEnd(page)

    expect(screen.queryByText("Home page")).toBeNull()
    expect(searchPage()).not.toBeNull()
})
