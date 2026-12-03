import React, { useState } from 'react'
import './Login.css'
import { loginWithSpotify } from './spotify'
import logo from './images/spotilyLogo.png'



export default function Login() {
    return (
        <div className="login">
            {/* Spotify Log in  */}
            <h1>Log in Component</h1>
            <img src= {logo} alt=""></img>
                <button onClick={loginWithSpotify}>Log into Spotify</button>
        </div>
        
    )
}
