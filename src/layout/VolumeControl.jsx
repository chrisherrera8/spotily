import React, {useRef, useState} from 'react'
import VolumeOffIcon from "@material-ui/icons/VolumeOff"
import VolumeDownIcon from "@material-ui/icons/VolumeDown"
import VolumeUpIcon from "@material-ui/icons/VolumeUp"
import {IconButton, Slider} from "@material-ui/core"
import { useDataLayerValue } from '../state/DataLayer';

// a volume button that mutes and unmutes, and shows, on hover, a slider that tapers from silent to loud
export default function VolumeControl() {
    const [{spotify_player, volume}, dispatch] = useDataLayerValue();
    const [isDragging, setDragging] = useState(false);
    // what unmuting goes back to
    const lastHeard = useRef(volume || 1);

    const setVolume = next => {
        if(next === volume) return;
        spotify_player.setVolume(next);
        dispatch({type: "SET_VOLUME", volume: next});
    }

    const toggleMute = () => {
        if(volume > 0){
            lastHeard.current = volume;
            setVolume(0);
        } else {
            setVolume(lastHeard.current);
        }
    }

    const slide = percent => {
        // when dragged down to silence, unmuting goes back to the volume from before the drag
        if(!isDragging && volume > 0) lastHeard.current = volume;
        setDragging(true);
        setVolume(percent / 100);
    }

    // the slider marks its knob as keyboard focused even after a drag, which would keep it on screen;
    // after a drag it lets go of the focus, so it goes away when the pointer leaves
    const drop = e => {
        setDragging(false);
        if(e.type !== "keydown") document.activeElement?.blur();
    }

    const Icon = volume === 0 ? VolumeOffIcon : volume < 0.5 ? VolumeDownIcon : VolumeUpIcon;
    const percent = Math.round(volume * 100);

    return (
        <div className={isDragging ? "volume_control volume_control_open" : "volume_control"}>
            <IconButton className="volume_button" size="small" aria-label={volume === 0 ? "Unmute" : "Mute"} onClick={toggleMute}>
                <Icon fontSize="small"/>
            </IconButton>
            <div className="volume_popup">
                <Slider
                    className="volume_slider"
                    aria-label="Volume"
                    min={0}
                    max={100}
                    value={percent}
                    getAriaValueText={value => `${value}%`}
                    // the tapered bar is filled up to here
                    style={{"--volume": `${percent}%`}}
                    onChange={(e, value)=>slide(value)}
                    onChangeCommitted={drop}
                />
            </div>
        </div>
    )
}
