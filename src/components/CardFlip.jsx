import React from 'react'

const HALF_TURN = 200
// how long the first card takes to turn away and the new one to turn in
export const CARDS_FLIP = 2 * HALF_TURN
const FACING = "perspective(700px) rotateY(0deg)"
const EDGE_ON = "perspective(700px) rotateY(-90deg)"
const delay = i => Math.min(i, 20) * 30
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

// the cards wait edge-on, where they can't be seen, then turn to face the front one after the other
const turnIn = (cards, wait) => cards.map((card, i) => card.animate(
    [{transform: EDGE_ON}, {transform: FACING}],
    {duration: HALF_TURN, delay: delay(i) + wait, easing: "ease-out", fill: "backwards"}
))

// Animating cards nobody can see makes long playlists lag
const getVisibleCards = (list) => {
    const area = list.getBoundingClientRect()
    return Array.from(list.children).filter(card => {
        const {left, right, top, bottom} = card.getBoundingClientRect()
        return right > area.left && left < area.right && bottom > 0 && top < window.innerHeight
    })
}

// Turns its cards over like tiles when flipKey changes.
// With flipIn, the first cards also turn into place, after waiting flipIn milliseconds.
// A class, because only getSnapshotBeforeUpdate can see the old cards before React changes them.
export default class CardFlip extends React.Component {
    list = this.props.listRef || React.createRef()
    animations = []
    oldCards = null

    componentDidMount() {
        const {flipIn} = this.props
        if (flipIn === undefined || prefersReducedMotion()) return
        this.animations = turnIn(getVisibleCards(this.list.current), flipIn)
    }

    getSnapshotBeforeUpdate(prevProps) {
        if (prevProps.flipKey === this.props.flipKey) return null
        if (prefersReducedMotion()) return null

        this.oldCards?.remove()
        const {scrollLeft} = this.list.current
        const oldCards = document.createElement("div")
        oldCards.className = "old_cards"
        Object.assign(oldCards.style, {position: "absolute", inset: 0, pointerEvents: "none"})

        getVisibleCards(this.list.current).forEach(card => {
            const copy = card.cloneNode(true)
            Object.assign(copy.style, {
                position: "absolute",
                boxSizing: "border-box",
                margin: 0,
                left: `${card.offsetLeft - scrollLeft}px`,
                top: `${card.offsetTop}px`,
                width: `${card.offsetWidth}px`,
                height: `${card.offsetHeight}px`,
            })
            oldCards.append(copy)
        })
        return oldCards
    }

    componentDidUpdate(prevProps, prevState, oldCards) {
        if (!oldCards) return
        this.animations.forEach(animation => animation.cancel())
        this.oldCards = oldCards
        // the new cards start at the beginning of the list
        this.list.current.scrollLeft = 0
        // the new cards wait until the old ones have turned away
        this.animations = turnIn(getVisibleCards(this.list.current), HALF_TURN)

        this.list.current.prepend(oldCards)
        const turns = Array.from(oldCards.children, (card, i) => card.animate(
            [{transform: FACING}, {transform: "perspective(700px) rotateY(90deg)"}],
            {duration: HALF_TURN, delay: delay(i), easing: "ease-in", fill: "forwards"}
        ))
        // the last card is never done before the others
        if (turns.length > 0) turns[turns.length - 1].onfinish = () => oldCards.remove()
        else oldCards.remove()
    }

    render() {
        const {className, onScroll, children} = this.props
        return <div className={className} onScroll={onScroll} ref={this.list}>{children}</div>
    }
}
