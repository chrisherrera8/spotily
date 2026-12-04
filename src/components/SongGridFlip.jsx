import React from 'react'

const HALF_TURN = 200
const FACING = "perspective(700px) rotateY(0deg)"

// Turns the song cards over like tiles when the artist filter changes, but not when a playlist opens.
// A class, because only getSnapshotBeforeUpdate can see the old cards before React changes them.
export default class SongGridFlip extends React.Component {
    grid = React.createRef()
    animations = []
    oldCards = []

    getSnapshotBeforeUpdate(prevProps) {
        if (prevProps.data !== this.props.data || prevProps.filter === this.props.filter) return null
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null

        this.oldCards.forEach(card => card.remove())
        return Array.from(this.grid.current.children, card => {
            const copy = card.cloneNode(true)
            Object.assign(copy.style, {
                position: "absolute",
                boxSizing: "border-box",
                pointerEvents: "none",
                left: `${card.offsetLeft}px`,
                top: `${card.offsetTop}px`,
                width: `${card.offsetWidth}px`,
                height: `${card.offsetHeight}px`,
            })
            return copy
        })
    }

    componentDidUpdate(prevProps, prevState, oldCards) {
        if (!oldCards) return
        this.animations.forEach(animation => animation.cancel())
        this.oldCards = oldCards
        const delay = i => Math.min(i, 20) * 30

        // the new cards wait edge-on, where they can't be seen, until the old ones have turned away
        this.animations = Array.from(this.grid.current.children, (card, i) => card.animate(
            [{transform: "perspective(700px) rotateY(-90deg)"}, {transform: FACING}],
            {duration: HALF_TURN, delay: delay(i) + HALF_TURN, easing: "ease-out", fill: "backwards"}
        ))

        this.grid.current.prepend(...oldCards)
        oldCards.forEach((card, i) => {
            card.animate(
                [{transform: FACING}, {transform: "perspective(700px) rotateY(90deg)"}],
                {duration: HALF_TURN, delay: delay(i), easing: "ease-in", fill: "forwards"}
            ).onfinish = () => card.remove()
        })
    }

    render() {
        return <div className="body_songs" ref={this.grid}>{this.props.children}</div>
    }
}
