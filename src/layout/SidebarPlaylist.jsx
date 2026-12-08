import React from 'react'
import { useDataLayerValue } from '../state/DataLayer'
import PlaylistCard from '../components/PlaylistCard'


export default function SidebarPlaylist({ onClick, playlist}) {
    const [{selected_playlist}]=useDataLayerValue()
    const isSelected = playlist?.id===selected_playlist?.id;

    return (
        <div className={isSelected ? "sidebar_single_playlist sidebar_single_playlist_selected" : "sidebar_single_playlist"} onClick={onClick} data-playlist-id={playlist?.id}>
            <PlaylistCard playlist={playlist}/>
        </div>
    )
}
