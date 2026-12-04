import React from 'react'
import SongRow from './SongRow'
import SongGrid from './SongGridFlip'
import "./Body.css";
import { useDataLayerValue } from '../state/DataLayer';


export default function SongsBody({data, selectTrack, children}) {
    const [{trackSelected, artist_filter, isPlaying}] = useDataLayerValue()
    console.log(data)
    return (
        <div>
            { data?.tracks && children}
        <SongGrid data={data} filter={artist_filter}>
            
        {data?.tracks?.items?.map((item) => {
            if (artist_filter.length > 0 && !item?.track?.artists[0]?.name?.includes(artist_filter)) return null;

            //track will be set to a different property depending on how the data comes from spotify
            const track = item.track? item.track : item;
            const selected = trackSelected?.track === track;
            return (
                <SongRow
                    selected={selected}
                    playing={selected && isPlaying}
                    key={data?.tracks?.items?.indexOf(item)}
                    track={track}
                    selectFunc={selected ? undefined : () => selectTrack(item)}
                />
            );
        })}
      </SongGrid>
                    </div>
    )
}
