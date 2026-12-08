import React from 'react'
import './PlaylistCard.css'

export default function PlaylistCard({playlist}) {
    const image = playlist?.images?.[0]?.url;

    return (
        <div className="playlist_card" title={playlist?.name}>
            <div className="vinyl_slot">
                <div className="vinyl_record">
                    {image && <img src={image} alt=""/>}
                </div>
            </div>
            <div className="playlist_card_sleeve">
                <span className="playlist_card_name">{playlist?.name}</span>
            </div>
        </div>
    )
}
