import React, {useState, useEffect, useRef} from "react"
import './App.css';
import Login from './components/Login'
import PlayerCard from "./layout/PlayerCard"
import MainScreen from "./layout/MainScreen";
import LyricsModal from "./components/LyricsModal";
import Sidebar from './layout/Sidebar';
import TopBar from './layout/TopBar';
import Search from './components/Search'
import {BrowserRouter as Router, Route} from 'react-router-dom'; 
import {useDataLayerValue} from "./state/DataLayer"
import { getTokenFromSpotify } from "./utils/spotify";
import SpotifyWebApi from "spotify-web-api-js"
import PlayerBody from "./components/PlayerBody";

const spotify = new SpotifyWebApi();

const getUserPlaylistsHandler = (token)=>{
  const url = new URL("https://api.spotify.com/v1/me/playlists");
  url.searchParams.append("limit", 50);
  return fetch(url, {
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }}).then(res => res.json())
}
const getSinglePlaylist = (token, playlist)=>{
  const url = new URL(`https://api.spotify.com/v1/playlists/${playlist?.id}`);
  return fetch(url, {
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }}).then(res => res.json())
}

function App() {
  const [{token}, dispatch] = useDataLayerValue();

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
    if(_token){
      spotify.setAccessToken(_token);
      dispatch({
        type: "SET_TOKEN",
        token : _token,
      });
      spotify.getMe().then(user=>{
        dispatch({
          type: 'SET_USER',
          user: user
        });

      });
      getUserPlaylistsHandler(_token).then(playlists => {
        dispatch ({
          type:"SET_PLAYLISTS",
          playlists: playlists,
        });
        getSinglePlaylist(_token, playlists?.items[0]).then(data=>dispatch({
          type:"SET_CURRENT_PLAYLIST",
          playlist: data
        }))
      })

    }
    }).catch(console.error);

  },[dispatch]);

  const [showModal, setShowModal] = useState(false);
  const hideModalHandler = () => {
      setShowModal(false);
  }
  const toggleModal = () => {
      setShowModal(!showModal);
  }

  return (
    <Router>
      <div className="App">
          {
            token ? (
              <> 
              <LyricsModal showModal={showModal} hideFunc={hideModalHandler} ></LyricsModal>
                
                  <TopBar/>
                  <MainScreen>
                    <Sidebar/>

                    <div className="main_content">
                      <Route exact path = "/" render={(props)=>(
                        <PlayerBody/>)}/>  
                      <Route path ="/search">
                        <Search/>
                      </Route>

                      <PlayerCard showModalFunc = {toggleModal}/>
                    </div>
                  </MainScreen>
                </>
            )
            : (<Login/>)
          }
      </div>
    </Router>
  );
}

export default App;
