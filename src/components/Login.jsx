import React from 'react'
import './Login.css'
import { loginWithSpotify } from '../utils/spotify'
import logo from '../images/spotilyLogoTransparent.png'
import MovingLines from './MovingLines'



export default function Login() {
    return (
        <div className="login">
            <MovingLines/>
            <img src= {logo} alt=""></img>
                <button onClick={loginWithSpotify}>Log into Spotify</button>
        </div>
        
    )
}
