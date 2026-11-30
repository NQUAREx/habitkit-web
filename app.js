import {bindSheetDrag,enterPanel,leavePanel,slideContent,travel} from './motion.js';
import {translateUI} from './locale.js';
import {editHabit} from './editor.js';
import {openDetail,openDay,openStats,streak,completed,filled,formatSeries,rulesAt,closeDetails} from './details.js';
import {openSettings,openIntroduction,applySettings,maybeDailyBackup} from './settings.js';

const root=document.querySelector('#dashboard'), sheets=document.querySelector('#sheets');
const key='habitkit.web.v1', defaults={habits:[],prefs:{}};
let state=defaults, storageProblem=false;
try { const raw=localStorage.getItem(key); if(raw){const parsed=JSON.parse(raw);if(!Array.isArray(parsed.habits)||!parsed.prefs)throw Error();state=parsed;} } catch {storageProblem=true;}
const p=()=>state.prefs;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.icon=(name,size=20)=>{const code=Object.hasOwn(window.iconCodes,name)&&window.iconCodes[name];return code?`<i aria-hidden="true" class="hk-icon" style="font-size:${Number(size)||20}px">&#${code};</i>`:`<i aria-hidden="true" class="hk-emoji">${/\p{Extended_Pictographic}/u.test(name)?esc(name):'◇'}</i>`};
const icon=window.icon;
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateOf=s=>new Date(s+'T12:00:00');
const today=()=>dateKey(new Date());
const shift=(s,n)=>{const d=dateOf(s);d.setDate(d.getDate()+n);return dateKey(d)};
const fmt=(s,options)=>dateOf(s).toLocaleDateString(document.documentElement.lang||'ru',options);
const viewNames={cards:'Карточки',compact:'Компактный вид',month:'Вид по месяцам'};
const viewIcons={cards:'grid-3x3',compact:'list-checks',month:'layout-grid'};
const orderNames={inline:'Показывать на месте',bottom:'Перемещать вниз',hide:'Скрыть'};
const repeatText=h=>({daily:'Каждый день',weekdays:(h.repeat?.days||[]).map(n=>fmt(shift('2024-01-07',n),{weekday:'short'})).join(', '),weekly:`${h.repeat?.goal} / неделя`,monthly:`${h.repeat?.goal} / месяц`,interval:`Раз в ${h.repeat?.goal} дн.`}[h.repeat?.type]||'Каждый день');
let view=p().view||'cards',selectedMonth=today().slice(0,7),category='',search='',searchOpen=false,filtersOpen=p().filtersOpen!==false;
const hapticControls = 'button, [role="button"]';
const hapticsEnabled = () => p().haptics !== false;
const hasVibration = typeof navigator.vibrate === 'function';
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

if (hasVibration) {
  document.addEventListener('click', event => {
    const button = event.target.closest?.(hapticControls);
    if (event.isTrusted && button && !button.closest(':disabled,[aria-disabled="true"]') && hapticsEnabled()) {
      navigator.vibrate(10);
    }
  }, true);
} else if (isIOS) {
  const nativeSwitch = document.createElement('input');
  nativeSwitch.id = 'hk-haptic-switch';
  nativeSwitch.type = 'checkbox';
  nativeSwitch.setAttribute('switch', '');
  nativeSwitch.setAttribute('aria-hidden', 'true');
  nativeSwitch.tabIndex = -1;
  document.body.append(nativeSwitch);

  // A real tap on the label lets WebKit activate the switch as a trusted click.
  let pendingButton;
  nativeSwitch.addEventListener('change', () => {
    const button = pendingButton;
    pendingButton = null;
    if (button?.isConnected) button.click();
  });

  function attachLabels(root) {
    const buttons = [...root.querySelectorAll('button')];
    if (root.matches('button')) buttons.unshift(root);
    for (const button of buttons) {
      if (button.querySelector(':scope > .hk-haptic-label')) continue;
      const label = document.createElement('label');
      label.className = 'hk-haptic-label';
      label.htmlFor = nativeSwitch.id;
      label.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(button).position === 'static') button.classList.add('hk-haptic-anchor');
      label.addEventListener('click', event => {
        if (!hapticsEnabled() || button.closest(':disabled,[aria-disabled="true"]')) {
          event.preventDefault();
          return;
        }
        event.stopPropagation();
        pendingButton = button;
      });
      button.append(label);
    }
  }

  new MutationObserver(records => {
    for (const {addedNodes} of records) {
      for (const node of addedNodes) if (node instanceof HTMLElement) attachLabels(node);
    }
  }).observe(document.body, {childList:true, subtree:true});
  attachLabels(document.body);
}

let messageTimer;
let viewDirection = 0;
let oldTabIndex = -1;
function notify(msg){document.querySelector('#message').textContent=msg;clearTimeout(messageTimer);messageTimer=setTimeout(()=>document.querySelector('#message').textContent='',3800);}
function save(){try{if(storageProblem)throw Error();localStorage.setItem(key,JSON.stringify(state));}catch{notify('Не удалось сохранить данные на этом устройстве');return false;}render();return true;}
function color(h){return /^#[a-f\d]{3,8}$/i.test(h.color)?h.color:'#f66554';}
const button=(action,label,glyph,cls='')=>`<button type="button" class="${cls}" data-action="${action}" aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph)}</button>`;
function gridCell(h,d,end){
 const future=d>end,done=!future&&completed(h,d);
 return `<span class="hk-cell${done?' done':!future&&filled(h,d)?' filled':''}${future?' future':''}${p().highlightToday!==false&&d===today()?' today':''}" ${future?'':`data-cell="${d}" title="${esc(fmt(d,{dateStyle:'long'}))}"`}></span>`;
}
function heatmap(h){
 const cols=Math.max(15,Math.min(60,Math.floor((root.clientWidth-(p().dayLabels===false?44:60))/13))),end=today();
 const last=shift(end,(6-dateOf(end).getDay()+(p().weekStart??1)+7)%7);
 const first=shift(last,1-cols*7);let cells='',labels='',lastMonth=-1;
 for(let i=0;i<cols*7;i++){
  const day=shift(first,i),d=dateOf(day);
  if(i%7===0&&d.getMonth()!==lastMonth){labels+=`<span style="grid-column:${1+i/7}">${esc(fmt(day,{month:'short'}))}</span>`;lastMonth=d.getMonth();}
  cells+=gridCell(h,day,end);
 }
 const axis=Array.from({length:7},(_,i)=>`<span>${i%2===1?esc(fmt(shift(first,i),{weekday:'short'})):''}</span>`).join('');
 return `<div class="hk-chart${p().dayLabels===false?' no-axis':''}" style="--cols:${cols}"><div class="hk-monthlabels">${p().monthLabels===false?'':labels}</div><div class="hk-axis">${p().dayLabels===false?'':axis}</div><div class="hk-grid" role="img" aria-label="График постоянства">${cells}</div></div>`;
}
function monthGrid(h){
 const first=selectedMonth+'-01',day=dateOf(first);const blank=(day.getDay()-(p().weekStart??1)+7)%7;
 day.setMonth(day.getMonth()+1,0);
 return `<div class="hk-grid">${'<span></span>'.repeat(blank)}${Array.from({length:day.getDate()},(_,i)=>gridCell(h,shift(first,i),today())).join('')}</div>`;
}
function badge(glyph,label){return `<span>${icon(glyph,12)}${esc(label)}</span>`;}
function check(h){let done=completed(h,today());return button('check',done?'Отменить сегодня':'Завершить сегодня',h.mode==='binary'?(h.kind==='quit'?'shield':'check'):'plus','hk-check'+(done?' done':''));}
function card(h,month=false){
 const series=formatSeries(h,streak(h,today()));
 const avatar=`<span class="hk-avatar">${icon(h.icon||'activity',25)}</span>`;
 return `<article tabindex="0" role="button" aria-label="${esc(h.name)}" data-h="${esc(h.id)}" style="--hc:${color(h)}" class="${month?'hk-monthcard':'hk-card'}"><div class="hk-cardhead">${month?button('check',completed(h,today())?'Отменить сегодня':'Завершить сегодня',h.icon||'activity','hk-check'+(completed(h,today())?' done':'')):avatar}<div><strong>${esc(h.name)}</strong>${month&&p().monthStreak!==false?`<small>${esc(series)}</small>`:''}${p().cardCategories!==false&&h.categories?.length?`<small>${esc(h.categories.join(' · '))}</small>`:''}</div>${month?'':check(h)}</div>${month?monthGrid(h):heatmap(h)}${month?'':`<div class="hk-badges">${p().cardsStreak!==false?badge('flame',series):''}${p().streakGoal!==false?badge('target',repeatText(h)):''}</div>`}</article>`;
}
function compact(habits){
 const count=Math.max(1,Math.min(7,p().compactDays||5)),dates=Array.from({length:count},(_,i)=>shift(today(),i-count+1));
 return `<div class="hk-subline"><button data-action="compact-settings">Последние ${count} дн.</button><span class="hk-micro">${esc(fmt(dates[0],{month:'short',day:'numeric'}))} — ${esc(fmt(today(),{month:'short',day:'numeric'}))}</span></div><div class="hk-compact" style="--count:${count}"><div class="hk-compactrow hk-micro"><span>${habits.length} привычек</span>${dates.map(d=>`<span class="day">${esc(fmt(d,{weekday:'short'}))}<br>${dateOf(d).getDate()}</span>`).join('')}</div>${habits.map(h=>`<div class="hk-compactrow" data-h="${esc(h.id)}" style="--hc:${color(h)}"><div class="hk-compactname" tabindex="0" role="button" aria-label="${esc(h.name)}"><span class="hk-avatar">${icon(h.icon)}</span>${p().compactNames===false?'':`<strong>${esc(h.name)}</strong>`}${p().compactStreak?`<small>${esc(formatSeries(h,streak(h,today())))}</small>`:''}</div>${dates.map(d=>`<button class="hk-mini ${d===today()&&p().highlightToday!==false?'today ':''}${completed(h,d)?'done':''}" aria-label="${esc(h.name)} · ${esc(fmt(d,{dateStyle:'long'}))}" data-quick="${d}">${completed(h,d)?icon('check',16):''}</button>`).join('')}</div>`).join('')}</div>`;
}
function names(){return [...new Set(state.habits.filter(h=>!h.archived).flatMap(h=>h.categories||[]))].sort((a,b)=>(p().categories||[]).indexOf(a)-(p().categories||[]).indexOf(b));}
function views(){const result=(p().enabledViews||Object.keys(viewNames)).filter(v=>v in viewNames);return result.length?result:['cards'];}
function render(){
 applySettings(p());
 document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
 document.documentElement.classList.toggle('hk-haptics-enabled',hapticsEnabled());
 const active=state.habits.filter(h=>!h.archived), available=views();if(!available.includes(view))view=available[0];
 if(!names().includes(category))category='';
 const order=p().completed||'inline',query=search.toLocaleLowerCase();
 let list=active.filter(h=>(!category||h.categories?.includes(category))&&(!query||[h.name,h.description,...(h.categories||[])].join(' ').toLocaleLowerCase().includes(query)));
 const done=h=>h.kind!=='quit'&&completed(h,today());
 if(order==='hide')list=list.filter(h=>!done(h));if(order==='bottom')list.sort((a,b)=>Number(done(a))-Number(done(b)));
 const toolbar=`<header class="hk-toolbar">${button('settings','Настройки','settings')}<div class="hk-space"></div>${p().search?button('search','Поиск привычек','search'):''}<button type="button" data-action="pro" aria-label="HabitKit Pro"><span class="hk-pro-badge">PRO</span></button>${button('filters','Фильтры','list-filter')}${button('stats','Графики и статистика','chart-no-axes-combined')}${button('new','Новая привычка','plus','primary')}</header>`;
 const pills=filtersOpen?`<div class="hk-pills">${p().completedFilter!==false?button('order',orderNames[order]||orderNames.inline,'list-checks'):''}${names().length&&p().showFilter!==false?`<button data-action="categories">${icon('tags',16)} ${p().categoryNames!==false?esc(category||'Все категории'):''}</button>`:''}</div>`:'';
 const nav=p().bottomBar!==false?`<nav class="hk-switch" style="--tab-index:${available.indexOf(view)}" aria-label="Режим просмотра"><span class="hk-selection" aria-hidden="true"></span>${available.map(v=>button('view-'+v,viewNames[v],viewIcons[v],view===v?'active':'')).join('')}</nav>`:'';
 let content;
 if(!list.length){const title=!active.length?'Привычек не найдено':query?'Нет привычек по запросу «'+search+'»':category?'В этой категории нет привычек':'На сегодня всё выполнено!';
 content=`<section class="hk-empty"><img src="./assets/icon-192.png" alt=""><h1>${esc(title)}</h1>${!active.length?'<p>Создайте новую привычку, чтобы отслеживать прогресс</p>':''}<button class="primary" data-action="${!active.length?'new':'reset'}">${!active.length?'Новая привычка':query?'Очистить поиск':category?'Сбросить категорию':'Показать выполненные'}</button></section>`;}
 else if(view==='compact')content=compact(list);
 else if(view==='month')content=`<div class="hk-subline"><button data-action="month">${esc(fmt(selectedMonth+'-01',{month:'long',year:'numeric'}))} ${icon('chevron-down',14)}</button></div><div class="hk-monthlist">${list.map(h=>card(h,true)).join('')}</div>`;
 else content=`<div class="hk-cards">${list.map(h=>card(h)).join('')}</div>`;
 root.innerHTML=toolbar+(searchOpen?`<label class="hk-search">${icon('search',17)}<input id="searchHabits" type="search" placeholder="Поиск привычек" value="${esc(search)}"></label>`:'')+pills+`<div class="hk-view">${content}</div>`+nav;
 if(viewDirection){
   slideContent(root.querySelector('.hk-view'),viewDirection);
   const indicator=root.querySelector('.hk-selection');
   if(indicator&&oldTabIndex>=0)travel(indicator,{transform:`translateX(${oldTabIndex*50}px)`},{transform:`translateX(${available.indexOf(view)*50}px)`},290);
   viewDirection=0;
 }
 root.querySelectorAll('.hk-switch button').forEach(b=>b.setAttribute('aria-pressed',b.classList.contains('active')));
 if(p().dragSort!==false)root.querySelectorAll('[data-h]').forEach(el=>el.draggable=true);
 translateUI(root,new Set([...names(),...state.habits.map(h=>h.name)]));
}
function sheet(title,body){const entering=!sheets.querySelector('.hk-scrim:not([inert])');sheets.innerHTML=`<div class="hk-scrim"><section class="hk-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="hk-handle"></div><h2>${esc(title)}</h2>${body}</section></div>`;translateUI(sheets,new Set([...names(),...state.habits.map(h=>h.name)]));sheets.querySelector('button,input')?.focus({preventScroll:true});
 const panel=sheets.querySelector('.hk-sheet');
 if(panel.querySelector('.hk-monthpicker'))panel.classList.add('hk-month-sheet');
 bindSheetDrag(panel.querySelector('.hk-handle'),panel,closeSheet);
 if(entering)enterPanel(panel);
}
function closeSheet(){
 const scrim=sheets.querySelector('.hk-scrim:not([inert])');
 if(scrim)leavePanel(scrim,scrim.querySelector('.hk-sheet'));
}
function choices(items,current,action){return items.map(([id,label])=>`<button class="item" data-sheet="${action}" data-id="${esc(id)}">${esc(label)}${id===current?icon('check',18):''}</button>`).join('');}
function monthSheet(){
 const currentYear=new Date().getFullYear(),selectedYear=Number(selectedMonth.slice(0,4));
 const firstYear=Math.min(currentYear-10,...state.habits.map(h=>Number(h.start?.slice(0,4))||currentYear));
 const monthOptions=Array.from({length:12},(_,i)=>{
   const value=String(i+1).padStart(2,'0');
   return '<option value="'+value+'" '+(value===selectedMonth.slice(5)?'selected':'')+'>'+esc(fmt('2024-'+value+'-01',{month:'long'}))+'</option>';
 });
 const yearOptions=Array.from({length:currentYear-firstYear+1},(_,i)=>currentYear-i).map(y=>'<option '+(y===selectedYear?'selected':'')+'>'+y+'</option>');
 sheet('Выбрать месяц','<div class="hk-monthpicker"><label>Месяц<select id="choose-month">'+monthOptions.join('')+'</select></label><label>Год<select id="choose-year">'+yearOptions.join('')+'</select></label></div><button class="item primary" data-sheet="month">Показать месяц</button><button class="item" data-sheet="cancel">Отмена</button>');
}
function orderSheet(){sheet('Выполненные привычки',choices(Object.entries(orderNames),p().completed||'inline','order')+'<p>Привычки, от которых вы отказываетесь, остаются видимыми.</p>');}
function compactSheet(){const count=p().compactDays||5;sheet('Настройки компактного списка','<p>Настройте количество дней для отображения в компактном списке</p><div class="choices">'+Array.from({length:7},(_,i)=>`<button data-sheet="days" data-id="${i+1}" class="${count===i+1?'primary':''}">${i+1}</button>`).join('')+'</div><p>Настройте, будут ли скрыты названия привычек</p>'+choices([['hide','Скрыто'],['show','Видимо']],p().compactNames===false?'hide':'show','compact-names'));}
function categoriesSheet(){sheet('Категории',choices([['','Все категории'],...names().map(n=>[n,n])],category,'category')+'<button class="item" data-sheet="manage">Перемещать категории</button>');}
function manageCats(){sheet('Перемещать категории',names().map((n,i)=>`<div class="hk-row"><span class="hk-space">${esc(n)}</span><button aria-label="Переместить выше" data-sheet="up" data-id="${i}">${icon('arrow-up')}</button><button aria-label="Переместить ниже" data-sheet="down" data-id="${i}">${icon('arrow-down')}</button><button aria-label="Удалить категорию" data-sheet="delete-category" data-id="${esc(n)}">${icon('trash-2')}</button></div>`).join(''));}
function closeExternal(){closeSheet();render();}
function edit(h=null){closeExternal();editHabit(h, updated=>{const i=state.habits.findIndex(x=>x.id===updated.id);if(i===-1)state.habits.push(updated);else state.habits[i]=updated;save();},render);}
function remove(h){state.habits=state.habits.filter(x=>x.id!==h.id);closeExternal();save();}
function archive(h){h.archived=true;closeExternal();save();}
const api={save,edit,close:render,remove,archive,get prefs(){return p();}};
function quick(h,date){
 if(rulesAt(h,date)!==h){openDay(h,date,api);return;}
 if(h.mode!=='binary'&&(h.onTap==='manual'||Number(h.logs[date]?.value||0)>=Number(h.target||1))){openDay(h,date,api);return;}
 const prev=h.logs[date]||{},value=h.mode==='binary'?(prev.value?0:1):Math.round((Number(prev.value||0)+Number(h.step||1))*1e6)/1e6;
 if(value||prev.note)h.logs[date]={...prev,value};else delete h.logs[date];
 if(date<h.start&&value)h.start=date;
 save();
}
function setView(v){
 if(v===view)return;
 oldTabIndex=views().indexOf(view);
 viewDirection=Math.sign(views().indexOf(v)-oldTabIndex);
 view=v;p().view=v;save();
}
function action(id,h){switch(id){
 case 'pro':openSettings(state,save,render,'pro');break;case 'new':edit();break;case 'settings':openSettings(state,save,render);break;case 'stats':openStats(state.habits.filter(h=>!h.archived),api);break;
 case 'check':quick(h,today());break;case 'filters':filtersOpen=!filtersOpen;p().filtersOpen=filtersOpen;save();break;case 'order':orderSheet();break;
 case 'reset':search='';category='';p().completed='inline';save();break;case 'search':searchOpen=!searchOpen;search='';render();root.querySelector('input')?.focus();break;
 case 'month':monthSheet();break;
 case 'categories':categoriesSheet();break;case 'compact-settings':compactSheet();break;default:if(id.startsWith('view-'))setView(id.slice(5));
}}
root.addEventListener('click',e=>{if(suppressClick){suppressClick=false;return;}const target=e.target,el=target.closest('[data-h]'),h=el&&state.habits.find(x=>String(x.id)===el.dataset.h),btn=target.closest('[data-action]'),d=target.closest('[data-cell]'),q=target.closest('[data-quick]');if(btn)action(btn.dataset.action,h);else if(h&&q)quick(h,q.dataset.quick);else if(h&&d)openDay(h,d.dataset.cell,api);else if(h)openDetail(h,api);});
root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('article,.hk-compactname'))e.target.click();});
root.addEventListener('input',e=>{if(e.target.id==='searchHabits'){search=e.target.value;render();const f=root.querySelector('input');f.focus();}});
sheets.addEventListener('click',e=>{if(e.target.classList.contains('hk-scrim')){closeSheet();return;}const b=e.target.closest('[data-sheet]');if(!b)return;const id=b.dataset.id;
 switch(b.dataset.sheet){
 case 'days':p().compactDays=Number(id);save();compactSheet();return;case 'compact-names':p().compactNames=id==='show';save();compactSheet();return;
 case 'order':p().completed=id;break;case 'month':selectedMonth=sheets.querySelector('#choose-year').value+'-'+sheets.querySelector('#choose-month').value;break;case 'cancel':closeSheet();return;
 case 'category':category=id;break;case 'manage':manageCats();return;
 case 'up':case 'down':{const list=names(),a=Number(id),bIndex=a+(b.dataset.sheet==='up'?-1:1);if(bIndex>=0&&bIndex<list.length){[list[a],list[bIndex]]=[list[bIndex],list[a]];p().categories=list;save();}manageCats();return;}
 case 'delete-category':if(confirm('Удалить категорию «'+id+'»?')){state.habits.forEach(h=>h.categories=h.categories?.filter(c=>c!==id)||[]);save();}manageCats();return;
 case 'detail':openDetail(contextHabit,api);break;case 'edit':edit(contextHabit);break;case 'today':quick(contextHabit,today());break;case 'yesterday':quick(contextHabit,shift(today(),-1));break;case 'note':openDay(contextHabit,today(),api);break;
 }closeSheet();save();
});
let contextHabit,pressTimer,startPoint,suppressClick=false;
root.addEventListener('pointerdown',e=>{startPoint=[e.clientX,e.clientY];suppressClick=false;const el=e.target.closest('[data-h]');if(!el)return;pressTimer=setTimeout(()=>{contextHabit=state.habits.find(h=>String(h.id)===el.dataset.h);suppressClick=true;sheet(contextHabit.name,choices([['today',completed(contextHabit,today())?'Отменить сегодня':'Завершить сегодня'],['yesterday',completed(contextHabit,shift(today(),-1))?'Отменить вчера':'Завершить вчера'],['note','Добавить заметку'],['detail','Подробнее'],['edit','Редактировать']],'','context').replace(/data-sheet="context" data-id="(\w+)"/g,'data-sheet="$1"'));},600);});
root.addEventListener('pointermove',e=>{if(startPoint&&Math.hypot(startPoint[0]-e.clientX,startPoint[1]-e.clientY)>8)clearTimeout(pressTimer);});
for(const evt of ['pointerup','pointercancel','contextmenu'])root.addEventListener(evt,e=>{clearTimeout(pressTimer);if(evt==='contextmenu'&&e.target.closest('[data-h]'))e.preventDefault();});
let touch;root.addEventListener('touchstart',e=>{touch=e.touches[0];},{passive:true});
root.addEventListener('touchend',e=>{if(!touch||p().swipeViews===false)return;const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;if(Math.abs(dx)>85&&Math.abs(dy)<50){const v=views(),next=v[v.indexOf(view)+(dx<0?1:-1)];if(next)setView(next);}touch=null;},{passive:true});
function back(){if(window.habitEditorBack?.()||window.habitKitSettingsBack?.()||closeDetails())return true;if(sheets.querySelector('.hk-scrim:not([inert])')){closeSheet();return true;}if(searchOpen){searchOpen=false;search='';render();return true;}return false;}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheets.querySelector('.hk-scrim:not([inert])')){closeSheet();e.preventDefault();}});
if(!history.state?.hk)history.pushState({hk:true},'','#app');
window.addEventListener('popstate',()=>{if(back())history.pushState({hk:true},'','#app');});
let lastDay=today(),lastWidth=innerWidth;
window.addEventListener('resize',()=>{if(Math.abs(lastWidth-innerWidth)>15){lastWidth=innerWidth;render();}});
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue){let next=JSON.parse(e.newValue);state.habits=next.habits;state.prefs=next.prefs;render();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&lastDay!==today()){lastDay=today();selectedMonth=today().slice(0,7);render();}});
render();maybeDailyBackup(state);
if(!storageProblem&&!p().introduced&&!state.habits.length){
 openIntroduction(state,save,()=>{p().introduced=true;save();});
}if(storageProblem)notify('Локальное хранилище недоступно');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notify('Не удалось подготовить автономный режим'));


let dragId='';
function moveHabit(from,to) {
 const a=state.habits.findIndex(h=>h.id===from),b=state.habits.findIndex(h=>h.id===to);
 if(a<0||b<0||a===b)return;
 const habit=state.habits.splice(a,1)[0];state.habits.splice(b,0,habit);save();
}
root.addEventListener('dragstart',e=>{
 const item=e.target.closest('[data-h]');
 if(p().dragSort===false||!item){e.preventDefault();return;}
 clearTimeout(pressTimer);dragId=item.dataset.h;e.dataTransfer.setData('text/plain',dragId);e.dataTransfer.effectAllowed='move';
});
root.addEventListener('dragover',e=>{if(dragId&&e.target.closest('[data-h]'))e.preventDefault();});
root.addEventListener('drop',e=>{const item=e.target.closest('[data-h]');if(!item||!dragId)return;e.preventDefault();moveHabit(dragId,item.dataset.h);dragId='';});
root.addEventListener('dragend',()=>{dragId='';});

let lastReminder='';
function checkReminders(){
 if(document.hidden)return;
 const now=new Date(),day=dateKey(now),time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 if(lastReminder===day+time)return;
 lastReminder=day+time;
 const due=r=>r?.time===time&&r.days?.includes(now.getDay());
 const messages=state.habits.filter(h=>{
   if(h.archived||!h.reminders?.some(due)||h.start>day)return false;
   if(h.repeat?.type==='weekdays'&&!h.repeat.days.includes(now.getDay()))return false;
   if(h.kind!=='quit'&&completed(h,day))return false;
   if(h.repeat?.type==='interval'&&h.kind!=='quit'){
     const last=Object.keys(h.logs).filter(d=>d<day&&completed(h,d)).sort().at(-1);
     if(last&&shift(last,h.repeat.goal)>day)return false;
   }
   return true;
 }).map(h=>h.name);
 if(p().reminder?.enabled&&due(p().reminder))messages.push([p().reminder.title?.trim(),p().reminder.message?.trim()].filter(Boolean).join(' — ')||'Проверьте привычки за сегодня');
 if(messages.length)notify(messages.join(' · '));
}
setInterval(checkReminders,15000);
