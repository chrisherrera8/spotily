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

const album25 = {id: "25", name: "25"}
const album21 = {id: "21", name: "21"}
const albumNightAtTheOpera = {id: "opera", name: "A Night at the Opera"}
const songs = (id) => ({id, tracks: {items: [{id}]}})
const artistSelected = () => reducer(withResults("adele", {artists: [adele, queen], tracks: results.tracks}), {type: "SELECT_SEARCH_ARTIST", artist: adele})
const withAlbums = () => reducer(artistSelected(), {type: "SET_ARTIST_ALBUMS", artist: adele, albums: [album25, album21]})

test("shows the albums of the selected artist", () => {
    const state = artistSelected()

    const next = reducer(state, {type: "SET_ARTIST_ALBUMS", artist: adele, albums: [album25, album21]})

    expect(next.search.albums).toEqual([album25, album21])
})

test("ignores albums of an artist that is no longer selected", () => {
    const state = reducer(artistSelected(), {type: "SELECT_SEARCH_ARTIST", artist: queen})

    const next = reducer(state, {type: "SET_ARTIST_ALBUMS", artist: adele, albums: [album25]})

    expect(next).toBe(state)
})

test("selecting another artist keeps the albums until theirs arrive, and clears the selected album", () => {
    const state = reducer(withAlbums(), {type: "SELECT_SEARCH_ALBUM", album: album25})

    const next = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: queen})

    expect(next.search).toMatchObject({selectedArtist: queen, albums: [album25, album21], albumsArtist: adele, selectedAlbum: null})
})

test("the new artist's albums replace the last artist's", () => {
    const state = reducer(withAlbums(), {type: "SELECT_SEARCH_ARTIST", artist: queen})

    const next = reducer(state, {type: "SET_ARTIST_ALBUMS", artist: queen, albums: [albumNightAtTheOpera]})

    expect(next.search).toMatchObject({albums: [albumNightAtTheOpera], albumsArtist: queen})
})

test("the last artist's albums can't be selected while the new artist's are loading", () => {
    const state = reducer(withAlbums(), {type: "SELECT_SEARCH_ARTIST", artist: queen})

    const next = reducer(state, {type: "SELECT_SEARCH_ALBUM", album: album25})

    expect(next).toBe(state)
})

test("a new search's results clear the albums", () => {
    let state = reducer(withAlbums(), {type: "SELECT_SEARCH_ALBUM", album: album25})
    state = reducer(state, {type: "SEARCH", query: "queen"})

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "queen", artists: [queen], tracks: results.tracks})

    expect(next.search).toMatchObject({albums: [], albumsArtist: null, selectedAlbum: null})
})

test("shows the songs of the selected album", () => {
    const state = reducer(withAlbums(), {type: "SELECT_SEARCH_ALBUM", album: album25})

    const next = reducer(state, {type: "SET_ALBUM_TRACKS", album: album25, tracks: songs("hello")})

    expect(next.search).toMatchObject({selectedAlbum: album25, tracks: songs("hello")})
})

test("ignores songs of an album that is no longer selected", () => {
    let state = reducer(withAlbums(), {type: "SELECT_SEARCH_ALBUM", album: album25})
    state = reducer(state, {type: "SELECT_SEARCH_ALBUM", album: album21})

    const next = reducer(state, {type: "SET_ALBUM_TRACKS", album: album25, tracks: songs("hello")})

    expect(next).toBe(state)
})

test("ignores popular songs that arrive after an album was selected", () => {
    const state = reducer(withAlbums(), {type: "SELECT_SEARCH_ALBUM", album: album25})

    const next = reducer(state, {type: "SET_ARTIST_TRACKS", artist: adele, tracks: songs("skyfall")})

    expect(next).toBe(state)
})
