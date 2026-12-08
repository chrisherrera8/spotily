// Records flying between a playlist's sleeve in the sidebar and the top of the home page.
// A copy of the record flies over the page, while the record at each end stays hidden until it lands.

// how long a record takes to come out of its sleeve and fly to the other end, or back in
export const RECORD_FLIGHT = 700
// the part of the flight spent coming out of the sleeve, or going back in
const SLEEVE_PART = 0.3

// the flights on screen; a new click lands them at once
let flights = []

// how many flights are keeping each record hidden; the top record can be at the end of two
const hides = new Map()
const hide = (record) => {
    hides.set(record, (hides.get(record) ?? 0) + 1)
    record.style.visibility = "hidden"
}
const show = (record) => {
    const left = hides.get(record) - 1
    if (left > 0) return hides.set(record, left)
    hides.delete(record)
    record.style.visibility = ""
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

// how much of the record, from the bottom, is behind its sleeve or cut off by its slot
const hiddenBelow = (record) => {
    const card = record.closest(".playlist_card")
    const box = record.getBoundingClientRect()
    const slot = record.parentElement.getBoundingClientRect()
    const sleeve = card.querySelector(".playlist_card_sleeve")?.getBoundingClientRect()
    const showingTo = Math.min(slot.bottom, sleeve?.top ?? Infinity)
    return Math.max(0, box.bottom - showingTo)
}

const isOnScreen = (record) => {
    const box = record.getBoundingClientRect()
    const list = record.closest(".sidebar_playlists") ?? document.documentElement
    const area = list.getBoundingClientRect()
    return box.width > 0 && box.right > area.left && box.left < area.right
        && box.bottom > area.top && box.top < area.bottom
}

// a copy of the record, turned as far as the record is, in a box that is moved and scaled
const copyOf = (record, size) => {
    const flight = document.createElement("div")
    flight.className = "record_flight"
    Object.assign(flight.style, {
        position: "fixed", left: 0, top: 0, width: `${size}px`, height: `${size}px`,
        transformOrigin: "0 0", pointerEvents: "none", zIndex: 1000,
    })
    const copy = record.cloneNode(true)
    Object.assign(copy.style, {
        width: "100%", visibility: "visible", animation: "none",
        transform: getComputedStyle(record).transform,
    })
    flight.append(copy)
    return flight
}

// where the box is: placed at the box's corner and scaled to its size, with the bottom `hidden` pixels cut off
const at = ({left, top, width}, size, hidden = 0, easing = "ease-in-out") => ({
    transform: `translate(${left}px, ${top}px) scale(${width / size})`,
    clipPath: `inset(0 0 ${hidden / width * 100}% 0)`,
    easing,
})
const lifted = (box, by) => ({...box, top: box.top - by})

// lands every flight now, so a new click starts from records in place
export const landRecords = () => flights.slice().forEach(flight => flight.land())

// flies a copy of the `from` record to the `to` record, hiding both until it lands;
// a record in a sleeve comes out of it first (out), or goes back into it last (back)
// resolves once it has landed, even when cut short
const fly = (from, to, {out = false, back = false} = {}) => new Promise(resolve => {
    const start = from.getBoundingClientRect()
    const end = to.getBoundingClientRect()
    const size = end.width
    const startHidden = out ? hiddenBelow(from) : 0
    const endHidden = back ? hiddenBelow(to) : 0
    const flight = copyOf(from, size)
    document.body.append(flight)
    hide(from)
    hide(to)

    const keyframes = [at(start, size, startHidden)]
    if (out) keyframes.push({...at(lifted(start, startHidden), size), offset: SLEEVE_PART})
    if (back) keyframes.push({...at(lifted(end, endHidden), size), offset: 1 - SLEEVE_PART})
    keyframes.push(at(end, size, endHidden))
    const animation = flight.animate(keyframes, {duration: RECORD_FLIGHT, fill: "forwards"})

    const entry = {
        land: () => {
            flights = flights.filter(other => other !== entry)
            animation.cancel()
            flight.remove()
            show(from)
            show(to)
            resolve()
        },
    }
    animation.onfinish = entry.land
    flights.push(entry)
})

// the clicked record flies out of its sleeve to the top of the page,
// and the one that was there flies back into its own sleeve, if it can be seen;
// resolves once the clicked record is in place
export const swapRecords = (clicked, shown, last) => {
    landRecords()
    if (!clicked || !shown || prefersReducedMotion()) return Promise.resolve()
    if (last && isOnScreen(last)) fly(shown, last, {back: true})
    return fly(clicked, shown, {out: true})
}
