import React, {useLayoutEffect, useRef} from 'react'
import './LoadingScreen.css'
import logo from '../images/spotilyLogoTransparent.png'

const FLIGHT = 700 // milliseconds the logo takes to reach the top bar

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

// Shown while the home page's playlist, songs and artists load, so it opens with them in place.
// With leaveTo, the bars fade out and the logo moves up and shrinks into that element,
// the top bar's logo, then onLeft is called.
export default function LoadingScreen({leaveTo, onLeft}) {
    const logoRef = useRef(null)

    // a layout effect, so the logo starts moving before the page is drawn
    useLayoutEffect(() => {
        if (!leaveTo) return
        if (prefersReducedMotion()) {
            onLeft()
            return
        }
        const logoImage = logoRef.current
        // carry on from where the glow is, instead of jumping
        const {opacity, filter} = getComputedStyle(logoImage)
        logoImage.style.animation = "none"

        const from = logoImage.getBoundingClientRect()
        const to = leaveTo.current.getBoundingClientRect()
        const scale = to.height / from.height
        // from centre to centre: the top bar's logo may not know its width yet, but it is centred
        const x = (to.left + to.width / 2) - (from.left + from.width / 2)
        const y = (to.top + to.height / 2) - (from.top + from.height / 2)

        const flight = logoImage.animate([
            {opacity, filter, transform: "none"},
            {opacity: 1, filter: "none", transform: `translate(${x}px, ${y}px) scale(${scale})`},
        ], {duration: FLIGHT, easing: "ease-in-out", fill: "forwards"})
        flight.onfinish = onLeft
        return () => flight.cancel()
    // it leaves once
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [Boolean(leaveTo)])

    return (
        <div className={`loading_screen ${leaveTo ? "loading_screen_leaving" : ""}`}
            role="status" aria-label="Loading your music">
            <img className="loading_logo" src={logo} alt="" ref={logoRef}/>
            <div className="loading_bars" aria-hidden="true">
                <span/><span/><span/><span/>
            </div>
        </div>
    )
}
