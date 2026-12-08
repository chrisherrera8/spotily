import React, { useEffect, useRef, useState } from 'react'
import './MovingLines.css'
import { openWebGL, releaseWebGL } from './webgl'

// The first four are the circles from images/backgroundLines.svg, in its 1600x900 viewBox;
// the rest are extra ones spread across the screen. Each one drifts around where it starts.
const CIRCLES = [
    {x: 230,  y: -80, r: 330, phase: 0.0, speed: 1.0},
    {x: 120,  y: 620, r: 300, phase: 2.1, speed: 0.8},
    {x: 1480, y: 180, r: 310, phase: 4.2, speed: 0.9},
    {x: 1250, y: 880, r: 360, phase: 1.3, speed: 0.7},
    {x: 600,  y: -40, r: 180, phase: 5.1, speed: 1.2},
    {x: 1000, y: 960, r: 220, phase: 0.7, speed: 1.1},
    {x: 450,  y: 820, r: 160, phase: 4.8, speed: 1.3},
    {x: 1150, y: 120, r: 140, phase: 1.9, speed: 1.4},
]
// how far, in viewBox units, the circles wander and how much they grow and shrink
const DRIFT = 200
const BREATHE = 70
// radians per second; one loop takes about 40 seconds
const SPEED = 0.16

const VERTEX = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`

// Draws each circle as a white ring like the svg, a bit brighter and thicker (the svg uses stroke-width 4, opacity 0.06),
// scaled to cover the screen like preserveAspectRatio="xMidYMid slice".
const FRAGMENT = `
precision mediump float;
uniform vec2 u_size;
uniform vec3 u_circles[${CIRCLES.length}];
void main() {
    float scale = max(u_size.x / 1600.0, u_size.y / 900.0);
    vec2 pixel = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y);
    vec2 p = (pixel - (u_size - vec2(1600.0, 900.0) * scale) * 0.5) / scale;
    // half a pixel, in viewBox units, to smooth the edges
    float soft = 0.5 / scale;
    float clear = 1.0;
    for (int i = 0; i < ${CIRCLES.length}; i++) {
        float fromLine = abs(length(p - u_circles[i].xy) - u_circles[i].z);
        float line = 1.0 - smoothstep(3.0 - soft, 3.0 + soft, fromLine);
        clear *= 1.0 - 0.11 * line;
    }
    float alpha = 1.0 - clear;
    gl_FragColor = vec4(vec3(alpha), alpha);
}
`

const circlesAt = (seconds) => CIRCLES.flatMap(({x, y, r, phase, speed}) => {
    const t = seconds * SPEED * speed + phase
    return [
        x + DRIFT * Math.sin(t),
        y + DRIFT * Math.cos(t * 0.73 + 0.5),
        r + BREATHE * Math.sin(t * 1.31 + 1.7),
    ]
})

const compile = (gl, type, source) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
}

// Sets up WebGL on the canvas and returns `paint`, which draws a frame, and `release`, which
// frees its graphics memory; or null without WebGL.
const createPainter = (canvas) => {
    const gl = openWebGL(canvas)
    if (!gl) return null

    const program = gl.createProgram()
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        releaseWebGL(gl)
        return null
    }
    gl.useProgram(program)

    // one triangle that covers the whole screen
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    const size = gl.getUniformLocation(program, 'u_size')
    const circles = gl.getUniformLocation(program, 'u_circles')

    const paint = (seconds) => {
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        const width = Math.round(canvas.clientWidth * ratio)
        const height = Math.round(canvas.clientHeight * ratio)
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width
            canvas.height = height
        }
        gl.viewport(0, 0, width, height)
        gl.uniform2f(size, width, height)
        gl.uniform3fv(circles, circlesAt(seconds))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    return {paint, release: () => releaseWebGL(gl)}
}

// The background circles, slowly moving. Falls back to the still svg without WebGL,
// and holds still for people who ask for reduced motion.
export default function MovingLines() {
    const canvasRef = useRef(null)
    const [noWebGL, setNoWebGL] = useState(false)

    useEffect(() => {
        const painter = createPainter(canvasRef.current)
        if (!painter) {
            setNoWebGL(true)
            return
        }
        const {paint, release} = painter
        const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        let frame
        const start = performance.now()
        const draw = (now) => {
            paint((now - start) / 1000)
            if (!still) frame = requestAnimationFrame(draw)
        }
        frame = requestAnimationFrame(draw)
        // keeps the size right when the window changes while holding still
        const redraw = () => still && paint(0)
        window.addEventListener('resize', redraw)
        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener('resize', redraw)
            release()
        }
    }, [])

    return noWebGL
        ? <div className="moving_lines moving_lines--still" data-testid="still-lines"/>
        : <canvas className="moving_lines" ref={canvasRef} aria-hidden="true"/>
}
