import React from 'react'
import {NavLink} from 'react-router-dom'
import './TopBar.css'
import logo from '../images/spotilyLogoTransparent.png'

export default function TopBar() {
    return (
        <header className="top_bar">
            <nav>
                <NavLink exact to="/">Home</NavLink>
                <NavLink to="/search">Search</NavLink>
            </nav>
            <img src={logo} alt="Spotily"/>
        </header>
    )
}
