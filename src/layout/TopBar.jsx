import React from 'react'
import {NavLink} from 'react-router-dom'
import {Avatar} from '@material-ui/core'
import {useDataLayerValue} from '../state/DataLayer'
import {logout} from '../utils/spotify'
import './TopBar.css'
import logo from '../images/spotilyLogoTransparent.png'

// logoRef and logoHidden let the loading screen's logo move into the top bar's place
export default function TopBar({logoRef, logoHidden = false}) {
    const [{user}] = useDataLayerValue();

    return (
        <header className="top_bar">
            <nav>
                <NavLink exact to="/">Home</NavLink>
                <NavLink to="/search">Search</NavLink>
            </nav>
            <img src={logo} alt="Spotily" ref={logoRef} className={logoHidden ? "top_bar_logo_hidden" : ""}/>
            <div className="top_bar_user">
                <Avatar src={user?.images?.[0]?.url} alt={user?.display_name}/>
                <h4>{user?.display_name}</h4>
                <button onClick={logout}>Log out</button>
            </div>
        </header>
    )
}
