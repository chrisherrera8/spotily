// Resolves once every image has loaded or failed, or after maxWait milliseconds,
// so a slow image can't keep the page from opening
export const preloadImages = (urls, maxWait) => new Promise(resolve => {
    const loads = urls.filter(Boolean).map(url => new Promise(done => {
        const image = new Image();
        image.onload = image.onerror = done;
        image.src = url;
    }));
    Promise.all(loads).then(() => resolve());
    setTimeout(resolve, maxWait);
});
