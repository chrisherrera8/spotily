import { expect, test } from 'vitest'
import { initialState, reducer } from './reducer'

const adele = {id: "adele", name: "Adele"}
const queen = {id: "queen", name: "Queen"}
const results = {artists: [adele], tracks: {tracks: {items: []}}}

const searched = (query) => reducer(initialState, {type: "SEARCH", query})

test("starts with no search", () => {
    expect(initialState.search).toEqual({query: "", shownQuery: "", artists: [], tracks: [], selectedArtist: null})
})

test("remembers what was searched", () => {
    expect(searched("adele").search.query).toBe("adele")
})

test("shows the results of the current search", () => {
    const state = reducer(searched("adele"), {type: "SET_SEARCH_RESULTS", query: "adele", ...results})
    expect(state.search).toMatchObject({query: "adele", shownQuery: "adele", artists: [adele], tracks: results.tracks})
})

test("ignores results of an older search", () => {
    const state = searched("queen")
    expect(reducer(state, {type: "SET_SEARCH_RESULTS", query: "adele", ...results})).toBe(state)
})

test("a new search's results unselect the artist", () => {
    let state = reducer(searched("adele"), {type: "SET_SEARCH_RESULTS", query: "adele", ...results})
    state = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: adele})
    state = reducer({...state, search: {...state.search, query: "queen"}},
        {type: "SET_SEARCH_RESULTS", query: "queen", artists: [queen], tracks: results.tracks})
    expect(state.search.selectedArtist).toBeNull()
})

test("shows the songs of the selected artist", () => {
    const tracks = {tracks: {items: [{id: "skyfall"}]}}
    let state = reducer(initialState, {type: "SELECT_SEARCH_ARTIST", artist: adele})
    state = reducer(state, {type: "SET_ARTIST_TRACKS", artist: adele, tracks})
    expect(state.search).toMatchObject({selectedArtist: adele, tracks})
})

test("ignores songs of an artist that is no longer selected", () => {
    let state = reducer(initialState, {type: "SELECT_SEARCH_ARTIST", artist: adele})
    state = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: queen})
    expect(reducer(state, {type: "SET_ARTIST_TRACKS", artist: adele, tracks: {}})).toBe(state)
})
