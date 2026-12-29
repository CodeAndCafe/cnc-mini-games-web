/**
 * Lightweight SSR first-paint anti-FOUC theme bootstrap for CNC Mini-Games Web.
 */

export const CRITICAL_THEME_BG_CSS =
  ':where(:root){background-color:#f2f2f7;color:#1c1c1e;color-scheme:light}@media(prefers-color-scheme:dark){:where(:root){background-color:#07080c;color:#f5f5f7;color-scheme:dark}}:where(.dark){background-color:#07080c;color:#f5f5f7;color-scheme:dark}';

export function buildThemeInitScript(): string {
  return `(function(){try{var l=localStorage,t=l.getItem('theme'),d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches),r=document.documentElement,s=r.style;r.classList.toggle('dark',d);s.colorScheme=d?'dark':'light';s.backgroundColor=d?'#07080c':'#f2f2f7';s.color=d?'#f5f5f7':'#1c1c1e';}catch(_){}})();`;
}
