import { vi } from 'vitest'

// For tests: a WebGL context that accepts every call and draws nothing, and records whether it
// was released. `lost` makes it start out already released.
export const fakeWebGL = ({lost = false} = {}) => {
    const loseContext = vi.fn()
    const known = {
        isContextLost: () => lost,
        getProgramParameter: () => true,
        getExtension: (name) => name === 'WEBGL_lose_context' ? {loseContext} : null,
    }
    const gl = new Proxy(known, {
        get: (target, name) => name in target ? target[name] : typeof name === 'string' && /^[A-Z_0-9]+$/.test(name) ? 0 : () => ({}),
    })
    return {gl, loseContext}
}

// For tests: a 2D context that can draw an image and read back blank pixels.
export const fake2D = () => ({
    drawImage: () => {},
    getImageData: (x, y, width, height) => ({data: new Uint8ClampedArray(width * height * 4)}),
})
