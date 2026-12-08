import React, {useState} from 'react'
import './Header.css'
import SearchIcon from "@material-ui/icons/Search"

const onEnterInputHandler = (e, onSearchCallback) => {
    if(e.code==='Enter'){
        console.log(e.target.value)
        onSearchCallback(e.target.value)
    }
}



export default function Header({onSearch, centered, defaultValue}) {
    const [iconDisplay, iconDisplayDispatch] =  useState(true);

    

    return (
        <div className={`header ${centered ? "header_centered" : ""}`}>

            <div className="header_left">
                {iconDisplay && <SearchIcon/>}
                <input className="header_input"
                 placeholder="Search for artists, songs or albums"
                  type="text"
                  defaultValue={defaultValue}
                  autoFocus
                  onFocus={(e)=>iconDisplayDispatch(false)}
                  onBlur={(e)=>iconDisplayDispatch(true)}
                  
                  onKeyUp={e => onEnterInputHandler(e, onSearch)}/>


            </div>
        </div>
    )
}
