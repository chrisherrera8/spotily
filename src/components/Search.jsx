import React from 'react'
import { useDataLayerValue } from '../state/DataLayer'
import Header from '../layout/Header'
import ArtistsContainer from "./ArtistsContainer";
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

const startSongPlayback = (song, token, player_id, spotify_player, volume) =>{
    fetch(`https://api.spotify.com/v1/me/player/play?device_id=${player_id}`,
    {
        method: "PUT",
        body: JSON.stringify({
            uris: [song.uri]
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

export default function Search() {


    const [{token, player_id, spotify_player, volume, search}, dispatch] = useDataLayerValue()
    // kept in the data layer, so they are still there when coming back to this page
    const {query, shownQuery, artists, tracks, selectedArtist, albums, selectedAlbum} = search
    const selectTrack = (trackObj) => {
        const tracksTranformed = {
            track:trackObj
        }
        dispatch({
          type: "SELECT_TRACK",
          track: tracksTranformed,
          isPlaying: true
        });
        startSongPlayback(trackObj, token, player_id, spotify_player, volume);
      };

    // the id gives the songs new cards, so they flip in
    const songList = (id, items) => ({id, tracks: {items}})

    const handleArtistSelected = (artist) =>{
        dispatch({type: "SELECT_SEARCH_ARTIST", artist})
        getArtistAlbums(artist, token)
            .then(albums => dispatch({type: "SET_ARTIST_ALBUMS", artist, albums}))
            .catch(console.error)
        getTopTracks(artist, token)
            .then(tracks => dispatch({type: "SET_ARTIST_TRACKS", artist, tracks: songList(`${artist.id} top`, tracks)}))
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
            dispatch({
                type: "SET_SEARCH_RESULTS",
                query: text,
                artists: artists?.artists?.items,
                tracks
            })
        }).catch(console.error);
    }

    return (
        <div className="search">
            <Header onSearch={handleSearch} centered={!query} defaultValue={query}/>

            {/* the key makes the results of every new search turn into place */}
            {shownQuery && <div className="search_results" key={shownQuery}>
                <ArtistsContainer
                    artists={artists}
                    handleArtistSelection={handleArtistSelected}
                    isSelected={artist => artist === selectedArtist}
                    flipIn={RESULTS_DELAY}
                >
                    <h1>Artists</h1>
                </ArtistsContainer>

                <ArtistsContainer
                    artists={albums}
                    handleArtistSelection={handleAlbumSelected}
                    isSelected={album => album === selectedAlbum}
                    flipKey={selectedArtist?.id}
                    // a new artist's albums come in a new list
                    flipIn={0}
                    isAlbum
                >
                    <h1>Albums</h1>
                </ArtistsContainer>

                <SongsBody data = {tracks} selectTrack = {selectTrack} flipIn={RESULTS_DELAY}>
                    <h1>{selectedAlbum?.name ?? (selectedArtist ? "Popular songs" : "Songs")}</h1>
                </SongsBody>
            </div>}
        </div>
    )
}
