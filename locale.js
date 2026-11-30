import {dictionary,languages} from './translations.js';
export const languageNames={system:'Как в системе',ca:'Català',de:'Deutsch',en:'English',es:'Español',fr:'Français',it:'Italiano',hu:'Magyar',nl:'Nederlands','pt-BR':'Português (Brasil)','pt-PT':'Português (Portugal)',tr:'Türkçe',be:'Беларуская',ru:'Русский',he:'עברית',ar:'العربية',hi:'हिन्दी',ja:'日本語',ko:'한국어'};
export function resolveLocale(value) {
  const requested=value==='system'?navigator.language:(value||'ru');
  return Object.hasOwn(languageNames,requested)?requested:requested.startsWith('pt')?'pt-PT':Object.hasOwn(languageNames,requested.split('-')[0])?requested.split('-')[0]:'en';
}
export function translateLabel(label,locale=document.documentElement.lang) {
  if(!Object.hasOwn(dictionary,label))return label;
  return dictionary[label][languages.indexOf(resolveLocale(locale))]||label;
}
export function translateUI(root,exclude=new Set()) {
  if(!root || document.documentElement.lang==='ru')return;
  const skip='[data-user-text],textarea,script,input,style,[contenteditable=true],option[data-user-value]';
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let node=walk.nextNode();node;node=walk.nextNode()){
    const value=node.nodeValue.trim();
    if(!value||exclude.has(value)||node.parentElement?.closest(skip))continue;
    const translated=translateLabel(value);
    if(value!==translated)node.nodeValue=node.nodeValue.replace(value,()=>translated);
  }
  for(const el of root.querySelectorAll('[aria-label],[title],[placeholder]')){
    if(el.closest(skip))continue;
    for(const attr of ['aria-label','title','placeholder']){
      if(el.hasAttribute(attr)&&!exclude.has(el.getAttribute(attr)))el.setAttribute(attr,translateLabel(el.getAttribute(attr)));
    }
  }
}
