import React from 'react'
import { useDataLayerValue } from '../state/DataLayer'
import VinylPlayer from '../components/VinylPlayer'


export default function SidebarPlaylist({ onClick, playlist}) {
    const [{current_playlist}]=useDataLayerValue()
    const isSelected = playlist?.id===current_playlist?.id;

    return (
        <div className={isSelected ? "sidebar_single_playlist sidebar_single_playlist_selected" : "sidebar_single_playlist"} onClick={onClick}>
            <VinylPlayer playlist={playlist} active={isSelected}/>
        </div>
    )
}
