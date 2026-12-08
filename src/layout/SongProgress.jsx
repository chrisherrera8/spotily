import React, {useEffect, useState} from 'react'
import {Slider} from "@material-ui/core"
import { useDataLayerValue } from '../state/DataLayer';
import { isSameTrack } from '../state/reducer';

// 83000 -> "1:23"
export const formatTime = ms => {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// the song's progress, which can be dragged or clicked to skip to any point;
// keyed by song, so it starts again at 0:00
export default function SongProgress() {
    const [{spotify_player, trackSelected, isPlaying, seeks}, dispatch] = useDataLayerValue();
    const [position, setPosition] = useState(0); // milliseconds
    const [duration, setDuration] = useState(trackSelected?.track.duration_ms ?? 0);
    // where the bar is being dragged to, until the player has skipped there
    const [seekTo, setSeekTo] = useState(null);

    useEffect(()=>{
        if(!spotify_player) return;
        let outdated = false;
        const updatePosition = async () => {
            // null if playing on another device
            const state = await spotify_player.getCurrentState();
            // after a click, the player is briefly still on the previous song
            if(!outdated && isSameTrack(trackSelected?.track, state?.track_window.current_track)){
                setPosition(state.position);
                if(state.duration) setDuration(state.duration);
            }
        }
        updatePosition();
        const timer = isPlaying && setInterval(updatePosition, 250);
        return () => {
            outdated = true;
            clearInterval(timer);
        }
    }, [isPlaying, spotify_player, trackSelected, seeks])

    const seek = async ms => {
        setSeekTo(ms);
        await spotify_player.seek(ms);
        setPosition(ms);
        setSeekTo(null);
        dispatch({type: "SEEKED"});
    }

    const shown = Math.min(seekTo ?? position, duration);

    return (
        <div className="song_progress">
            <span>{formatTime(shown)}</span>
            <Slider
                aria-label="Song position"
                min={0}
                max={duration}
                step={1000}
                value={shown}
                getAriaValueText={formatTime}
                onChange={(e, ms)=>setSeekTo(ms)}
                onChangeCommitted={(e, ms)=>seek(ms)}
            />
            <span>{formatTime(duration)}</span>
        </div>
    )
}
