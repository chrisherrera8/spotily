// Authentication spotify redirect
export const authEndpoint = "https://accounts.spotify.com/authorize";

const tokenEndpoint = "https://accounts.spotify.com/api/token";

//redirect to our app home page once authorized
//this exact URL must be listed as a redirect URI in the Spotify dashboard
const redirectUri = `${window.location.origin}/`;

const VERIFIER_KEY = "spotify_code_verifier";
const LOGIN_KEY = "spotify_login";

//spotify api client id
const clientId = import.meta.env.VITE_SPOTIFY_API_KEY;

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

export const logout = () => {
    localStorage.removeItem(LOGIN_KEY);
    // a full page load also stops the player and clears the app's state
    window.location.assign("/");
}

const requestToken = async (params) => {
    const res = await fetch(tokenEndpoint, {
        method: "POST",
        body: new URLSearchParams({ client_id: clientId, ...params }),
    });
    const data = await res.json();
    if (!res.ok) {
        // Spotify no longer accepts this login, so the user has to log in again
        if (res.status === 400) localStorage.removeItem(LOGIN_KEY);
        throw new Error(`Spotify login failed: ${data.error_description || data.error}`);
    }

    localStorage.setItem(LOGIN_KEY, JSON.stringify({
        accessToken: data.access_token,
        // Spotify only sends a new refresh token when the old one stops working
        refreshToken: data.refresh_token || params.refresh_token,
        expiresAt: Date.now() + data.expires_in * 1000,
    }));
    return data.access_token;
}

const restoreLogin = async () => {
    const login = JSON.parse(localStorage.getItem(LOGIN_KEY));
    if (!login) return null;
    // tokens last an hour; renew early so the page doesn't start with one about to expire
    if (login.expiresAt - Date.now() > 30 * 60 * 1000) return login.accessToken;
    return requestToken({ grant_type: "refresh_token", refresh_token: login.refreshToken });
}

// After Spotify redirects back with ?code=..., exchange it for an access token.
// Otherwise restore the saved login. Resolves to null when the user has to log in.
export const getTokenFromSpotify = async () => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");
    if (!code && !error) return restoreLogin();

    const verifier = sessionStorage.getItem(VERIFIER_KEY);
    sessionStorage.removeItem(VERIFIER_KEY);
    // the code only works once, so drop it from the URL
    window.history.replaceState(null, "", window.location.pathname);

    if (error) throw new Error(`Spotify login failed: ${error}`);
    if (!verifier) return restoreLogin();

    return requestToken({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
    });
}
