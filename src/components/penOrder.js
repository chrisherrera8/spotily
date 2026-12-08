// When a pen moving along `strokes` reaches each pixel of a drawing, so revealing pixels in
// that order writes the drawing like a pen would: one stroke at a time, as wide as the ink,
// slowing down on tight curves and at the ends of strokes, and pausing while the pen is lifted.

// pixels of path between the samples the nib is stamped at
const STEP = 0.5
// how much a curve slows the pen: at 1 radian per pixel it takes this many times longer
const CURVE_SLOWDOWN = 8
// the pen starts and stops a stroke this much slower, easing to full speed over EASE pixels
const END_SLOWDOWN = 1.2
const EASE = 6
// samples each way along the stroke (NIB_WINDOW * STEP pixels) the nib's width is taken from
const NIB_WINDOW = 10
// time the pen spends in the air between strokes, as pixels of path
const LIFT = 40
// ink the nib doesn't cover (like the logo's drop shadow) comes this much after the nearest ink
// it did cover, per pixel away. Empty pixels get times too, so stretched edges stay smooth;
// their distance counts GAP times, so they follow the ink beside them, not ink across a gap.
const SPREAD = 0.3
const GAP = 4

// Returns, for every pixel, a number from 0 (the first ink) to 1 (the last ink). `inked(i)` says
// whether pixel i (row by row) has ink. Each stroke is a flat list of x, y pairs in pixels.
export function penOrder(width, height, inked, strokes) {
    const count = width * height
    const ink = new Uint8Array(count)
    for (let i = 0; i < count; i++) ink[i] = inked(i) ? 1 : 0

    // 64-bit: rounding a time up would let the same pixel be "improved" again and again
    const time = new Float64Array(count).fill(Infinity)
    const depth = inkDepth(width, height, ink)
    const depthAt = (x, y) => depth[Math.round(y) * width + Math.round(x)] ?? 0
    const stamp = (x, y, nib, at) => {
        const r = Math.max(nib, 1) + 1
        for (let py = Math.ceil(y - r); py <= y + r; py++) {
            for (let px = Math.ceil(x - r); px <= x + r; px++) {
                if (px < 0 || py < 0 || px >= width || py >= height) continue
                if ((px - x) ** 2 + (py - y) ** 2 > r * r) continue
                const i = py * width + px
                if (ink[i] && at < time[i]) time[i] = at
            }
        }
    }

    let clock = 0
    strokes.forEach((points, strokeIndex) => {
        if (strokeIndex > 0) clock += LIFT
        const samples = []
        walk(points, (x, y, step) => {
            clock += step
            samples.push({x, y, at: clock, depth: depthAt(x, y)})
        })
        // The nib keeps its width: where strokes meet the ink is deeper, and a nib that wide
        // would lay down a blob reaching into the next stroke ahead of the pen. So the nib is
        // as wide as the narrowest ink within NIB_WINDOW samples along the stroke.
        samples.forEach(({x, y, at}, i) => {
            let nib = Infinity
            const from = Math.max(0, i - NIB_WINDOW)
            const to = Math.min(samples.length - 1, i + NIB_WINDOW)
            for (let j = from; j <= to; j++) nib = Math.min(nib, samples[j].depth)
            stamp(x, y, nib, at)
        })
    })

    spread(width, height, ink, time)

    let last = 0
    for (let i = 0; i < count; i++) if (ink[i] && time[i] < Infinity && time[i] > last) last = time[i]
    for (let i = 0; i < count; i++) time[i] = last > 0 ? Math.min(time[i] / last, 1) : 0
    return time
}

// Calls `visit(x, y, time)` every STEP pixels along the stroke, with the time the pen took to get there.
const walk = (points, visit) => {
    const count = points.length / 2
    if (count === 0) return
    const at = (i) => [points[2 * i], points[2 * i + 1]]
    const lengths = [0]
    for (let i = 1; i < count; i++) {
        const [x0, y0] = at(i - 1)
        const [x1, y1] = at(i)
        lengths.push(lengths[i - 1] + Math.hypot(x1 - x0, y1 - y0))
    }
    const total = lengths[count - 1]

    visit(...at(0), 0)
    let segment = 1
    for (let along = STEP; along <= total; along += STEP) {
        while (lengths[segment] < along) segment++
        const [x0, y0] = at(segment - 1)
        const [x1, y1] = at(segment)
        const t = (along - lengths[segment - 1]) / (lengths[segment] - lengths[segment - 1] || 1)
        const ends = END_SLOWDOWN * (Math.exp(-along / EASE) + Math.exp(-(total - along) / EASE))
        const slowness = 1 + CURVE_SLOWDOWN * curvature(points, segment) + ends
        visit(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, STEP * slowness)
    }
}

// How sharply the path turns around point i, in radians per pixel, looking two points each way.
const curvature = (points, i) => {
    const count = points.length / 2
    const a = Math.max(i - 2, 0)
    const b = Math.min(i + 2, count - 1)
    if (a === i || b === i) return 0
    const inX = points[2 * i] - points[2 * a]
    const inY = points[2 * i + 1] - points[2 * a + 1]
    const outX = points[2 * b] - points[2 * i]
    const outY = points[2 * b + 1] - points[2 * i + 1]
    const inLength = Math.hypot(inX, inY)
    const outLength = Math.hypot(outX, outY)
    if (!inLength || !outLength) return 0
    const turn = Math.acos(Math.max(-1, Math.min(1, (inX * outX + inY * outY) / (inLength * outLength))))
    return turn / ((inLength + outLength) / 2)
}

// For each ink pixel, roughly how many pixels it is from the edge of the ink: the nib's radius there.
const inkDepth = (width, height, ink) => {
    const depth = new Float64Array(width * height)
    for (let i = 0; i < depth.length; i++) depth[i] = ink[i] ? Infinity : 0
    const relax = (i, x, y, dx, dy) => {
        const nx = x + dx
        const ny = y + dy
        const neighbour = nx < 0 || ny < 0 || nx >= width || ny >= height ? 0 : depth[ny * width + nx]
        const d = neighbour + (dx && dy ? Math.SQRT2 : 1)
        if (d < depth[i]) depth[i] = d
    }
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = y * width + x
            if (!ink[i]) continue
            relax(i, x, y, -1, 0); relax(i, x, y, -1, -1); relax(i, x, y, 0, -1); relax(i, x, y, 1, -1)
        }
    }
    for (let y = height - 1; y >= 0; y--) {
        for (let x = width - 1; x >= 0; x--) {
            const i = y * width + x
            if (!ink[i]) continue
            relax(i, x, y, 1, 0); relax(i, x, y, 1, 1); relax(i, x, y, 0, 1); relax(i, x, y, -1, 1)
        }
    }
    // the distance is to the first empty pixel; the ink's edge is half a pixel before it
    for (let i = 0; i < depth.length; i++) if (ink[i]) depth[i] -= 0.5
    return depth
}

// Gives every pixel the nib missed the time of the nearest pixel it reached (nearest through
// ink: crossing empty space counts GAP times the distance), plus a little more the farther away
// it is. Going by the nearest pixel, not by spreading along, keeps missed ink from running
// ahead of the pen.
const spread = (width, height, ink, time) => {
    const heap = new MinHeap()
    const away = new Float64Array(time.length).fill(Infinity)
    const source = new Float64Array(time.length)
    for (let i = 0; i < time.length; i++) {
        if (time[i] === Infinity) continue
        away[i] = 0
        source[i] = time[i]
        heap.push(i, 0)
    }
    while (heap.size) {
        const [at, d] = heap.pop()
        if (d > away[at]) continue
        const x = at % width
        const y = (at - x) / width
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx
                const ny = y + dy
                if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= width || ny >= height) continue
                const next = ny * width + nx
                const farther = d + (dx && dy ? Math.SQRT2 : 1) * (ink[next] ? 1 : GAP)
                if (farther < away[next]) {
                    away[next] = farther
                    source[next] = source[at]
                    time[next] = source[at] + SPREAD * farther
                    heap.push(next, farther)
                }
            }
        }
    }
}

class MinHeap {
    items = []
    get size() { return this.items.length }

    push(value, key) {
        const items = this.items
        let i = items.length
        items.push(null)
        while (i > 0) {
            const parent = (i - 1) >> 1
            if (items[parent][1] <= key) break
            items[i] = items[parent]
            i = parent
        }
        items[i] = [value, key]
    }

    pop() {
        const items = this.items
        const top = items[0]
        const end = items.pop()
        if (items.length) {
            let i = 0
            for (;;) {
                const left = i * 2 + 1
                const right = left + 1
                let smallest = i
                const keyAt = (j) => (j === i ? end[1] : items[j][1])
                if (left < items.length && keyAt(left) < keyAt(smallest)) smallest = left
                if (right < items.length && keyAt(right) < keyAt(smallest)) smallest = right
                if (smallest === i) break
                items[i] = items[smallest]
                i = smallest
            }
            items[i] = end
        }
        return top
    }
}
