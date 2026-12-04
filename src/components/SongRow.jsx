import React from 'react'
import "./SongRow.css"

export default function SongRow({selected, playing, track, selectFunc}) {
    const selectedClassName = selected? " selected" : "";
    // Spotify lists the biggest image first, and loading those makes the card flip lag
    const smallestCover = track.album.images[track.album.images.length - 1];
    return (
        <div className={"song_row"+selectedClassName} onClick={selectFunc}>
            <img className="song_album" src={smallestCover?.url} alt=""/>
            <div className="song_info">
                <h1>{track.name}</h1>
                <p>{track?.artists.slice(0,1).map(artist => artist.name).join(", ")}
                </p>
            </div>
            {playing && <div className="song_wave"><span/><span/><span/></div>}
        </div>
    )
}
