import { expect, test } from 'vitest'

import { penOrder } from './penOrder'

// '#' is ink, '.' is empty; returns a function giving the order at (x, y)
const orderOf = (rows, strokes) => {
    const width = rows[0].length
    const cells = rows.join('')
    const order = penOrder(width, rows.length, (i) => cells[i] === '#', strokes)
    return (x, y) => order[y * width + x]
}

// a stroke through every whole pixel from one point to another, in a straight line
const line = (x0, y0, x1, y1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    return Array.from({length: steps + 1}, (_, i) => [x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps]).flat()
}

test("the pen draws in the direction of its stroke, not from left to right", () => {
    const rows = [
        '##########',
    ]

    const order = orderOf(rows, [line(9, 0, 0, 0)])

    expect(order(9, 0)).toBeLessThan(order(5, 0))
    expect(order(5, 0)).toBeLessThan(order(0, 0))
    expect(order(0, 0)).toBe(1)
})

test("a later stroke comes after all of an earlier one, even further left", () => {
    const rows = [
        '.....#####',
        '..........',
        '#####.....',
    ]

    const order = orderOf(rows, [line(5, 0, 9, 0), line(0, 2, 4, 2)])

    expect(order(0, 2)).toBeGreaterThan(order(9, 0))
    expect(order(4, 2)).toBe(1)
})

test("where a stroke crosses ink already written, the crossing keeps its earlier time", () => {
    const rows = [
        '...#...',
        '...#...',
        '#######',
        '...#...',
        '...#...',
    ]

    const order = orderOf(rows, [line(0, 2, 6, 2), line(3, 0, 3, 4)])

    expect(order(3, 2)).toBeLessThan(order(3, 0))
    expect(order(3, 2)).toBeLessThan(order(6, 2))
})

test("where a thin stroke crosses a thick one, the pen doesn't fill the thick one beyond its own width", () => {
    const rows = [
        '.......#.......',
        '.......#.......',
        ...Array.from({length: 9}, () => '###############'),
        '.......#.......',
        '.......#.......',
    ]

    const order = orderOf(rows, [line(7, 0, 7, 12), line(0, 6, 14, 6)])

    // 4 pixels left of the crossing: drawn by the thick stroke, after the thin one is finished
    expect(order(3, 6)).toBeGreaterThan(order(7, 12))
})

test("a sharp corner slows the pen, so the rest of the stroke comes later", () => {
    const straight = Array.from({length: 41}, () => '#')
    const corner = Array.from({length: 31}, (_, y) => y === 0 ? '###########' : '..........#')
    // both strokes are 40 pixels long; the halfway point of the bent one is 10 pixels after its corner
    const straightOrder = orderOf([straight.join('')], [line(0, 0, 40, 0)])
    const cornerOrder = orderOf(corner, [[...line(0, 0, 10, 0), ...line(10, 1, 10, 30)]])

    const straightHalfway = straightOrder(20, 0)
    const cornerHalfway = cornerOrder(10, 10)

    expect(cornerHalfway).toBeGreaterThan(straightHalfway + 0.02)
})

test("ink the nib doesn't reach, like a drop shadow, comes just after the ink beside it", () => {
    const rows = [
        '##########',
        '##########',
        '##########',
        '##########',
    ]

    const order = orderOf(rows, [line(0, 0, 9, 0)])

    expect(order(5, 3)).toBeGreaterThan(order(5, 0))
    expect(order(5, 3)).toBeLessThan(order(9, 0))
})

test("an empty pixel beside early ink comes just after it, well before the end", () => {
    const rows = [
        '.' + '#'.repeat(30),
    ]

    const order = orderOf(rows, [line(1, 0, 30, 0)])

    expect(order(0, 0)).toBeGreaterThan(order(1, 0))
    expect(order(0, 0)).toBeLessThan(order(30, 0))
})

test("a drawing with many strokes is ordered quickly, without revisiting pixels over and over", () => {
    const size = 40
    const rows = Array.from({length: size}, () => Array.from({length: size}, (_, x) => x % 3 ? '.' : '#').join(''))
    const strokes = Array.from({length: size / 3}, (_, i) => line(i * 3, 0, i * 3, size - 1))
    const begin = performance.now()

    const order = orderOf(rows, strokes)

    const took = performance.now() - begin
    expect(took).toBeLessThan(300)
    expect(order(0, 0)).toBe(0)
})
