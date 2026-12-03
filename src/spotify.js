// Authentication spotify redirect
export const authEndpoint = "https://accounts.spotify.com/authorize";

const tokenEndpoint = "https://accounts.spotify.com/api/token";

//redirect to our app home page once authorized
//this exact URL must be listed as a redirect URI in the Spotify dashboard
const redirectUri = `${window.location.origin}/`;

const VERIFIER_KEY = "spotify_code_verifier";

//spotify api client id
const clientId = process.env.REACT_APP_SPOTIFY_API_KEY;

const scopes = [
    "user-read-currently-playing",
    "user-read-recently-played",
    "user-read-playback-state",
    "user-modify-playback-state",
    "streaming",
    "user-read-email",
    "user-read-private",
    "app-remote-control",
];

const base64Url = (bytes) =>
    btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

// Authorization Code with PKCE: send the user to Spotify with a hashed one-time secret
export const loginWithSpotify = async () => {
    const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    sessionStorage.setItem(VERIFIER_KEY, verifier);

    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: scopes.join(" "),
        response_type: "code",
        code_challenge_method: "S256",
        code_challenge: base64Url(new Uint8Array(digest)),
        show_dialog: "true",
    });
    window.location.assign(`${authEndpoint}?${params}`);
}

// After Spotify redirects back with ?code=..., exchange it for an access token.
// Resolves to null when there is no login in progress.
export const getTokenFromSpotify = async () => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");
    if (!code && !error) return null;

    const verifier = sessionStorage.getItem(VERIFIER_KEY);
    sessionStorage.removeItem(VERIFIER_KEY);
    // the code only works once, so drop it from the URL
    window.history.replaceState(null, "", window.location.pathname);

    if (error) throw new Error(`Spotify login failed: ${error}`);
    if (!verifier) return null;

    const res = await fetch(tokenEndpoint, {
        method: "POST",
        body: new URLSearchParams({
            client_id: clientId,
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri,
            code_verifier: verifier,
        }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`Spotify login failed: ${data.error_description || data.error}`);
    return data.access_token;
}
