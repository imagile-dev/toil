/**
 * The page's own ground, from before the page is read (#697): the background and scheme this browser last showed, so a dark
 * theme doesn't open on a white flash. The one script that runs before the rest, small and on its own for that reason
 * (vite.config.ts puts it in the head, and src/theme-choice.ts keeps what it reads and takes over from it). A colour is
 * all it can set, and a browser that remembers nothing opens as it always did. First in, and off site by the time anyone
 * else clocks on.
 */
/* global document, localStorage, location, matchMedia */
(() => {
  try {
    const kept = JSON.parse(localStorage.getItem('toil-ui.ground') ?? 'null');
    if (!kept || /[?&]theme=/.test(location.search) || !/^rgb\([\d, ]+\)$/.test(kept.color)) return;
    if (kept.system && matchMedia('(prefers-color-scheme: dark)').matches !== kept.dark) return;
    document.documentElement.style.backgroundColor = kept.color;
    document.documentElement.style.colorScheme = kept.dark ? 'dark' : 'light';
  } catch {
    // Nothing kept, or nothing readable: the page opens on its own colours a moment later.
  }
})();
