import React, { useEffect, useRef, useState } from 'react'
import { penOrder } from './penOrder'
import { openWebGL, releaseWebGL } from './webgl'

// how long the whole word takes to write, and the delay before the pen starts
// (the pen's own speed changes along the way: see penOrder.js)
const DRAW_SECONDS = 1.2
const DELAY_SECONDS = 0.3
// a little past the last ink, so its edge is drawn in full too
const WRITTEN = 1.01

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
    v_uv = vec2(a_pos.x, 1.0 - a_pos.y);
    gl_Position = vec4(a_pos * 2.0 - 1.0, 0.0, 1.0);
}
`

// Shows the ink the pen has reached by `u_progress`. The order is 16 bits split over the red
// and green bytes, which can't be blended by the GPU, so the four nearest texels are read and
// blended here: that keeps the edge where the pen is smooth when the logo is stretched.
const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_logo;
uniform sampler2D u_order;
uniform vec2 u_texel;
uniform float u_progress;
varying vec2 v_uv;
float orderAt(vec2 uv) {
    vec2 bytes = texture2D(u_order, uv).rg * 255.0;
    return (bytes.r * 256.0 + bytes.g) / 65535.0;
}
void main() {
    vec2 p = v_uv / u_texel - 0.5;
    vec2 f = fract(p);
    vec2 base = (floor(p) + 0.5) * u_texel;
    float order = mix(
        mix(orderAt(base), orderAt(base + vec2(u_texel.x, 0.0)), f.x),
        mix(orderAt(base + vec2(0.0, u_texel.y)), orderAt(base + u_texel), f.x),
        f.y);
    float shown = smoothstep(0.0, 0.0015, u_progress - order);
    gl_FragColor = texture2D(u_logo, v_uv) * shown;
}
`

const compile = (gl, type, source) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
}

const texture = (gl, unit, filter, source, width, height) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    if (width) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
    } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    }
}

// The order the pen reaches each pixel, as 16 bits split over the red and green bytes.
const orderPixels = (image, strokes) => {
    const {naturalWidth: width, naturalHeight: height} = image
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const alpha = context.getImageData(0, 0, width, height).data
    const order = penOrder(width, height, (i) => alpha[i * 4 + 3] > 20, strokes)
    const pixels = new Uint8Array(width * height * 4)
    order.forEach((value, i) => {
        const steps = Math.round(value * 65535)
        pixels[i * 4] = steps >> 8
        pixels[i * 4 + 1] = steps & 255
    })
    return {pixels, width, height}
}

// Sets up WebGL on the canvas and returns `paint`, which draws the logo written up to
// `progress` (0 to 1), and `release`, which frees its graphics memory; or null without WebGL.
const createPainter = (canvas, image, strokes) => {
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

    // a square covering the canvas, as two triangles
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    texture(gl, 0, gl.LINEAR, image)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    const order = orderPixels(image, strokes)
    texture(gl, 1, gl.NEAREST, order.pixels, order.width, order.height)
    gl.uniform2f(gl.getUniformLocation(program, 'u_texel'), 1 / order.width, 1 / order.height)
    gl.uniform1i(gl.getUniformLocation(program, 'u_logo'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'u_order'), 1)
    const progressAt = gl.getUniformLocation(program, 'u_progress')

    const paint = (progress) => {
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        const width = Math.round(canvas.clientWidth * ratio)
        const height = Math.round(canvas.clientHeight * ratio)
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width
            canvas.height = height
        }
        gl.viewport(0, 0, width, height)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.uniform1f(progressAt, progress)
        gl.drawArrays(gl.TRIANGLES, 0, 6)
    }
    return {paint, release: () => releaseWebGL(gl)}
}

// The logo, written out with WebGL by a pen following `strokes` (see penOrder.js). Shows the
// plain image without WebGL, and the finished logo straight away for people who ask for
// reduced motion. Calls `onWritten` once the logo is fully shown, however it was shown.
export default function DrawnLogo({src, strokes, className, onWritten}) {
    const canvasRef = useRef(null)
    const [plain, setPlain] = useState(false)
    // kept in a ref so a new callback each render doesn't restart the drawing
    const onWrittenRef = useRef(onWritten)
    onWrittenRef.current = onWritten

    useEffect(() => {
        let frame
        let painter
        let written = false
        let cancelled = false
        const redraw = () => written && painter.paint(WRITTEN)
        const finish = () => {
            written = true
            onWrittenRef.current?.()
        }
        const showPlain = () => {
            if (cancelled) return
            setPlain(true)
            onWrittenRef.current?.()
        }
        const image = new Image()
        image.onerror = showPlain
        image.onload = () => {
            if (cancelled) return
            const canvas = canvasRef.current
            canvas.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`
            painter = createPainter(canvas, image, strokes)
            if (!painter) {
                showPlain()
                return
            }
            if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
                finish()
                redraw()
                return
            }
            const begin = performance.now()
            const draw = (now) => {
                const t = ((now - begin) / 1000 - DELAY_SECONDS) / DRAW_SECONDS
                painter.paint(Math.max(0, Math.min(t, WRITTEN)))
                if (t < WRITTEN) frame = requestAnimationFrame(draw)
                else finish()
            }
            frame = requestAnimationFrame(draw)
        }
        image.src = src
        // keeps the size right when the window changes after the logo is written
        window.addEventListener('resize', redraw)
        return () => {
            cancelled = true
            cancelAnimationFrame(frame)
            window.removeEventListener('resize', redraw)
            painter?.release()
        }
    }, [src, strokes])

    return plain
        ? <img className={className} src={src} alt=""/>
        : <canvas className={className} ref={canvasRef} aria-hidden="true"/>
}
