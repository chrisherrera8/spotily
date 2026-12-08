import React from 'react'
import './LoadingScreen.css'
import logo from '../images/spotilyLogoTransparent.png'

// shown while the home page's playlist, songs and artists load, so it opens with them in place
export default function LoadingScreen() {
    return (
        <div className="loading_screen" role="status" aria-label="Loading your music">
            <img className="loading_logo" src={logo} alt=""/>
            <div className="loading_bars" aria-hidden="true">
                <span/><span/><span/><span/>
            </div>
        </div>
    )
}
