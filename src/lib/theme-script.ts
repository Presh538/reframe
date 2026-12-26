import { GUIDE_PATHS } from '@/lib/seo/pages'

/** Runs before the first paint, so neither theme flashes the other. */
export const THEME_SCRIPT = `if(${JSON.stringify(['/', '/projects', '/editor', ...GUIDE_PATHS])}.includes(location.pathname)){var t='light';try{if(localStorage.getItem('rf-theme')==='dark')t='dark'}catch(e){}document.documentElement.dataset.theme=t}`
