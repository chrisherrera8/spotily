import React, { useEffect, useState } from "react";
import "./Body.css";
import SongsBody from './SongsBody'
import PlaylistCard from './PlaylistCard'
import ArtistsContainer from "./ArtistsContainer";
import { useDataLayerValue } from "../state/DataLayer";
import PlayCircleFilledIcon from "@material-ui/icons/PlayCircleFilled";

import axios from "axios";

const getArtistInfo = (artistUrl, token) => {
  const options = {
    url: artistUrl,
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  };
  return axios(options)
    .then((res) => {
      return res.data;
    })
    .catch((e) => console.log(e));
};

export default function PlayerBody() {
  const [
    { current_playlist, token, player_id, spotify_player, artist_filter, volume },
    dispatch,
  ] = useDataLayerValue();
  const [artistsFromPlaylist, setArtistsFromPlaylist] = useState([]);
  const handleArtistSelected = (artist)=>{
    if(artist?.name===artist_filter)
        dispatch({
            type: "SET_ARTIST_FILTER",
            artist_filter:""
        })
    else  dispatch({
        type: "SET_ARTIST_FILTER",
        artist_filter:artist?.name
    })
  }

  const selectTrack = (trackObj) => {
    console.log(trackObj)
    const index = current_playlist?.tracks?.items?.indexOf(trackObj);
    dispatch({
      type: "SELECT_TRACK",
      track: trackObj,
      isPlaying: true
    });
    startPlaylist(current_playlist, index);
  };

  const startPlaylist = (playlist, index) => {
    const context_uri = playlist?.uri;
    const offset = index ? index : 0;
    fetch(`https://api.spotify.com/v1/me/player/play?device_id=${player_id}`, {
      method: "PUT",
      body: JSON.stringify({
        context_uri: context_uri,
        offset: { position: offset },
      }),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    })
      .then(() => {
        spotify_player.setVolume(volume);
        spotify_player.resume();
      })
      .catch((e) => console.log("error" + e));
  };

  useEffect(() => {
    const getPlaylistArtists = () => {
      const promises = [];
      const artistFetched = [];
      const items = current_playlist?.tracks?.items;

      if (items) {
        for (let item of items) {
          const artistObj = item.track.artists[0];
          if (!artistFetched.includes(artistObj.name)) {
            promises.push(getArtistInfo(artistObj.href, token));
            artistFetched.push(artistObj.name);
          }
        }
        return promises;
      }
    };

    let outdated = false;
    Promise.all(getPlaylistArtists())
      // a failed request gives undefined instead of an artist
      .then((values) => {
        // another playlist may have been selected in the meantime
        if (!outdated) setArtistsFromPlaylist(values.filter(Boolean));
      })
      .catch((e) => console.log(e));
    return () => {
      outdated = true;
    };
  }, [current_playlist, token]);

  return (
    <div className="body">
      <div className="body_info">
        <PlaylistCard playlist={current_playlist} />
        <div className="body__infoText">
          <strong>PLAYLIST</strong>
          <h2>{current_playlist?.name}</h2>
          <div className="body_icons">
          <PlayCircleFilledIcon
            className="body_sh"
            onClick={() => startPlaylist(current_playlist)}
          />
        </div>
      </div>
    </div>
      <ArtistsContainer
        artists={artistsFromPlaylist}
        handleArtistSelection={handleArtistSelected}
        isSelected={(artist) => artist?.name === artist_filter}
        flipKey={artistsFromPlaylist.map((artist) => artist.id).join()}
      >
        <h1>Artists on this playlist</h1>
      </ArtistsContainer>

      <SongsBody data = {current_playlist} selectTrack = {selectTrack} artistFilter={artist_filter}></SongsBody>
    </div>
  );
}
