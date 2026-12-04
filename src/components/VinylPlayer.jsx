import React from 'react'
import './VinylPlayer.css'

export default function VinylPlayer({playlist, active}) {
    const image = playlist?.images?.[0]?.url;

    return (
        <div className={active ? "vinyl_player vinyl_player_active" : "vinyl_player"} title={playlist?.name}>
            <div className="vinyl_top">
                <div className="vinyl_deck">
                    <div className="vinyl_record">
                        {image && <img src={image} alt=""/>}
                    </div>
                    <div className="vinyl_arm"/>
                </div>
            </div>
            <div className="vinyl_front">
                <span className="vinyl_name">{playlist?.name}</span>
            </div>
        </div>
    )
}
