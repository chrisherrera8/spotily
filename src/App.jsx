import React, {useEffect, useRef, useState} from "react"
import './App.css';
import Login from './components/Login'
import PlayerCard from "./layout/PlayerCard"
import MainScreen from "./layout/MainScreen";
import Sidebar from './layout/Sidebar';
import TopBar from './layout/TopBar';
import Search from './components/Search'
import LeavingPage from './components/LeavingPage'
import {BrowserRouter as Router} from 'react-router-dom';
import {useDataLayerValue} from "./state/DataLayer"
import { getTokenFromSpotify } from "./utils/spotify";
import { spotifyFetch } from "./utils/spotifyFetch";
import SpotifyWebApi from "spotify-web-api-js"
import PlayerBody from "./components/PlayerBody";
import LoadingScreen from "./components/LoadingScreen";
import BackendStatus from "./components/BackendStatus";
import { fetchPlaylistArtists } from "./utils/playlistArtists";
import { preloadImages } from "./utils/preloadImages";

const spotify = new SpotifyWebApi();

const getUserPlaylistsHandler = (token)=>{
  const url = new URL("https://api.spotify.com/v1/me/playlists");
  url.searchParams.append("limit", 50);
  return spotifyFetch(url, token)
}
const getSinglePlaylist = (token, playlist)=>
  spotifyFetch(`https://api.spotify.com/v1/playlists/${playlist?.id}`, token)

// the most the loading screen waits for pictures; the page opens without the slow ones
const IMAGES_MAX_WAIT = 3000
// about as many songs as the page shows at first
const SONGS_PRELOADED = 20

// the pictures the home page shows first: the playlists' covers, and the first playlist's artists and first songs
const homeImages = (playlists, playlist, artists) => [
  ...(playlists?.items ?? []).map(item => item?.images?.[0]?.url),
  // the sizes the page uses
  ...artists.map(artist => artist?.images?.[2]?.url),
  ...(playlist?.tracks?.items ?? []).slice(0, SONGS_PRELOADED)
    .map(item => item.track?.album?.images?.at(-1)?.url),
]

// the user, their playlists, and the first playlist with its songs, artists and pictures
const loadHome = (token, dispatch) => Promise.allSettled([
  spotify.getMe().then(user => dispatch({type: 'SET_USER', user})),
  getUserPlaylistsHandler(token).then(async playlists => {
    dispatch({type: "SET_PLAYLISTS", playlists});
    const playlist = await getSinglePlaylist(token, playlists?.items[0]);
    dispatch({type: "SET_CURRENT_PLAYLIST", playlist});
    const artists = await fetchPlaylistArtists(playlist, token);
    dispatch({type: "SET_PLAYLIST_ARTISTS", playlist, artists});
    await preloadImages(homeImages(playlists, playlist, artists), IMAGES_MAX_WAIT);
  }),
]).then(results => results
  .filter(result => result.status === "rejected")
  .forEach(result => console.error(result.reason)))

function App() {
  const [{token}, dispatch] = useDataLayerValue();

  // true until we know if there is a saved login, so the login page doesn't flash on refresh,
  // and then until the home page's data has loaded, so it opens with everything in place
  const [loading, setLoading] = useState(true);
  // once loaded, the loading screen's logo moves into the top bar, then the page comes in
  const [logoLanded, setLogoLanded] = useState(false);
  const topBarLogo = useRef(null);

  const playerCreated = useRef(false);

  window.onSpotifyWebPlaybackSDKReady = () =>{
    if(token && !playerCreated.current){
    playerCreated.current = true;
    const player = new window.Spotify.Player({
      name:'Spotilyrics player',
      getOAuthToken: cb => {
        cb(token);
      }
    })
    player.addListener('initialization_error', ({ message }) => { console.error("init_err: "+message); });
    player.addListener('authentication_error', ({ message }) => { console.error("auth_err:"+message); });
    player.addListener('account_error', ({ message }) => { console.error("acc_err: "+message); });
    player.addListener('playback_error', ({ message }) => { console.error("pb err: "+message); });

    // Playback status updates
    player.addListener('player_state_changed', playerState => {
      dispatch({
        type: "PLAYER_STATE_CHANGED",
        playerState: playerState,
      });
    });

    // Ready
    player.addListener('ready', ({ device_id }) => {
      dispatch({
        type: "SET_PLAYER_ID",
        player_id : device_id,
      });
    });

    // Not Ready
    player.addListener('not_ready', ({ device_id }) => {
      console.log('Device ID has gone offline', device_id);
    });

    dispatch({
      type: "SET_PLAYER",
      player: player
    })
    player.connect().then(console.log(player))
  }}

  // the SDK may finish loading before we have a token, so create the player now
  useEffect(()=>{
    if(token && window.Spotify?.Player){
      window.onSpotifyWebPlaybackSDKReady();
    }
  },[token]);

  useEffect(()=>{
    getTokenFromSpotify().then(_token => {
      if(!_token) return;
      spotify.setAccessToken(_token);
      dispatch({
        type: "SET_TOKEN",
        token : _token,
      });
      return loadHome(_token, dispatch);
    }).catch(console.error).finally(() => setLoading(false));

  },[dispatch]);

  return (
    <Router>
      <div className="App">
          {token && !loading && <TopBar logoRef={topBarLogo} logoHidden={!logoLanded}/>}
          {/* the same loading screen while loading and while leaving, so its bars fade out instead of vanishing;
              after the top bar, so the top bar's logo is on the page when this one sets off */}
          {token && !logoLanded && (
            <LoadingScreen leaveTo={loading ? undefined : topBarLogo} onLeft={() => setLogoLanded(true)}/>
          )}
          {token && logoLanded && (
            <MainScreen>
              <Sidebar/>

              <div className="main_content">
                {/* each page waits for the other to move out before coming in */}
                <LeavingPage exact path="/" toLeft>
                  <PlayerBody/>
                </LeavingPage>
                <LeavingPage path="/search">
                  <Search/>
                </LeavingPage>

                <PlayerCard/>
              </div>
            </MainScreen>
          )}
          {!token && !loading && <Login/>}
          {/* mounted from the start, so the lyrics server starts waking up while the app loads */}
          <BackendStatus hidden={loading || (token && !logoLanded)}/>
      </div>
    </Router>
  );
}

export default App;
