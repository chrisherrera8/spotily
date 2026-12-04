import React from 'react'
import { useRouteMatch } from 'react-router-dom'
import './Sidebar.css'
import { useDataLayerValue } from '../state/DataLayer';
import SpotifyWebApi from 'spotify-web-api-js';
import SidebarPlaylist from './SidebarPlaylist';

export default function Sidebar() {
    const [{playlists}, dispatch] = useDataLayerValue();
    const onSearchPage = useRouteMatch('/search');
     
    
    const playlistsComponents = playlists?.items?.map(playlist =>(
        <SidebarPlaylist key={playlist.id} playlist ={playlist} onClick={e=>handlePlaylistClick(e, playlist)}/>
    ));
    const handlePlaylistClick = (e, playlist) => {
        e.preventDefault();
        new SpotifyWebApi().getPlaylist(playlist.id).then(p=>{
            dispatch({
                type: 'SET_CURRENT_PLAYLIST',
                playlist: p,
            })
        })

    };
    return (
        <div className={`sidebar ${onSearchPage ? "sidebar_hidden" : ""}`}>
            <strong className="sidebar_title">PLAYLISTS</strong>
            <hr/>
            <div className ="sidebar_playlists">{playlistsComponents}</div>
        </div>
    )
}
