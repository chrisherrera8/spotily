import { expect, test } from 'vitest'
import { arc } from './flyRecord'

// a record in a sidebar sleeve, and the bigger one at the top of the page, up and to its right
const sleeve = {left: 40, top: 500, width: 80, height: 80}
const top = {left: 600, top: 200, width: 120, height: 120}
const centreX = ({box}) => box.left + box.width / 2
const centreY = ({box}) => box.top + box.height / 2

test("the record jumps straight up out of where it starts and drops straight down onto where it lands", () => {
    const points = arc(sleeve, top)

    const first = points[0]
    const last = points[points.length - 1]
    expect(centreY(first)).toBeLessThan(sleeve.top + sleeve.height / 2)
    expect(centreX(first)).toBeCloseTo(sleeve.left + sleeve.width / 2, 0)
    expect(centreY(last)).toBeLessThan(top.top + top.height / 2)
    expect(centreX(last)).toBeCloseTo(top.left + top.width / 2, 0)
})

test("on the way back, the record goes over the top of both ends", () => {
    const points = arc(top, sleeve)

    const highest = Math.min(...points.map(centreY))
    expect(highest).toBeLessThan(top.top + top.height / 2)
    expect(highest).toBeLessThan(sleeve.top + sleeve.height / 2)
})
