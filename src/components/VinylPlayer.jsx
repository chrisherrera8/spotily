import React from 'react'
import './VinylPlayer.css'

export default function VinylPlayer({playlist, active}) {
    const image = playlist?.images?.[0]?.url;

    return (
        <div className={active ? "vinyl_player vinyl_player_active" : "vinyl_player"} title={playlist?.name}>
            <div className="vinyl_record">
                {image && <img src={image} alt={playlist.name}/>}
            </div>
            <div className="vinyl_arm"/>
        </div>
    )
}
