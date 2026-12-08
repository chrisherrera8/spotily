import { expect, test } from 'vitest'
import { initialState, reducer } from './reducer'

const adele = {id: "adele", name: "Adele"}
const queen = {id: "queen", name: "Queen"}
const results = {artists: [adele]}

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

    expect(next.search).toMatchObject({query: "adele", shownQuery: "adele", artists: [adele]})
})

test("ignores results of an older search", () => {
    const state = searched("queen")

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "adele", ...results})

    expect(next).toBe(state)
})

test("a search's results select the first artist", () => {
    const state = searched("singers")

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "singers", artists: [queen, adele]})

    expect(next.search.selectedArtist).toBe(queen)
})

test("a search that finds no artists selects none", () => {
    const state = reducer(withResults("adele"), {type: "SEARCH", query: "nobody"})

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "nobody", artists: []})

    expect(next.search.selectedArtist).toBeNull()
})

test("shows the songs of the selected artist", () => {
    const tracks = {tracks: {items: [{id: "skyfall"}]}}
    const state = reducer(withResults("adele"), {type: "SELECT_SEARCH_ARTIST", artist: adele})

    const next = reducer(state, {type: "SET_ARTIST_TRACKS", artist: adele, tracks})

    expect(next.search).toMatchObject({selectedArtist: adele, tracks})
})

test("ignores songs of an artist that is no longer selected", () => {
    let state = withResults("adele", {artists: [adele, queen]})
    state = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: adele})
    state = reducer(state, {type: "SELECT_SEARCH_ARTIST", artist: queen})

    const next = reducer(state, {type: "SET_ARTIST_TRACKS", artist: adele, tracks: {}})

    expect(next).toBe(state)
})

const album25 = {id: "25", name: "25"}
const album21 = {id: "21", name: "21"}
const albumNightAtTheOpera = {id: "opera", name: "A Night at the Opera"}
const songs = (id) => ({id, tracks: {items: [{id}]}})
const artistSelected = () => reducer(withResults("adele", {artists: [adele, queen]}), {type: "SELECT_SEARCH_ARTIST", artist: adele})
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

test("a new search's results keep the albums until the first artist's arrive, and clear the selected album", () => {
    let state = reducer(withAlbums(), {type: "SELECT_SEARCH_ALBUM", album: album25})
    state = reducer(state, {type: "SEARCH", query: "queen"})

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "queen", artists: [queen]})

    expect(next.search).toMatchObject({albums: [album25, album21], albumsArtist: adele, selectedAlbum: null})
})

test("a new search that finds no artists clears the albums", () => {
    let state = withAlbums()
    state = reducer(state, {type: "SEARCH", query: "nobody"})

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "nobody", artists: []})

    expect(next.search).toMatchObject({albums: [], albumsArtist: null})
})

test("a new search's results leave the songs on screen, so they can turn over after the albums", () => {
    let state = reducer(withAlbums(), {type: "SET_ARTIST_TRACKS", artist: adele, tracks: songs("skyfall")})
    state = reducer(state, {type: "SEARCH", query: "queen"})

    const next = reducer(state, {type: "SET_SEARCH_RESULTS", query: "queen", artists: [queen]})

    expect(next.search).toMatchObject({tracks: songs("skyfall"), tracksArtist: adele})
})

const searchedQueen = () => {
    const state = reducer(withAlbums(), {type: "SET_ARTIST_TRACKS", artist: adele, tracks: songs("skyfall")})
    return reducer(reducer(state, {type: "SEARCH", query: "queen"}), {type: "SET_SEARCH_RESULTS", query: "queen", artists: [queen, adele]})
}
const queenSearchSongs = {type: "SET_SEARCH_TRACKS", query: "queen", artist: queen, tracks: songs("bohemian")}

test("shows the search's songs instead of the last artist's", () => {
    const state = searchedQueen()

    const next = reducer(state, queenSearchSongs)

    expect(next.search).toMatchObject({tracks: songs("bohemian"), tracksArtist: null})
})

test("ignores the songs of a search that is no longer on screen", () => {
    let state = searchedQueen()
    state = reducer(state, {type: "SEARCH", query: "abba"})
    state = reducer(state, {type: "SET_SEARCH_RESULTS", query: "abba", artists: []})

    const next = reducer(state, queenSearchSongs)

    expect(next).toBe(state)
})

test("ignores the search's songs once another artist was clicked", () => {
    const state = reducer(searchedQueen(), {type: "SELECT_SEARCH_ARTIST", artist: adele})

    const next = reducer(state, queenSearchSongs)

    expect(next).toBe(state)
})

test("ignores the search's songs once an album was clicked", () => {
    let state = searchedQueen()
    state = reducer(state, {type: "SET_ARTIST_ALBUMS", artist: queen, albums: [albumNightAtTheOpera]})
    state = reducer(state, {type: "SELECT_SEARCH_ALBUM", album: albumNightAtTheOpera})

    const next = reducer(state, queenSearchSongs)

    expect(next).toBe(state)
})

test("ignores the search's songs once the selected artist's popular songs are on screen", () => {
    let state = reducer(searchedQueen(), {type: "SELECT_SEARCH_ARTIST", artist: queen})
    state = reducer(state, {type: "SET_ARTIST_TRACKS", artist: queen, tracks: songs("bohemian top")})

    const next = reducer(state, queenSearchSongs)

    expect(next).toBe(state)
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

test("counts each skip within the song", () => {
    const state = reducer(initialState, {type: "SEEKED"})

    const next = reducer(state, {type: "SEEKED"})

    expect(next.seeks).toBe(2)
})

const roadList = {id: "road", name: "Road Trip"}
const gymList = {id: "gym", name: "Gym"}
const roadTrip = {...roadList, tracks: {items: []}}
const gym = {...gymList, tracks: {items: []}}
// the app opens on the first playlist, with its songs and artists
const home = () => {
    let state = reducer(initialState, {type: "SET_PLAYLISTS", playlists: {items: [roadList, gymList]}})
    state = reducer(state, {type: "SET_CURRENT_PLAYLIST", playlist: roadTrip})
    return reducer(state, {type: "SET_PLAYLIST_ARTISTS", playlist: roadTrip, artists: [adele]})
}

test("a clicked playlist is selected while the last one's songs stay on screen", () => {
    const state = home()

    const next = reducer(state, {type: "SELECT_PLAYLIST", playlist: gymList})

    expect(next.selected_playlist).toBe(gymList)
    expect(next.current_playlist).toBe(roadTrip)
})

test("the clicked playlist's artists replace the last one's", () => {
    const state = reducer(home(), {type: "SELECT_PLAYLIST", playlist: gymList})
    expect(state.playlist_artists).toEqual([adele])

    const next = reducer(state, {type: "SET_PLAYLIST_ARTISTS", playlist: gym, artists: [queen]})

    expect(next.playlist_artists).toEqual([queen])
})

test("ignores the artists of a playlist that is no longer selected", () => {
    let state = reducer(home(), {type: "SELECT_PLAYLIST", playlist: gymList})
    state = reducer(state, {type: "SELECT_PLAYLIST", playlist: roadList})

    const next = reducer(state, {type: "SET_PLAYLIST_ARTISTS", playlist: gym, artists: [queen]})

    expect(next).toBe(state)
})

test("shows the songs of the clicked playlist", () => {
    const state = reducer(home(), {type: "SELECT_PLAYLIST", playlist: gymList})

    const next = reducer(state, {type: "SET_CURRENT_PLAYLIST", playlist: gym})

    expect(next.current_playlist).toBe(gym)
    expect(next.selected_playlist).toBe(gym)
})

test("ignores the songs of a playlist that is no longer selected", () => {
    let state = reducer(home(), {type: "SELECT_PLAYLIST", playlist: gymList})
    state = reducer(state, {type: "SELECT_PLAYLIST", playlist: roadList})

    const next = reducer(state, {type: "SET_CURRENT_PLAYLIST", playlist: gym})

    expect(next).toBe(state)
})

test("a playlist that can't be loaded goes back to the one on screen", () => {
    const state = reducer(home(), {type: "SELECT_PLAYLIST", playlist: gymList})

    const next = reducer(state, {type: "PLAYLIST_FAILED", playlist: gymList})

    expect(next.selected_playlist).toBe(roadTrip)
    expect(next.current_playlist).toBe(roadTrip)
})

test("a playlist that can't be loaded doesn't undo a later click", () => {
    let state = reducer(home(), {type: "SELECT_PLAYLIST", playlist: gymList})
    state = reducer(state, {type: "SELECT_PLAYLIST", playlist: roadList})

    const next = reducer(state, {type: "PLAYLIST_FAILED", playlist: gymList})

    expect(next).toBe(state)
})

const hello = {id: "hello", name: "Hello"}
const skyfall = {id: "skyfall", name: "Skyfall"}
const playingSearchSong = () => {
    let state = withResults("adele")
    state = reducer(state, {type: "SET_SEARCH_TRACKS", query: "adele", artist: adele, tracks: {id: "search adele", tracks: {items: [hello, skyfall]}}})
    return reducer(state, {type: "SELECT_TRACK", track: {track: hello}, isPlaying: true})
}

test("skipping to the next of the search's songs selects that song", () => {
    const state = playingSearchSong()

    const next = reducer(state, {type: "PLAYER_STATE_CHANGED", playerState: {paused: false, track_window: {current_track: {...skyfall}}}})

    expect(next.trackSelected.track).toBe(skyfall)
    expect(next.isPlaying).toBe(true)
})
