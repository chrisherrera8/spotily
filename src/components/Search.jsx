import React from 'react'
import { useDataLayerValue } from '../state/DataLayer'
import Header from '../layout/Header'
import ArtistsContainer from "./ArtistsContainer";
import SongsBody from './SongsBody'
import { spotifyFetch } from '../utils/spotifyFetch'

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


export default function Search() {


    const [{token, player_id, spotify_player, volume, search}, dispatch] = useDataLayerValue()
    // kept in the data layer, so they are still there when coming back to this page
    const {query, shownQuery, artists, tracks, selectedArtist} = search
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

    const handleArtistSelected = (artist) =>{
        dispatch({type: "SELECT_SEARCH_ARTIST", artist})
        const url = new URL(`https://api.spotify.com/v1/artists/${artist?.id}/albums`)
        url.searchParams.append("limit", 5);
        spotifyFetch(url, token).then(albums =>
            Promise.all(albums.items.map(getAlbumTracks))
        ).then(albumsTracks => {
            const tracksTranformed  = {
                tracks : {
                    items : albumsTracks.flat()
                }
            }
            dispatch({type: "SET_ARTIST_TRACKS", artist, tracks: tracksTranformed})
        }).catch(console.error)
    }

    // an album's tracks come without the album, which has the cover; we already have it,
    // so add it here instead of asking Spotify for every track (that many requests gets a 429)
    const getAlbumTracks = (album) =>
        spotifyFetch(`https://api.spotify.com/v1/albums/${album.id}/tracks`, token)
            .then(data => data.items.map(track => ({...track, album})))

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

            {/* the key makes the results of every new search fade in */}
            {shownQuery && <div className="search_results" key={shownQuery}>
                <ArtistsContainer
                    artists={artists}
                    handleArtistSelection={handleArtistSelected}
                    isSelected={artist => artist === selectedArtist}
                >
                    <h1>Artists</h1>
                </ArtistsContainer>

                <SongsBody data = {tracks} selectTrack = {selectTrack}><h1>Songs</h1></SongsBody>
            </div>}
        </div>
    )
}
