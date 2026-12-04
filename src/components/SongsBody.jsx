import React from 'react'
import SongRow from './SongRow'
import SongGrid from './SongGridFlip'
import "./Body.css";
import { useDataLayerValue } from '../state/DataLayer';


export default function SongsBody({data, selectTrack, children}) {
    const [{trackSelected, artist_filter}] = useDataLayerValue()
    console.log(data)
    return (
        <div>
            { data?.tracks && children}
        <SongGrid data={data} filter={artist_filter}>
            
        {data?.tracks?.items?.map((item) => {
            if (artist_filter.length > 0 && !item?.track?.artists[0]?.name?.includes(artist_filter)) return null;

            const selected = trackSelected === item;
            return (
                <SongRow
                    selected={selected}
                    key={data?.tracks?.items?.indexOf(item)}
                    //track will be set to a different property depending on how the data comes from spotify
                    track={item.track? item.track : item}
                    selectFunc={selected ? undefined : () => selectTrack(item)}
                />
            );
        })}
      </SongGrid>
                    </div>
    )
}
