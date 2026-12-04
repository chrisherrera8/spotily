import React, {useState, useEffect} from 'react'

import {formatString} from '../utils/utils.js';
import "./Lyrics.css"
import { useDataLayerValue } from '../state/DataLayer';

import CircularProgress from '@material-ui/core/CircularProgress';

export default function Lyrics() {
    const [{trackSelected}] = useDataLayerValue();
    const [songLyrics, setLyrics] = useState("No Lyircs")
    const [isLoading, setLoading] = useState(false);
    console.log(import.meta.env.VITE_LYRICS_URL)

    useEffect(()=>{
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
            if(data){
                setLyrics(data.lyrics)
            }
            else {
                setLyrics("no lyrics")
            }
            setLoading(false)
        })
        .catch(e=>{setLyrics("No Lyrics")

        setLoading(false)
    });
        }
    }, [trackSelected])

    let ids = 0;
    const getId = ()=>{
        ids +=1;
        return ids
    }
    return (
        <div className="lyrics">
            {isLoading ?
                <CircularProgress color="inherit"/>
            :
                formatString(songLyrics, 7).map(piece=>(
                    <p key={getId()}>{piece}</p>
                ))
            }
        </div>
    )
}
