// Records flying between a playlist's sleeve in the sidebar and the top of the home page.
// A copy of the record flies over the page, while the record at each end stays hidden until it lands.

// how long a record takes to come out of its sleeve and fly to the other end, or back in
export const RECORD_FLIGHT = 850
// the part of the flight spent coming out of the sleeve, or going back in
const SLEEVE_PART = 0.25
// how high the record jumps above the higher end, as a part of how far across it goes, and at least and at most
const JUMP = 0.3
const MIN_JUMP = 40
const MAX_JUMP = 140
// the last part of the flight a record fades out over, going toward a sleeve that is scrolled out of sight
const FADE_PART = 0.25
// how many points the arc is drawn through
const ARC_POINTS = 32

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

// the part of the screen the record's list shows: the list scrolls up and down,
// and on phones the sidebar around it scrolls sideways
const shownArea = (record) => {
    const area = {left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight}
    for (const scroller of [record.closest(".sidebar_playlists"), record.closest(".sidebar")]) {
        if (!scroller) continue
        const box = scroller.getBoundingClientRect()
        area.left = Math.max(area.left, box.left)
        area.top = Math.max(area.top, box.top)
        area.right = Math.min(area.right, box.right)
        area.bottom = Math.min(area.bottom, box.bottom)
    }
    return area
}

// whether the record is laid out at all, and not hidden away like on the search page
const isLaidOut = (record) => record.getBoundingClientRect().width > 0

const isOnScreen = (record) => {
    const box = record.getBoundingClientRect()
    const area = shownArea(record)
    return box.width > 0 && box.right > area.left && box.left < area.right
        && box.bottom > area.top && box.top < area.bottom
}

// for a record scrolled out of sight: the same size, at the edge of the list nearest it, half past that edge
const edgeToward = (record) => {
    const box = boxOf(record)
    const area = shownArea(record)
    const clamp = (value, low, high) => Math.min(Math.max(value, low), high)
    const x = clamp(box.left + box.width / 2, area.left, area.right)
    const y = clamp(box.top + box.height / 2, area.top, area.bottom)
    return {...box, left: x - box.width / 2, top: y - box.height / 2}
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

// where the box is: placed at the box's corner and scaled to its size, with the bottom `hidden` pixels cut off;
// `easing` is how it moves on to the next one
const at = ({left, top, width}, size, hidden = 0, easing = "linear") => ({
    transform: `translate(${left}px, ${top}px) scale(${width / size})`,
    clipPath: `inset(0 0 ${hidden / width * 100}% 0)`,
    opacity: 1,
    easing,
})
// where the element is, as a plain object: a DOMRect's sides are getters, which spreading it leaves out
const boxOf = (element) => {
    const {left, top, width, height} = element.getBoundingClientRect()
    return {left, top, width, height}
}
const lifted = (box, by) => ({...box, top: box.top - by})

const centreOf = ({left, top, width, height}) => ({x: left + width / 2, y: top + height / 2})
const between = (a, b, part) => a + (b - a) * part
// about how long a quarter of an ellipse with these radii is
const quarterLength = (rx, ry) => Math.PI / 2 * Math.sqrt((rx * rx + ry * ry) / 2)
// slow at both ends and fastest at the top
const easeInOut = (t) => (1 - Math.cos(Math.PI * t)) / 2

// the boxes the record passes through going from the `from` box to the `to` box:
// it jumps straight up, curves over a peak above both ends and drops straight down onto `to`,
// along a quarter ellipse up to the peak and another down from it;
// each comes with the part of the way along it is at, `at`, from just after 0 to just before 1
export const arc = (from, to) => {
    const a = centreOf(from)
    const b = centreOf(to)
    const higher = Math.min(a.y, b.y)
    const jump = Math.min(Math.max(Math.abs(b.x - a.x) * JUMP, MIN_JUMP), MAX_JUMP)
    // the record stays on screen at the peak, unless an end is already off it
    const peakHalf = (from.height + to.height) / 4
    const peak = {x: (a.x + b.x) / 2, y: Math.min(higher, Math.max(higher - jump, peakHalf))}
    const up = {rx: peak.x - a.x, ry: a.y - peak.y}
    const down = {rx: b.x - peak.x, ry: b.y - peak.y}
    const upLength = quarterLength(up.rx, up.ry)
    const split = upLength / (upLength + quarterLength(down.rx, down.ry) || 1)

    const centreAt = (along) => {
        if (along < split) {
            const angle = along / split * Math.PI / 2
            return {x: peak.x - up.rx * Math.cos(angle), y: a.y - up.ry * Math.sin(angle)}
        }
        const angle = (along - split) / (1 - split) * Math.PI / 2
        return {x: peak.x + down.rx * Math.sin(angle), y: b.y - down.ry * Math.cos(angle)}
    }

    return Array.from({length: ARC_POINTS - 1}, (_, i) => {
        const at = (i + 1) / ARC_POINTS
        const along = easeInOut(at)
        const {x, y} = centreAt(along)
        const width = between(from.width, to.width, along)
        const height = between(from.height, to.height, along)
        return {at, box: {left: x - width / 2, top: y - height / 2, width, height}}
    })
}

// lands every flight now, so a new click starts from records in place
export const landRecords = () => flights.slice().forEach(flight => flight.land())

// flies a copy of the `from` record to the `to` record, hiding both until it lands;
// a record in a sleeve comes out of it first (out), or goes back into it last (back)
// or, when `to` is scrolled out of sight, flies toward the edge of the list nearest it and fades out there (away)
// resolves once it has landed, even when cut short
const fly = (from, to, {out = false, back = false, away = false} = {}) => new Promise(resolve => {
    const start = boxOf(from)
    const end = away ? edgeToward(to) : boxOf(to)
    const size = end.width
    const startHidden = out ? hiddenBelow(from) : 0
    const endHidden = back ? hiddenBelow(to) : 0
    const flight = copyOf(from, size)
    document.body.append(flight)
    hide(from)
    hide(to)

    // out of the sleeve, along the arc, and back into the other one
    const arcFrom = lifted(start, startHidden)
    const arcTo = lifted(end, endHidden)
    const arcStart = out ? SLEEVE_PART : 0
    const arcEnd = back ? 1 - SLEEVE_PART : 1
    const keyframes = [at(start, size, startHidden, out ? "ease-out" : "linear")]
    if (out) keyframes.push({...at(arcFrom, size), offset: arcStart})
    arc(arcFrom, arcTo).forEach(point => keyframes.push(
        {...at(point.box, size), offset: between(arcStart, arcEnd, point.at)}
    ))
    if (back) keyframes.push({...at(arcTo, size, 0, "ease-in"), offset: arcEnd})
    keyframes.push({...at(end, size, endHidden), offset: 1})
    if (away) keyframes.forEach(frame => {
        frame.opacity = Math.min(1, (1 - (frame.offset ?? 0)) / FADE_PART)
    })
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
// and the one that was there flies back into its own sleeve,
// or, if that is scrolled out of sight, off toward it, fading out at the edge of the list;
// resolves once the clicked record is in place
export const swapRecords = (clicked, shown, last) => {
    landRecords()
    if (!clicked || !shown || prefersReducedMotion()) return Promise.resolve()
    if (last && isLaidOut(last)) fly(shown, last, isOnScreen(last) ? {back: true} : {away: true})
    return fly(clicked, shown, {out: true})
}
