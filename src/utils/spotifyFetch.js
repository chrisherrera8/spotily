const MAX_RETRIES = 3;
const DEFAULT_WAIT_SECONDS = 1;

// when Spotify allows requests again; shared, so one 429 pauses every request instead of each retrying on its own
let pausedUntil = 0;

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export class SpotifyError extends Error {
    constructor(status, message) {
        super(`Spotify request failed (${status}): ${message}`);
        this.status = status;
    }
}

// GET a Spotify API URL and return its JSON. Error responses throw, so they never reach the screen as data
export const spotifyFetch = async (url, token, retriesLeft = MAX_RETRIES) => {
    const pause = pausedUntil - Date.now();
    if (pause > 0) await wait(pause);

    const res = await fetch(url, {
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
    });
    if (res.ok) return res.json();

    if (res.status === 429 && retriesLeft > 0) {
        const retryAfter = Number(res.headers?.get("Retry-After") ?? NaN);
        const seconds = Number.isNaN(retryAfter) ? DEFAULT_WAIT_SECONDS : retryAfter;
        pausedUntil = Math.max(pausedUntil, Date.now() + seconds * 1000);
        return spotifyFetch(url, token, retriesLeft - 1);
    }

    const body = await res.json().catch(() => null);
    throw new SpotifyError(res.status, body?.error?.message ?? res.statusText);
};

// for tests: forget any pause left by an earlier test
export const resetSpotifyFetch = () => { pausedUntil = 0; };
