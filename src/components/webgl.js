// A WebGL context for drawing flat 2D effects: no depth or stencil buffer and no antialiasing
// (a full-screen shader gains nothing from them, and together they can more than double the
// graphics memory a canvas takes). Returns null without WebGL, or if the canvas's context was
// already released by `releaseWebGL`.
export const openWebGL = (canvas, options = {}) => {
    const gl = canvas.getContext('webgl', {antialias: false, depth: false, stencil: false, ...options})
    if (!gl || gl.isContextLost()) return null
    return gl
}

// Gives the context's graphics memory back now, instead of whenever the browser collects the
// canvas. The canvas can't draw with WebGL again after this.
export const releaseWebGL = (gl) => {
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
}
