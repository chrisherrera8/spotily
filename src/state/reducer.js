export const initialState ={
    user:null,
    playlists:[],
    playing:false,
    item:null,
    discover_weekly: null,
    current_playlist: null, // the playlist whose songs are on screen
    selected_playlist: null, // the playlist clicked last; its record shows while its songs load
    playlist_artists: [], // the artists on screen, which turn over before the songs
    tracks : null, // list of the tracks inside the current play list to display on main screen along with a property to check if 
                    //it is selected
    trackSelected : null,
    replacedTracks : [], // songs a click just replaced; Spotify can still send events for them
    player_id: null,
    spotify_player:null,
    artist_filter:"",
    isPlaying:false,
    volume:1,
    seeks:0, // counts skips within the song, so everything showing the position reads it again
    // kept here so the results are still there after leaving the search page
    search: {
        query: "", // the last search asked for
        shownQuery: "", // the search whose results are on screen
        artists: [],
        tracks: [],
        selectedArtist: null,
        albums: [], // the albums on screen; the last artist's until the selected artist's arrive
        albumsArtist: null, // whose albums are on screen
        selectedAlbum: null,
        tracksArtist: null, // whose popular songs are on screen, instead of the search's songs
    },
    token:null//"BQBVSb1nFNbCcpcsstzWqDj44xfNZNbhqfm5OKDqXTrQ1p8PT4…PGDRzsnC0Gh0oho_YC8Fc9voYwXN6tVnmPLJ22jDQ2f6ppQdV"
};

// Spotify may play another version of a track, with the original's ID in linked_from
export const isSameTrack = (a, b) => {
    const ids = [a?.id, a?.linked_from?.id].filter(Boolean);
    return ids.includes(b?.id) || ids.includes(b?.linked_from?.id);
};

// the search's songs on screen are tracks themselves, not wrapped like a playlist's
const searchSong = (state, track) => {
    const song = state.search.tracks?.tracks?.items?.find(item => isSameTrack(item, track));
    return song && {track: song};
};

export const reducer = (state, action) => {
    switch(action.type){
        case 'SET_USER':
            return {
                ...state,
                user: action.user
            };
            
        case 'SET_TOKEN':
            return {
                ...state,
                token: action.token
            };
        case 'SET_PLAYLISTS':
            return {
                ...state,
                playlists: action.playlists,
                current_playlist : action.playlists?.items[0],
                selected_playlist : action.playlists?.items[0]
            }
        case 'SET_DISCOVER_WEEKLY':
            return {
                ...state,
                discover_weekly: action.discover_weekly, 
                current_playlist: action.discover_weekly,
                tracks: action.discover_weekly.tracks.items
            }
        case 'SELECT_PLAYLIST':
            return{
                ...state,
                selected_playlist: action.playlist
            }
        case 'SET_PLAYLIST_ARTISTS':
            // another playlist may have been clicked in the meantime
            if(action.playlist.id !== state.selected_playlist?.id) return state;
            return{
                ...state,
                playlist_artists: action.artists
            }
        case 'PLAYLIST_FAILED':
            // back to the playlist whose songs are on screen, unless another one was clicked
            if(action.playlist.id !== state.selected_playlist?.id) return state;
            return{
                ...state,
                selected_playlist: state.current_playlist
            }
        case 'SET_CURRENT_PLAYLIST':
            // another playlist may have been clicked in the meantime
            if(action.playlist.id !== state.selected_playlist?.id) return state;
            return{
                ...state,
                current_playlist: action.playlist,
                selected_playlist: action.playlist,
                tracks : action.playlist.tracks.items?.map(item => 
                   ({
                        track:item.track,
                        selected : false
                    })),
                artist_filter:""
            }
        case 'SELECT_TRACK':
            return{
                ...state,
                trackSelected : action.track,
                replacedTracks : [...state.replacedTracks, state.trackSelected?.track]
                    .filter(track => track && !isSameTrack(track, action.track.track)),
                isPlaying :  action.isPlaying
            }
        case 'PLAYER_STATE_CHANGED': {
            // there is no track when playback moves to another device
            const track = action.playerState?.track_window?.current_track;
            if(!track) return {...state, isPlaying: false};
            if(state.replacedTracks.some(replaced => isSameTrack(replaced, track))) return state;

            // keep the same object for the same song, so its lyrics aren't fetched again
            const trackSelected = isSameTrack(state.trackSelected?.track, track)
                ? state.trackSelected
                : state.current_playlist?.tracks?.items?.find(item => isSameTrack(item.track, track))
                    || searchSong(state, track)
                    || {track};
            return{
                ...state,
                trackSelected,
                replacedTracks : [],
                isPlaying : !action.playerState.paused
            }
        }
        case 'SET_PLAYER_ID':
            return{
                ...state,
                player_id : action.player_id
            }
        case 'SET_PLAYER':
            return{
                ...state,
                spotify_player : action.player
            }
        case 'SET_ARTIST_FILTER':
            return{
                ...state,
                artist_filter : action.artist_filter
            }    
        case 'TOGGLE_PLAYBACK':
            return{
                ...state,
                isPlaying:action.isPlaying
            }  
        case 'SEARCH':
            return{
                ...state,
                search: {...state.search, query: action.query}
            }
        case 'SET_SEARCH_RESULTS':
            // something else may have been searched in the meantime
            if(action.query !== state.search.query) return state;
            return{
                ...state,
                search: {
                    ...state.search,
                    shownQuery: action.query,
                    artists: action.artists,
                    // the songs on screen stay until SET_SEARCH_TRACKS, so they turn over after the albums
                    // the first artist is selected, and the albums on screen stay until theirs arrive
                    selectedArtist: action.artists[0] ?? null,
                    ...(action.artists.length === 0 && {albums: [], albumsArtist: null}),
                    selectedAlbum: null
                }
            }
        case 'SET_SEARCH_TRACKS': {
            const {search} = state;
            // another search may be on screen, another artist or an album may have been clicked,
            // or the selected artist's popular songs may be on screen already
            if(action.query !== search.shownQuery || action.artist !== search.selectedArtist || search.selectedAlbum
                || (action.artist && action.artist === search.tracksArtist)) return state;
            return{
                ...state,
                search: {...search, tracks: action.tracks, tracksArtist: null}
            }
        }
        case 'SELECT_SEARCH_ARTIST':
            return{
                ...state,
                // the old albums stay until the new ones arrive, so they can turn over into them
                search: {...state.search, selectedArtist: action.artist, selectedAlbum: null}
            }
        case 'SET_ARTIST_ALBUMS':
            // another artist may have been selected in the meantime
            if(action.artist !== state.search.selectedArtist) return state;
            return{
                ...state,
                search: {...state.search, albums: action.albums, albumsArtist: action.artist}
            }
        case 'SET_ARTIST_TRACKS':
            // another artist may have been selected in the meantime,
            // and an album picked before the popular songs arrived keeps its songs
            if(action.artist !== state.search.selectedArtist || state.search.selectedAlbum) return state;
            return{
                ...state,
                search: {...state.search, tracks: action.tracks, tracksArtist: action.artist}
            }
        case 'SELECT_SEARCH_ALBUM':
            // the albums on screen may still be the last artist's
            if(state.search.albumsArtist !== state.search.selectedArtist) return state;
            return{
                ...state,
                search: {...state.search, selectedAlbum: action.album}
            }
        case 'SET_ALBUM_TRACKS':
            // another album may have been selected in the meantime
            if(action.album !== state.search.selectedAlbum) return state;
            return{
                ...state,
                search: {...state.search, tracks: action.tracks}
            }
        case 'SEEKED':
            return{
                ...state,
                seeks: state.seeks + 1
            }
        case 'SET_VOLUME':
            return{
                ...state,
                volume:action.volume
            }        
        default:
            return state;
    }

};