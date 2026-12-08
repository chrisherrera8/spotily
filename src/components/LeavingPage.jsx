import React, { useEffect, useRef, useState } from 'react'
import { useRouteMatch } from 'react-router-dom'

import './LeavingPage.css'

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

// Shows its page at `path`, like a Route, but keeps it on screen after leaving,
// while it moves out to the right, as if the next page pushed it away.
// The same element stays while it leaves, so coming back in the meantime doesn't reload the page.
export default function LeavingPage({path, children}) {
    const open = useRouteMatch(path) !== null
    const [wasOpen, setWasOpen] = useState(open)
    const [leaving, setLeaving] = useState(false)
    if (open !== wasOpen) {
        setWasOpen(open)
        setLeaving(!open && !prefersReducedMotion())
    }

    const page = useRef(null)
    useEffect(() => {
        if (!leaving) return
        const node = page.current
        // the page's own cards and titles animate too
        const moved = e => { if (e.target === node) setLeaving(false) }
        node.addEventListener("animationend", moved)
        return () => node.removeEventListener("animationend", moved)
    }, [leaving])

    if (!open && !leaving) return null
    return (
        <div
            className={leaving ? "page page_leaving" : "page"}
            aria-hidden={leaving || undefined}
            ref={page}
        >
            {children}
        </div>
    )
}
