import React, { useState } from 'react'
import { Collapse } from '@material-ui/core'
import { useDataLayerValue } from '../state/DataLayer'
import Header from '../layout/Header'
import ArtistsContainer from "./ArtistsContainer";
import { CARDS_FLIP } from './CardFlip'
import SongsBody from './SongsBody'
import { spotifyFetch } from '../utils/spotifyFetch'
import { getAlbumTracks, getArtistAlbums, getTopTracks } from '../utils/spotifyCatalog'

import './Search.css'

const searchQueryHandler = (query, token) =>{
    const searchUrl = (type, limit) => {
        const url = new URL("https://api.spotify.com/v1/search")
        url.searchParams.set('q', query);
        url.searchParams.set('type', type);
        url.searchParams.set('limit', limit);
        return url
    }
    return [
        spotifyFetch(searchUrl('artist', 5), token),
        spotifyFetch(searchUrl('track', 10), token),
    ];
}

// the whole list goes to Spotify, so the player can skip back and forward through it
const startSongPlayback = (songs, index, token, player_id, spotify_player, volume) =>{
    fetch(`https://api.spotify.com/v1/me/player/play?device_id=${player_id}`,
    {
        method: "PUT",
        body: JSON.stringify({
            uris: songs.map(song => song.uri),
            offset: {position: index}
        }),
        headers : {
            "Content-type" : "application/json",
            Authorization : `Bearer ${token}`
        }
    }).then(() => { 
        spotify_player.setVolume(volume)
        spotify_player.resume();
        }
    ).catch( (e) => console.log(e) )
}


// waits for the search box to move up
const RESULTS_DELAY = 400
// how long the albums row takes to open or close
const ALBUMS_SLIDE = 400

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

export default function Search() {


    const [{token, player_id, spotify_player, volume, search}, dispatch] = useDataLayerValue()
    // kept in the data layer, so they are still there when coming back to this page
    const {query, shownQuery, artists, tracks, selectedArtist, albums, albumsArtist, selectedAlbum, tracksArtist} = search
    const hasAlbums = albums.length > 0
    // the last albums stay on screen while the row closes
    const [closingAlbums, setClosingAlbums] = useState({albums, albumsArtist})
    if (hasAlbums && albums !== closingAlbums.albums) setClosingAlbums({albums, albumsArtist})
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const selectTrack = (trackObj) => {
        const tracksTranformed = {
            track:trackObj
        }
        dispatch({
          type: "SELECT_TRACK",
          track: tracksTranformed,
          isPlaying: true
        });
        const songs = tracks?.tracks?.items ?? [trackObj];
        startSongPlayback(songs, Math.max(songs.indexOf(trackObj), 0), token, player_id, spotify_player, volume);
      };

    // the id gives the songs new cards, so they flip in
    const songList = (id, items) => ({id, tracks: {items}})

    // resolves once the albums have turned over, so the songs can turn after them
    // the albums wait for `after` before turning over
    const showAlbums = (artist, after = Promise.resolve()) => {
        // the artist the search selected already has their albums on screen
        if (artist === albumsArtist) return Promise.resolve()
        const albumsLoaded = getArtistAlbums(artist, token)
            .catch(error => {
                console.error(error)
                // so the last artist's albums don't stay
                return []
            })
        return Promise.all([albumsLoaded, after])
            .then(([albums]) => {
                dispatch({type: "SET_ARTIST_ALBUMS", artist, albums})
                return wait(albums.length > 0 && !reduceMotion ? CARDS_FLIP : 0)
            })
    }

    const handleArtistSelected = (artist) =>{
        dispatch({type: "SELECT_SEARCH_ARTIST", artist})
        Promise.all([getTopTracks(artist, token), showAlbums(artist)])
            .then(([tracks]) => dispatch({type: "SET_ARTIST_TRACKS", artist, tracks: songList(`${artist.id} top`, tracks)}))
            .catch(console.error)
    }

    // the only way to see more of an artist's songs than their most popular ones
    const handleAlbumSelected = (album) =>{
        dispatch({type: "SELECT_SEARCH_ALBUM", album})
        getAlbumTracks(album, token)
            .then(tracks => dispatch({type: "SET_ALBUM_TRACKS", album, tracks: songList(album.id, tracks)}))
            .catch(console.error)
    }

    // searching from here, not from an effect, so coming back to the page doesn't search again
    const handleSearch = (text) => {
        if (!text) return;
        dispatch({type: "SEARCH", query: text})
        Promise.all(searchQueryHandler(text, token)).then(([artists, tracks]) => {
            const foundArtists = artists?.artists?.items ?? []
            const firstArtist = foundArtists[0] ?? null
            dispatch({type: "SET_SEARCH_RESULTS", query: text, artists: foundArtists})
            // the artists turn over first, then the albums, then the songs;
            // the first results wait for the search box to move up, and turn in instead of over
            const artistsTurned = wait(reduceMotion ? 0 : shownQuery ? CARDS_FLIP : RESULTS_DELAY + CARDS_FLIP / 2)
            // the search selects the first artist, so their albums show
            const albumsTurned = firstArtist ? showAlbums(firstArtist, artistsTurned) : artistsTurned
            return albumsTurned.then(() => dispatch({
                type: "SET_SEARCH_TRACKS",
                query: text,
                artist: firstArtist,
                tracks: songList(`search ${text}`, tracks?.tracks?.items ?? [])
            }))
        }).catch(console.error);
    }

    return (
        <div className="search">
            <Header onSearch={handleSearch} centered={!query} defaultValue={query}/>

            {/* the results of a new search turn over the ones on screen */}
            {shownQuery && <div className="search_results">
                <ArtistsContainer
                    artists={artists}
                    handleArtistSelection={handleArtistSelected}
                    isSelected={artist => artist === selectedArtist}
                    flipKey={shownQuery}
                    flipIn={RESULTS_DELAY}
                >
                    <h1>Artists</h1>
                </ArtistsContainer>

                {/* opens when the first albums arrive, and fades out and closes when an artist has none */}
                <Collapse
                    in={hasAlbums}
                    timeout={reduceMotion ? 0 : ALBUMS_SLIDE}
                    unmountOnExit
                    className={`albums_row ${hasAlbums ? "" : "albums_row_closing"}`}
                >
                    <ArtistsContainer
                        artists={closingAlbums.albums}
                        handleArtistSelection={handleAlbumSelected}
                        isSelected={album => album === selectedAlbum}
                        // another artist's albums turn over the ones on screen
                        flipKey={closingAlbums.albumsArtist?.id}
                        flipIn={0}
                        isAlbum
                    >
                        <h1>Albums</h1>
                    </ArtistsContainer>
                </Collapse>

                <SongsBody data = {tracks} selectTrack = {selectTrack}>
                    <h1>{selectedAlbum?.name ?? (tracksArtist ? "Popular songs" : "Songs")}</h1>
                </SongsBody>
            </div>}
        </div>
    )
}
