import React from 'react'
import SongRow from './SongRow'
import CardFlip from './CardFlip'
import "./Body.css";
import { useDataLayerValue } from '../state/DataLayer';


export default function SongsBody({data, selectTrack, artistFilter = "", flipIn, children}) {
    const [{trackSelected, isPlaying}] = useDataLayerValue()
    console.log(data)
    return (
        <div>
            { data?.tracks && children}
        <CardFlip className="body_songs" flipKey={`${data?.id} ${artistFilter}`} flipIn={flipIn}>
            
        {data?.tracks?.items?.map((item) => {
            if (artistFilter.length > 0 && !item?.track?.artists[0]?.name?.includes(artistFilter)) return null;

            //track will be set to a different property depending on how the data comes from spotify
            const track = item.track? item.track : item;
            const selected = trackSelected?.track === track;
            return (
                <SongRow
                    selected={selected}
                    playing={selected && isPlaying}
                    // new cards for a new playlist, so they don't show the old album covers while loading
                    key={`${data.id} ${data.tracks.items.indexOf(item)}`}
                    track={track}
                    selectFunc={selected ? undefined : () => selectTrack(item)}
                />
            );
        })}
      </CardFlip>
                    </div>
    )
}
