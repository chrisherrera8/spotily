import React, {useRef, useState} from 'react'
import VolumeOffIcon from "@material-ui/icons/VolumeOff"
import VolumeDownIcon from "@material-ui/icons/VolumeDown"
import VolumeUpIcon from "@material-ui/icons/VolumeUp"
import {IconButton} from "@material-ui/core"
import { useDataLayerValue } from '../state/DataLayer';

const KEY_STEPS = {ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2};

const clamp = volume => Math.min(1, Math.max(0, Math.round(volume * 100) / 100));

// a volume button that mutes and unmutes, and shows, on hover, a triangle to drag the volume up or down
export default function VolumeControl() {
    const [{spotify_player, volume}, dispatch] = useDataLayerValue();
    const [isDragging, setDragging] = useState(false);
    const triangle = useRef(null);
    // what unmuting goes back to
    const lastHeard = useRef(volume || 1);

    const setVolume = value => {
        const next = clamp(value);
        if(next === volume) return;
        spotify_player.setVolume(next);
        dispatch({type: "SET_VOLUME", volume: next});
    }

    // when dragged down to silence, unmuting goes back to the volume before the drag
    const startDragFrom = () => {
        if(volume > 0) lastHeard.current = volume;
    }

    const toggleMute = () => {
        if(volume > 0){
            lastHeard.current = volume;
            setVolume(0);
        } else {
            setVolume(lastHeard.current);
        }
    }

    // the top of the triangle is full volume, its point is silence
    const volumeAt = clientY => {
        const {top, height} = triangle.current.getBoundingClientRect();
        return 1 - (clientY - top) / height;
    }

    const startDrag = e => {
        e.preventDefault();
        triangle.current.focus();
        triangle.current.setPointerCapture?.(e.pointerId);
        setDragging(true);
        startDragFrom();
        setVolume(volumeAt(e.clientY));
    }
    const drag = e => {
        if(isDragging) setVolume(volumeAt(e.clientY));
    }

    const onKeyDown = e => {
        const step = KEY_STEPS[e.key];
        const value = e.key === "Home" ? 0 : e.key === "End" ? 1 : step !== undefined ? volume + step : null;
        if(value === null) return;
        e.preventDefault();
        startDragFrom();
        setVolume(value);
    }

    const Icon = volume === 0 ? VolumeOffIcon : volume < 0.5 ? VolumeDownIcon : VolumeUpIcon;
    const percent = Math.round(volume * 100);

    return (
        <div className={isDragging ? "volume_control volume_control_open" : "volume_control"}>
            <IconButton className="volume_button" size="small" aria-label={volume === 0 ? "Unmute" : "Mute"} onClick={toggleMute}>
                <Icon fontSize="small"/>
            </IconButton>
            <div className="volume_popup">
                <div
                    className="volume_triangle"
                    ref={triangle}
                    role="slider"
                    tabIndex={0}
                    aria-label="Volume"
                    aria-orientation="vertical"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    aria-valuetext={`${percent}%`}
                    onPointerDown={startDrag}
                    onPointerMove={drag}
                    onPointerUp={()=>setDragging(false)}
                    onPointerCancel={()=>setDragging(false)}
                    onKeyDown={onKeyDown}
                >
                    <div className="volume_fill" style={{height: `${percent}%`}}/>
                </div>
            </div>
        </div>
    )
}
