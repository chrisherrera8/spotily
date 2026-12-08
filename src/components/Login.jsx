import React from 'react'
import './Login.css'
import { loginWithSpotify } from '../utils/spotify'
import logo from '../images/spotilyLogoTransparent.png'
import MovingLines from './MovingLines'
import DrawnLogo from './DrawnLogo'
import { LOGO_PEN_PATH } from './logoPenPath'

export default function Login() {
    return (
        <div className="login">
            <MovingLines/>
            <DrawnLogo className="login_logo" src={logo} strokes={LOGO_PEN_PATH}/>
            <button onClick={loginWithSpotify}>Log into Spotify</button>
        </div>
        
    )
}
