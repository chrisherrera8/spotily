import React from 'react'
import { useRouteMatch } from 'react-router-dom'
import './Sidebar.css'
import { useDataLayerValue } from '../state/DataLayer';
import SidebarPlaylist from './SidebarPlaylist';
import { CARDS_FLIP } from '../components/CardFlip';
import { spotifyFetch } from '../utils/spotifyFetch';
import { fetchPlaylistArtists } from '../utils/playlistArtists';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

export default function Sidebar() {
    const [{playlists, current_playlist, token}, dispatch] = useDataLayerValue();
    const onSearchPage = useRouteMatch('/search');

    // the clicked playlist's record shows and spins right away, while its songs and artists load;
    // then the artists turn over, and the songs once they have
    const handlePlaylistClick = (e, playlist) => {
        e.preventDefault();
        dispatch({type: 'SELECT_PLAYLIST', playlist});
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        spotifyFetch(`https://api.spotify.com/v1/playlists/${playlist.id}`, token)
            .then(async full => {
                const artists = await fetchPlaylistArtists(full, token);
                dispatch({type: 'SET_PLAYLIST_ARTISTS', playlist: full, artists});
                // the artists only turn over for another playlist
                const turning = artists.length > 0 && full.id !== current_playlist?.id && !reduceMotion;
                await wait(turning ? CARDS_FLIP : 0);
                dispatch({type: 'SET_CURRENT_PLAYLIST', playlist: full});
            })
            .catch(error => {
                console.error(error);
                // so the record doesn't keep spinning
                dispatch({type: 'PLAYLIST_FAILED', playlist});
            });
    };

    const playlistsComponents = playlists?.items?.map(playlist =>(
        <SidebarPlaylist key={playlist.id} playlist ={playlist} onClick={e=>handlePlaylistClick(e, playlist)}/>
    ));
    return (
        <div className={`sidebar ${onSearchPage ? "sidebar_hidden" : ""}`}>
            <div className="sidebar_header">
                <strong className="sidebar_title">PLAYLISTS</strong>
                <hr/>
            </div>
            <div className ="sidebar_playlists">{playlistsComponents}</div>
        </div>
    )
}
