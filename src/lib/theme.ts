// Runs before the page paints, so a saved dark choice doesn't flash white first. White is the default.
export const THEME_COOKIE = "ralvana_theme";
export const THEME_SCRIPT = `try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(dark|light)/);if(m&&m[1]==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
