import React, {useState, useEffect, useLayoutEffect, useRef} from 'react'

import {formatString} from '../utils/utils.js';
import "./Lyrics.css"
import { useDataLayerValue } from '../state/DataLayer';
import { isSameTrack } from '../state/reducer';

import CircularProgress from '@material-ui/core/CircularProgress';

export default function Lyrics({isExpanded}) {
    const [{trackSelected, spotify_player, isPlaying, seeks}, dispatch] = useDataLayerValue();
    const [songLyrics, setLyrics] = useState("No Lyircs")
    const [syncedLyrics, setSyncedLyrics] = useState([])
    const [position, setPosition] = useState(-1) // milliseconds, -1 until the player is on this song
    // the line clicked, until the player has skipped there
    const [seekTo, setSeekTo] = useState(null)
    const lyricsRef = useRef(null)
    const [isLoading, setLoading] = useState(false);

    useEffect(()=>{
        let outdated = false;
        setSyncedLyrics([])
        setPosition(-1)
        if(trackSelected){
        console.log(trackSelected)
        const lyricsBaseUrl = new URL(import.meta.env.VITE_LYRICS_URL);
        const songName = trackSelected?.track ? trackSelected.track.name : trackSelected.name;
        const songArtist = trackSelected?.track ? trackSelected.track.artists[0]?.name : trackSelected.artists[0]?.name;
        lyricsBaseUrl.searchParams.append("artist", songArtist);
        lyricsBaseUrl.searchParams.append("songName",songName);
        setLoading(true)
        console.log(lyricsBaseUrl)
        fetch(lyricsBaseUrl)
        .then(res => res.json()        )
        .then(data=>{
            // another song may have been selected in the meantime
            if(outdated) return;
            // first, so the lines are on the page when the current one is scrolled to
            setLoading(false)
            if(data){
                setLyrics(data.lyrics)
                setSyncedLyrics(data.syncedLyrics)
            }
            else {
                setLyrics("no lyrics")
            }
        })
        .catch(e=>{
            if(outdated) return;
            setLyrics("No Lyrics")
            setLoading(false)
        });
        }
        return () => { outdated = true }
    }, [trackSelected])

    useEffect(()=>{
        if(!isExpanded || !spotify_player) return;
        let outdated = false;
        const updatePosition = async () => {
            // null if playing on another device
            const state = await spotify_player.getCurrentState();
            // after a click, the player is briefly still on the previous song
            if(!outdated && isSameTrack(trackSelected?.track, state?.track_window.current_track)){
                setPosition(state.position)
            }
        }
        updatePosition()
        const timer = isPlaying && setInterval(updatePosition, 250);
        return () => {
            outdated = true;
            clearInterval(timer)
        }
    }, [isExpanded, isPlaying, spotify_player, trackSelected, seeks])

    const seek = async ms => {
        setSeekTo(ms)
        await spotify_player.seek(ms)
        setPosition(ms)
        setSeekTo(null)
        dispatch({type: "SEEKED"})
    }

    const currentLine = syncedLyrics.findLastIndex(line => line.timeMs <= (seekTo ?? position));

    useLayoutEffect(()=>{
        if(currentLine === -1) return;
        const lyrics = lyricsRef.current;
        // runs right away, and again while the card grows
        const observer = new ResizeObserver(()=>{
            const line = lyrics.children[currentLine];
            // scrollIntoView could also scroll the page behind the card
            lyrics.scrollTo({top: line.offsetTop + line.offsetHeight/2 - lyrics.clientHeight/2})
        })
        observer.observe(lyrics)
        return () => observer.disconnect()
    }, [currentLine])

    let ids = 0;
    const getId = ()=>{
        ids +=1;
        return ids
    }
    return (
        <div className="lyrics" ref={lyricsRef}>
            {isLoading ?
                <CircularProgress color="inherit"/>
            : syncedLyrics.length > 0 ?
                syncedLyrics.map((line, i)=>(
                    <p key={i} className="synced_line" aria-current={i === currentLine}>
                        <button onClick={()=>seek(line.timeMs)}>{line.text}</button>
                    </p>
                ))
            :
                formatString(songLyrics, 7).map(piece=>(
                    <p key={getId()}>{piece}</p>
                ))
            }
        </div>
    )
}
