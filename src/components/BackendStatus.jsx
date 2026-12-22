import React, {useEffect, useState} from 'react'
import './BackendStatus.css'

// how long the free-tier server usually takes to wake up
export const STARTUP_MS = 3 * 60 * 1000
// how often to ask the server if it is up yet
export const POLL_MS = 5000
// a request the waking server holds for longer than this is tried again
const REQUEST_TIMEOUT_MS = 10000

// up once the server answers at all: without a song it says the request is bad (400),
// while a proxy in front of a sleeping server answers 5xx or not at all
const isServerUp = async (url) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        const res = await fetch(url, {signal: controller.signal});
        return res.status < 500;
    } catch {
        return false;
    } finally {
        clearTimeout(timeout);
    }
}

const formatTime = ms => {
    const seconds = Math.ceil(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// tells the user the lyrics server may be asleep, counts down the usual start-up time,
// and turns green once the server answers
export default function BackendStatus({url = import.meta.env.VITE_LYRICS_URL, hidden = false}) {
    const [isUp, setUp] = useState(false);
    const [startedAt] = useState(() => Date.now());
    const [now, setNow] = useState(startedAt);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        if (isUp) return;
        let outdated = false;
        let timer;
        const check = async () => {
            const up = await isServerUp(url);
            if (outdated) return;
            if (up) setUp(true);
            else timer = setTimeout(check, POLL_MS);
        }
        check();
        return () => {
            outdated = true;
            clearTimeout(timer);
        }
    }, [url, isUp]);

    useEffect(() => {
        if (isUp) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [isUp]);

    if (hidden || dismissed) return null;

    const left = STARTUP_MS - (now - startedAt);

    return (
        <aside className={`backend_status ${isUp ? "backend_status_up" : ""}`} role="status">
            <div className="backend_status_line">
                <span className="backend_status_dot" aria-hidden="true"/>
                <strong>
                    {isUp ? "Lyrics server is up"
                        : left > 0 ? `Starting lyrics server · ${formatTime(left)}`
                        : "Starting lyrics server · taking longer than usual"}
                </strong>
                <button className="backend_status_close" onClick={() => setDismissed(true)} aria-label="Hide">×</button>
            </div>
            {!isUp && (
                <p>
                    Lyrics come from a free-tier server that sleeps when no one is using it.
                    It usually takes about 3 minutes to start, then lyrics start coming in.
                </p>
            )}
        </aside>
    )
}
