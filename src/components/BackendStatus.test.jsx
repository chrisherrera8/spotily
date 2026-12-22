import React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

import BackendStatus, { POLL_MS, STARTUP_MS } from './BackendStatus'

const url = "http://lyrics.test/songLyrics"

// what the server answers to each check: a status, or "down" for no answer
let answer

const passTime = ms => act(() => vi.advanceTimersByTimeAsync(ms))
const serverIsUp = () => document.querySelector(".backend_status_up") !== null

beforeEach(() => {
    vi.useFakeTimers()
    answer = "down"
    vi.stubGlobal("fetch", vi.fn(() => answer === "down"
        ? Promise.reject(new TypeError("Failed to fetch"))
        : Promise.resolve({status: answer})))
})

afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

test("tells the user the server takes about 3 minutes to start, and counts down", async () => {
    render(<BackendStatus url={url}/>)

    await passTime(41000)

    expect(screen.queryByText("Starting lyrics server · 2:19")).not.toBeNull()
    expect(screen.queryByText(/usually takes about 3 minutes/)).not.toBeNull()
    expect(serverIsUp()).toBe(false)
})

test("turns green once the server answers, and stops counting down", async () => {
    render(<BackendStatus url={url}/>)
    await passTime(POLL_MS * 3)

    answer = 400
    await passTime(POLL_MS)

    expect(serverIsUp()).toBe(true)
    expect(screen.queryByText("Lyrics server is up")).not.toBeNull()
    expect(screen.queryByText(/Starting lyrics server/)).toBeNull()
    expect(screen.queryByText(/usually takes about 3 minutes/)).toBeNull()
})

test("an error from the proxy in front of a sleeping server doesn't count as up", async () => {
    answer = 503
    render(<BackendStatus url={url}/>)

    await passTime(POLL_MS * 2)

    expect(serverIsUp()).toBe(false)
    expect(screen.queryByText("Lyrics server is up")).toBeNull()
})

test("stops asking the server once it is up", async () => {
    answer = 400
    render(<BackendStatus url={url}/>)
    await passTime(0)
    const checks = fetch.mock.calls.length

    await passTime(POLL_MS * 4)

    expect(checks).toBe(1)
    expect(fetch.mock.calls.length).toBe(1)
})

test("says it is taking longer than usual once the 3 minutes are up", async () => {
    render(<BackendStatus url={url}/>)

    await passTime(STARTUP_MS + 1000)

    expect(screen.queryByText("Starting lyrics server · taking longer than usual")).not.toBeNull()
    expect(screen.queryByText(/0:00/)).toBeNull()
})

test("the user can hide it", async () => {
    render(<BackendStatus url={url}/>)
    const hide = screen.getByLabelText("Hide")

    fireEvent.click(hide)

    expect(screen.queryByRole("status")).toBeNull()
})
