import { expect, test } from 'vitest'
import { initialState, reducer } from './reducer'

const adele = {id: "adele", name: "Adele"}
const queen = {id: "queen", name: "Queen"}
const results = {artists: [adele], tracks: {tracks: {items: []}}}

const searched = (query) => reducer(initialState, {type: "SEARCH", query})
const withResults = (query, found = results) =>
    reducer(searched(query), {type: "SET_SEARCH_RESULTS", query, ...found})

test("remembers what was searched", () => {
    const state = searched("adele")

    expect(state.search.query).toBe("adele")
})

test("shows the results of the current search", () => {
    const state = searched("adele")

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "adele", ...results})

    expect(next.search).toMatchObject({query: "adele", shownQuery: "adele", artists: [adele], tracks: results.tracks})
})

test("ignores results of an older search", () => {
    const state = searched("queen")

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "adele", ...results})

    expect(next).toBe(state)
})

test("a new search's results unselect the artist", () => {
    let state = withResults("adele")
    state = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: adele})
    state = reducer(state, {type: "SEARCH", query: "queen"})

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "queen", artists: [queen], tracks: results.tracks})

    expect(next.search.selectedArtist).toBeNull()
})

test("shows the songs of the selected artist", () => {
    const tracks = {tracks: {items: [{id: "skyfall"}]}}
    const state = reducer(withResults("adele"), {type: "SELECT_SEARCH_ARTIST", artist: adele})

    const next = reducer(state, {type: "SET_ARTIST_TRACKS", artist: adele, tracks})

    expect(next.search).toMatchObject({selectedArtist: adele, tracks})
})

test("ignores songs of an artist that is no longer selected", () => {
    let state = withResults("adele", {artists: [adele, queen], tracks: results.tracks})
    state = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: adele})
    state = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: queen})

    const next = reducer(state, {type: "SET_ARTIST_TRACKS", artist: adele, tracks: {}})

    expect(next).toBe(state)
})
