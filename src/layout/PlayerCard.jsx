import './PlayerCard.css'

import React, {useState} from 'react'
import MusicNote from "@material-ui/icons/MusicNote";
import SkipIcon from "@material-ui/icons/SkipNext";
import SkipPreviousIcon from "@material-ui/icons/SkipPrevious";
import PlayCircleFilledIcon from "@material-ui/icons/PlayCircleFilled";
import PauseCircleFilledIcon from '@material-ui/icons/PauseCircleFilled';
import ExpandMoreIcon from "@material-ui/icons/ExpandMore";
import VolumeDownIcon from "@material-ui/icons/VolumeDown"
import {IconButton, Slider} from "@material-ui/core"
import { useDataLayerValue } from '../state/DataLayer';
import Lyrics from '../components/Lyrics';

export default function PlayerCard() {
    const [{spotify_player, trackSelected, isPlaying, volume}, dispatch] = useDataLayerValue();
    const [isExpanded, setExpanded] = useState(false);
    const pausePlayBack = () => {
        spotify_player.pause();
        dispatch({
            type: "TOGGLE_PLAYBACK",
            isPlaying: false
        })
    }
    const resumePlayBack = () => {
        dispatch({
            type: "TOGGLE_PLAYBACK",
            isPlaying: true
        })
        spotify_player.resume()
    }
    const setVolume=(val)=>{
        if(val>0){
        spotify_player.setVolume(val/100)
        dispatch({
            type: "SET_VOLUME",
            volume: val/100
            })
        }
    }

    if (!trackSelected) return null;

    const {name, artists, album} = trackSelected.track;
    // the player and the web API list the image sizes in different orders
    const albumArt = (album?.images.find(image => image.width === 300) || album?.images[0])?.url;

    return (
        <div className={isExpanded ? "player_card player_card_expanded" : "player_card"}>
            <IconButton className="lyrics_button" size="small" aria-label={isExpanded ? "Minimize" : "Lyrics"} onClick={()=>setExpanded(!isExpanded)}>
                {isExpanded ? <ExpandMoreIcon/> : <MusicNote/>}
            </IconButton>
            <div className="record">
                {albumArt && <img src={albumArt} alt=""/>}
            </div>
            <h4>{name}</h4>
            <p>{artists[0]?.name}</p>
            <div className="player_controls">
                <IconButton size="small" color="inherit" aria-label="Previous" onClick={()=>spotify_player.previousTrack()}>
                    <SkipPreviousIcon/>
                </IconButton>
                {isPlaying ?
                    <IconButton size="small" color="inherit" aria-label="Pause" onClick={pausePlayBack}>
                        <PauseCircleFilledIcon className="player_main_icon"/>
                    </IconButton>
                :
                    <IconButton size="small" color="inherit" aria-label="Play" onClick={resumePlayBack}>
                        <PlayCircleFilledIcon className="player_main_icon"/>
                    </IconButton>
                }
                <IconButton size="small" color="inherit" aria-label="Next" onClick={()=>spotify_player.nextTrack()}>
                    <SkipIcon/>
                </IconButton>
            </div>
            <div className="player_extras">
                <VolumeDownIcon fontSize="small"/>
                <Slider aria-label="Volume" value={volume*100} onChange={(e, val)=>setVolume(val)}/>
            </div>
            <Lyrics isExpanded={isExpanded}/>
        </div>
    )
}
