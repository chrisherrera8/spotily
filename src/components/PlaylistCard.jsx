import React from 'react'
import './PlaylistCard.css'
import {slideName, stopName} from '../utils/slideName'

// spinning, while the playlist's songs load
export default function PlaylistCard({playlist, spinning = false}) {
    const image = playlist?.images?.[0]?.url;

    return (
        <div className={spinning ? "playlist_card playlist_card_spinning" : "playlist_card"} title={playlist?.name}
            onMouseEnter={event => slideName(event.currentTarget, event.currentTarget.querySelector(".playlist_card_name"))}
            onMouseLeave={event => stopName(event.currentTarget)}>
            <div className="vinyl_slot">
                <div className="vinyl_record">
                    {image && <img src={image} alt=""/>}
                </div>
            </div>
            <div className="playlist_card_sleeve">
                {/* the span slides, so a long name can be read on hover */}
                <div className="playlist_card_name"><span>{playlist?.name}</span></div>
            </div>
        </div>
    )
}
