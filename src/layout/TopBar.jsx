import React from 'react'
import {NavLink} from 'react-router-dom'
import {Avatar} from '@material-ui/core'
import {useDataLayerValue} from '../state/DataLayer'
import {logout} from '../utils/spotify'
import './TopBar.css'
import logo from '../images/spotilyLogoTransparent.png'

export default function TopBar() {
    const [{user}] = useDataLayerValue();

    return (
        <header className="top_bar">
            <nav>
                <NavLink exact to="/">Home</NavLink>
                <NavLink to="/search">Search</NavLink>
            </nav>
            <img src={logo} alt="Spotily"/>
            <div className="top_bar_user">
                <Avatar src={user?.images?.[0]?.url} alt={user?.display_name}/>
                <h4>{user?.display_name}</h4>
                <button onClick={logout}>Log out</button>
            </div>
        </header>
    )
}
