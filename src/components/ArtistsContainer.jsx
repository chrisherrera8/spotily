import React, {useLayoutEffect, useRef, useState} from 'react'
import ChevronLeftIcon from "@material-ui/icons/ChevronLeft";
import ChevronRightIcon from "@material-ui/icons/ChevronRight";
import {IconButton} from "@material-ui/core"
import CardFlip from "./CardFlip"
import "./ArtistsContainer.css"

const NAME_SPEED = 40 // pixels a second, so a long name isn't too fast to read
const NAME_PAUSE = 1000 // milliseconds the name waits at each end

// the names sliding now
const nameSlides = new WeakMap()

// slides a name that doesn't fit to its end and back, at the same speed however long it is
const slideName = (card) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const name = card.querySelector("p")
    const text = name.firstElementChild
    // offsetWidth, which leaves out the card growing on hover
    const hidden = text.offsetWidth - name.clientWidth
    if (hidden <= 0) return
    const slide = hidden / NAME_SPEED * 1000
    const total = 2 * (NAME_PAUSE + slide)
    const start = "translateX(0)"
    const end = `translateX(${-hidden}px)`
    nameSlides.set(card, text.animate([
        {transform: start, offset: 0},
        {transform: start, offset: NAME_PAUSE / total, easing: "ease-in-out"},
        {transform: end, offset: (NAME_PAUSE + slide) / total},
        {transform: end, offset: (2 * NAME_PAUSE + slide) / total, easing: "ease-in-out"},
        {transform: start, offset: 1},
    ], {duration: total, iterations: Infinity}))
}

const stopName = (card) => {
    nameSlides.get(card)?.cancel()
    nameSlides.delete(card)
}

// also shows albums: square covers instead of round pictures
export default function ArtistsContainer({artists, handleArtistSelection, isSelected, flipKey, flipIn, isAlbum = false, children}) {
    const listRef = useRef(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const updateArrows = () => {
        const {scrollLeft, clientWidth, scrollWidth} = listRef.current;
        // browsers can stop a fraction of a pixel before the end
        setCanScrollLeft(scrollLeft > 1);
        setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 1);
    }

    const scroll = (direction) => {
        const list = listRef.current;
        list.scrollBy({left: direction * list.clientWidth * 0.8, behavior: "smooth"});
    }

    // the observer also runs once when it starts, which covers a new list of artists
    // a layout effect, so it stops before the list is removed from the page
    useLayoutEffect(() => {
        if (!listRef.current) return;
        listRef.current.scrollLeft = 0;
        const observer = new ResizeObserver(updateArrows);
        observer.observe(listRef.current);
        return () => observer.disconnect();
    }, [artists])

    if(artists?.length>0)  
     return (
        <div>
            {children}
        <div className="artists_scroller">
        {canScrollLeft &&
            <IconButton className="artists_arrow artists_arrow_left" size="small" aria-label="Previous artists" onClick={()=>scroll(-1)}>
                <ChevronLeftIcon/>
            </IconButton>
        }
        <CardFlip className="artists_container" flipKey={flipKey} flipIn={flipIn} listRef={listRef} onScroll={updateArrows}>
            {artists && artists.map(artist => {
            return (<div key={artist.id} 
                className={`single_artist_container ${isAlbum ? "album" : ""} ${isSelected(artist) ? "selected" : ""}`}
                onClick={()=>handleArtistSelection(artist)}
                onMouseEnter={isAlbum ? event => slideName(event.currentTarget) : undefined}
                onMouseLeave={isAlbum ? event => stopName(event.currentTarget) : undefined}>
                {/* an album's smallest cover is too small for the card */}
                <img src={artist?.images?.[isAlbum ? 1 : 2]?.url} alt=""/>
                {/* the span slides, so a long album name can be read on hover */}
                <p title={artist.name}><span>{artist.name}</span></p>
            </div>)
        })}
            
        </CardFlip>
        {canScrollRight &&
            <IconButton className="artists_arrow artists_arrow_right" size="small" aria-label="Next artists" onClick={()=>scroll(1)}>
                <ChevronRightIcon/>
            </IconButton>
        }
        </div>
        </div> 
    ); else return null;
}
