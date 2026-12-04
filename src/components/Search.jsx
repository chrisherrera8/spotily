import React, {useState, useEffect} from 'react'
import { useDataLayerValue } from '../state/DataLayer'
import Header from '../layout/Header'
import ArtistsContainer from "./ArtistsContainer";
import SongsBody from './SongsBody'

import './Search.css'

const searchUrl = new URL("https://api.spotify.com/v1/search")
const searchQueryHandler = (query, token) =>{
    const results = []
    searchUrl.searchParams.set('q', query);
    searchUrl.searchParams.set('type', 'artist');
    searchUrl.searchParams.set('limit', 5);
    results.push(fetch(searchUrl, {
        headers: {
            "Content-type" : "application/json",
            Authorization: `Bearer ${token}`
        }
    }).then(res => res.json()));
    searchUrl.searchParams.set('type', 'track')
    searchUrl.searchParams.set('limit', 10)
    results.push(fetch(searchUrl, {
        headers: {
            "Content-type" : "application/json",
            Authorization: `Bearer ${token}`
        }
    }).then(res => res.json()));
    return results;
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


    const [{token, player_id, spotify_player, volume}, dispatch] = useDataLayerValue()
    const [query, setQuery] = useState('');
    // the search whose results are on screen
    const [shownQuery, setShownQuery] = useState('');
    const [artists, setArtists] = useState([])
    const [selectedArtist, setSelectedArtist] = useState(null)
    const [tracks, setTracks] = useState([])
    const [artistsTracks, setArtistsTracks] = useState([])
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
        setSelectedArtist(artist)
        setArtistsTracks([])
        const url = new URL(`https://api.spotify.com/v1/artists/${artist?.id}/albums`)
        url.searchParams.append("limit", 5);
        fetch(url,{
            headers: {
                "Content-type": "application/json",
                Authorization : `Bearer ${token}`
            },
        }).then(res => res.json()).then(data => {
            const albumTracksPromises = data?.items?.map(album=>getAlbumsTracks(album))
            Promise.all(albumTracksPromises).then(albumsTracks => {
                albumsTracks.map(singleAlbum => artistsTracks.push.apply(artistsTracks, singleAlbum))
                const tracksTranformed  = {
                    tracks : {
                        items : artistsTracks
                    }
                }
                setTracks(tracksTranformed)
            })
            })
    }

    const getAlbumsTracks=(album)=>{
            return fetch(`https://api.spotify.com/v1/albums/${album?.id}/tracks`,{
                headers: {
                    "Content-type": "application/json",
                    Authorization : `Bearer ${token}`
                },
            } ).then(res => res.json()).then(data => {
                const results = data.items.map(track =>  getTrackInfo(track.id)) 
                return Promise.all(results).then(allTracks => allTracks)              
            })
        
    }

    const getTrackInfo = (track_id) => {
        return fetch(`https://api.spotify.com/v1/tracks/${track_id}`,{
            headers: {
                "Content-type": "application/json",
                Authorization : `Bearer ${token}`
            },
        } ).then(res => res.json()).then(track => {
            return track
        })

    }

    useEffect(()=>{
        if (!query) return;
        let outdated = false;
        Promise.all(searchQueryHandler(query, token)).then(([artists, tracks]) => {
            // something else may have been searched in the meantime
            if (outdated) return;
            setArtists(artists?.artists?.items)
            setTracks(tracks)
            setShownQuery(query)
        }).catch(console.error);
        return () => {
            outdated = true;
        };
    }, [query, token])
    return (
        <div className="search">
            <Header onSearch={text => text && setQuery(text)} centered={!query}/>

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
