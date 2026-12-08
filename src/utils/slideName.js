const NAME_SPEED = 40 // pixels a second, so a long name isn't too fast to read
const NAME_PAUSE = 1000 // milliseconds the name waits at each end

// the names sliding now, by the card they're on
const nameSlides = new WeakMap()

// slides a name that doesn't fit to its end and back, at the same speed however long it is;
// name is the element that cuts the name off, with the name's text in its first child
export const slideName = (card, name) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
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

export const stopName = (card) => {
    nameSlides.get(card)?.cancel()
    nameSlides.delete(card)
}
