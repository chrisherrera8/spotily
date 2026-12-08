import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { resetSpotifyFetch, spotifyFetch, SpotifyError } from './spotifyFetch'

const ok = (body) => ({ok: true, status: 200, headers: new Headers(), json: () => Promise.resolve(body)})
const tooManyRequests = (retryAfter) => ({
    ok: false,
    status: 429,
    headers: new Headers(retryAfter === undefined ? {} : {"Retry-After": String(retryAfter)}),
    json: () => Promise.resolve({error: {status: 429, message: "API rate limit exceeded"}}),
})
const serverError = () => ({
    ok: false,
    status: 500,
    headers: new Headers(),
    json: () => Promise.resolve({error: {status: 500, message: "Server error"}}),
})

const track = {id: "skyfall", name: "Skyfall"}
let fetchMock

const callsTo = (url) => fetchMock.mock.calls.filter(([calledUrl]) => calledUrl === url).length

beforeEach(() => {
    vi.useFakeTimers()
    resetSpotifyFetch()
    fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

test("returns the JSON of a successful response", async () => {
    fetchMock.mockResolvedValueOnce(ok(track))

    const result = await spotifyFetch("/v1/tracks/skyfall", "token")

    expect(result).toEqual(track)
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token")
})

test("doesn't retry before Retry-After has passed", async () => {
    fetchMock.mockResolvedValueOnce(tooManyRequests(2)).mockResolvedValueOnce(ok(track))
    spotifyFetch("/v1/tracks/skyfall", "token")

    await vi.advanceTimersByTimeAsync(1999)

    expect(callsTo("/v1/tracks/skyfall")).toBe(1)
})

test("retries after Retry-After and returns the result", async () => {
    fetchMock.mockResolvedValueOnce(tooManyRequests(2)).mockResolvedValueOnce(ok(track))
    const request = spotifyFetch("/v1/tracks/skyfall", "token")

    await vi.advanceTimersByTimeAsync(2000)

    await expect(request).resolves.toEqual(track)
    expect(callsTo("/v1/tracks/skyfall")).toBe(2)
})

test("waits a second when there is no Retry-After", async () => {
    fetchMock.mockResolvedValueOnce(tooManyRequests()).mockResolvedValueOnce(ok(track))
    spotifyFetch("/v1/tracks/skyfall", "token")

    await vi.advanceTimersByTimeAsync(999)

    expect(callsTo("/v1/tracks/skyfall")).toBe(1)
})

test("a 429 holds back other requests until Retry-After has passed", async () => {
    fetchMock.mockResolvedValueOnce(tooManyRequests(2)).mockResolvedValue(ok(track))
    spotifyFetch("/v1/tracks/skyfall", "token")
    await vi.advanceTimersByTimeAsync(0)

    spotifyFetch("/v1/tracks/hello", "token")
    await vi.advanceTimersByTimeAsync(1000)

    expect(callsTo("/v1/tracks/hello")).toBe(0)
})

test("gives up with a 429 error after a few retries", async () => {
    fetchMock.mockResolvedValue(tooManyRequests(1))
    const request = spotifyFetch("/v1/tracks/skyfall", "token")
    const failure = request.catch(error => error)

    await vi.advanceTimersByTimeAsync(10000)

    const error = await failure
    expect(error).toBeInstanceOf(SpotifyError)
    expect(error.status).toBe(429)
    expect(callsTo("/v1/tracks/skyfall")).toBe(4)
})

test("throws on other errors instead of returning the error body", async () => {
    fetchMock.mockResolvedValue(serverError())

    const failure = await spotifyFetch("/v1/tracks/skyfall", "token").catch(error => error)

    expect(failure).toBeInstanceOf(SpotifyError)
    expect(failure.status).toBe(500)
    expect(callsTo("/v1/tracks/skyfall")).toBe(1)
})
