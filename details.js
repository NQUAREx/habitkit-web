import {enterPanel,leavePanel,slideContent} from './motion.js';
import {translateUI,translateLabel} from './locale.js';
const pad = value => String(value).padStart(2, '0');
const key = date => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
const today = () => key(new Date());
const parse = text => new Date(text + 'T12:00:00');
const move = (date, days) => { const value = parse(date); value.setDate(value.getDate() + days); return key(value); };
const dayNumber = date => Date.parse(date + 'T00:00:00Z') / 86400000;
const fmt = (date, options) => parse(date).toLocaleDateString(document.documentElement.lang || 'ru', options);
const humanDay = date => fmt(date,{day:'numeric',month:'long',year:'numeric'});
const number = n => Number(n.toFixed(4)).toLocaleString(document.documentElement.lang || 'ru');
const weekStart = () => Number(globalThis.habitWeekStart ?? 1);
const valueAt = (h,d) => Number(h.logs?.[d]?.value || 0);
const firstDay = h => h.start || Object.keys(h.logs || {}).sort()[0] || today();
export const rulesAt = (h,date) => {
  const rule=h.historyRules?.find(r=>r.from<=date && date<=r.until);
  return rule?.cleared ? {kind:'build',mode:'binary',target:1} : (rule || h);
};
const due = (h,d) => h.repeat?.type !== 'weekdays' || (h.repeat.days || []).includes(parse(d).getDay());
export function completed(h,d) {
  if (d > today() || d < firstDay(h)) return false;
  const v = valueAt(h,d);
  const rule=rulesAt(h,d);
  const target = rule.mode === 'binary' ? 1 : Number(rule.target) || 1;
  return rule.kind === 'quit' ? v < target : v >= target;
}
export function filled(h,date) {
  const r=h.repeat||{},end=today();
  if(!r.fill || date>end || date<firstDay(h) || completed(h,date))return false;
  const goal=Math.max(1,Number(r.goal)||1);
  if(r.type==='interval'){
    const start=firstDay(h);
    for(let i=1;i<goal;i++){const prev=move(date,-i);if(prev<start)break;if(completed(h,prev))return true;}
    return false;
  }
  if(r.type!=='weekly' && r.type!=='monthly')return false;
  const d=parse(date),monthly=r.type==='monthly',a=monthly?date.slice(0,8)+'01':move(date,-((d.getDay()-weekStart()+7)%7));
  const b=monthly?key(new Date(d.getFullYear(),d.getMonth()+1,0)):move(a,6);
  let count=0;
  for(const day of days(a,b<end?b:end))if(completed(h,day) && ++count>=goal)return true;
  return false;
}
function* days(from,to) {
  for (let date=from; date<=to; date=move(date,1)) yield date;
}
function series(h,end) {
  let count=0, best=0, last='', lastPeriod='', hits=0;
  const r = h.repeat || {}, period = ['weekly','monthly'].includes(r.type);
  const goal = Math.max(1, Number(r.goal) || 1);
  const periodUnit = ['weeks','months','week','month'].includes(r.unit || r.streakUnit);
  const start=firstDay(h);
  for (const date of days(start,end)) {
    const ok = completed(h,date);
    if (period) {
      const p = r.type==='monthly' ? date.slice(0,7) : move(date,-((parse(date).getDay()-weekStart()+7)%7));
      if (p!==lastPeriod) {
        if (lastPeriod && hits < goal) count=0;
        hits=0;
        lastPeriod=p;
      }
      if(ok) {
        hits++;
        if(hits===goal) count+=periodUnit ? 1 : hits;
        else if(hits>goal && !periodUnit) count++;
      }
    } else if(r.type==='interval') {
      if(last && dayNumber(date)-dayNumber(last)>goal) count=0;
      if(ok) {count++;last=date;}
    } else if(due(h,date)) {
      if(ok) count++;
      else if(date!==end) count=0;
    }
    best=Math.max(count,best);
  }
  return {current:count,best};
}
export function streak(habit,date=today()) { return series(habit,date).current; }

function el(tag,cls,text) {
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text!=null)n.textContent=text;
  return n;
}
function userText(tag,cls,text){const n=el(tag,cls,text);n.dataset.userText='';return n;}
function icon(name,size=21){
  const n=el('span','hd-icon');
  const result=window.icon?.(name,size);
  if(typeof result==='string')n.innerHTML=result;
  else if(result instanceof Node)n.append(result);
  return n;
}
function button(label,run,symbol,only=false) {
  const b=el('button',only?'hd-iconbtn':'hd-button');
  b.type='button'; b.setAttribute('aria-label',label);
  if(symbol)b.append(icon(symbol));
  if(!only)b.append(document.createTextNode(label));
  b.onclick=run;
  return b;
}
const layers=[];
function pop(){
  const layer=layers.pop();
  if(!layer)return;
  if(layer.node.matches('.hd-stats,.hd-share'))leavePanel(layer.node);
  else leavePanel(layer.node,layer.node,true);
  if(layers.length){layers.at(-1).node.inert=false;layers.at(-1).render();}
  else layer.api.close?.();
}
export function closeDetails(){
  if(!layers.length)return false;
  (layers.at(-1).back || pop)();return true;
}
function layer(title,api,draw,color) {
  const node=el('section','hd-layer');
  node.setAttribute('role','dialog');node.setAttribute('aria-modal','true'); node.setAttribute('aria-label',title);
  if(color)node.style.setProperty('--habit',color);
  const l={node,api,render(){
    node.replaceChildren();
    const head=el('header','hd-head');
    head.append(button('Назад',()=>closeDetails(),'chevron-left',true),el('h2','',title),el('div','hd-actions'));
    const body=el('div','hd-body');
    node.append(head,body);
    draw(body,head.lastChild,l);
    translateUI(node);
    if(layers.at(-1)===l)node.querySelector('button,select,input')?.focus({preventScroll:true});
  }};
  if(layers.length)layers.at(-1).node.inert=true;
  layers.push(l);document.body.append(node);l.render();
  if(node.matches('.hd-stats,.hd-share'))enterPanel(node);
  else slideContent(node,1);
  return l;
}
function heading(text){return el('h3','hd-title',text);}
function switcher(options,active,change){
  const p=el('div','hd-segments');
  options.forEach(([id,label])=>{
    const b=button(label,()=>change(id));
    b.classList.toggle('active',id===active);
    b.setAttribute('aria-pressed',String(id===active));p.append(b);
  });return p;
}
function changeAmount(h,d,value,note){
  h.logs ||= {};
  if(!value && !note)delete h.logs[d];
  else h.logs[d]={...h.logs[d],value,note};
  if((value||note) && d<(h.start||today()))h.start=d;
}
export function openDay(h,day,api){
  let date=day || today(), value=valueAt(h,date), note=h.logs?.[date]?.note || '', dirty=false;
  const original=()=>{value=valueAt(h,date); note=h.logs?.[date]?.note || '';dirty=false;};
  const l=layer('Изменить день',api,(body,_actions,view)=>{
    const dateInput=el('input','hd-date');dateInput.type='date';dateInput.value=date;dateInput.max=today();dateInput.setAttribute('aria-label','Выбрать день');
    dateInput.onchange=()=>{
      if(!dateInput.value||dateInput.value>today()||(dirty&&!confirm('Не сохранять изменения?'))){dateInput.value=date;return;}
      date=dateInput.value;original();view.render();
    };
    const dateRow=el('div','hd-row');dateRow.append(el('strong','','Выбрать день'),dateInput);
    body.append(dateRow);
    const box=el('div','hd-card');body.append(box);
    const rule=rulesAt(h,date);
    const locked=rule!==h && rule.kind==='quit';
    if(locked){box.append(el('strong','','Заблокированный период отказа'));}
    else if(rule.mode==='binary'){
      const toggle=button(rule.kind==='quit' ? (value ? 'Отмечено как срыв' : 'Чистый день') : (value ? 'Выполнено' : 'Не выполнено'),()=>{
        value=value ? 0 : 1;dirty=true;view.render();
      },value ? 'circle-check':'circle');
      toggle.classList.add('hd-wide');toggle.setAttribute('aria-pressed',String(Boolean(value)));box.append(toggle);
    }else{
      box.append(el('div','hd-caption', (rule.kind==='quit'?'Меньше ':'Цель ')+number(+rule.target||1)+' '+(rule.unit||'')));
      const step=Number(rule.step)||1;
      const counter=el('div','hd-counter'), input=el('input');
      input.type='number';input.min=0;input.step='any';input.value=value;input.setAttribute('aria-label','Значение');
      input.oninput=()=>{value=Math.max(0,Number(input.value)||0);dirty=true;};
      const adjust=n=>{value=Math.max(0,Math.round(n*10000)/10000);dirty=true;view.render();};
      counter.append(button('Уменьшить значение',()=>adjust(value-step),'minus',true),input,el('span','',rule.unit || ''),button('Увеличить значение',()=>adjust(value+step),'plus',true));
      box.append(counter,button('Установить цель: '+number(+rule.target||1),()=>adjust(+rule.target||1)),button('Очистить',()=>adjust(0)));
    }
    const prefs=api.prefs || {};
    if(prefs.notes!==false || note){
      const notes=el('textarea','hd-textarea');notes.value=note;notes.placeholder=translateLabel('Что получилось? Что помешало?');notes.setAttribute('aria-label','Заметка');notes.oninput=()=>{note=notes.value;dirty=true;};
      body.append(heading('Заметка'),notes);
    }
    const save=button('Сохранить',()=>{
      if(h.kind==='quit' && date<(h.start||today()) && !confirm('Начать отслеживание раньше? Дни начиная с '+humanDay(date)+' будут считаться чистыми.'))return;
      const previous=h.logs?.[date], start=h.start;
      changeAmount(h,date,value,note.trim());
      if(api.save()===false){if(previous)h.logs[date]=previous;else delete h.logs[date];h.start=start;return;}
      pop();
    });
    save.className='hd-primary';body.append(save);
  },h.color);
  l.back=()=>{if(!dirty || confirm('Не сохранять изменения?'))pop();};
}
function monthPicker(date,onPick,api){
  let year=parse(date).getFullYear();
  layer('Выбрать месяц',api,(body,actions,view)=>{
    const row=el('div','hd-month-head');
    row.append(button('Предыдущий год',()=>{year--;view.render();},'chevron-left',true),el('strong','',year),button('Следующий год',()=>{year++;view.render();},'chevron-right',true));
    const grid=el('div','hd-months');
    for(let i=0;i<12;i++){
      const k=key(new Date(year,i,1));
      const b=button(fmt(k,{month:'long'}),()=>{onPick(k);pop();});
      b.disabled=k>today();grid.append(b);
    }body.append(row,grid);
  });
}
function monthCard(h,month,onMonth,api){
  const root=el('div','hd-calendar hd-card'), first=month.slice(0,7)+'-01', d=parse(first);
  const head=el('div','hd-month-head');
  const change=n=>onMonth(key(new Date(d.getFullYear(),d.getMonth()+n,1)));
  const next=button('Следующий месяц',()=>change(1),'chevron-right',true);
  next.disabled=first.slice(0,7)>=today().slice(0,7);
  head.append(button('Предыдущий месяц',()=>change(-1),'chevron-left',true),button(fmt(first,{month:'long',year:'numeric'}),()=>monthPicker(month,onMonth,api)),next);
  const grid=el('div','hd-cal-grid'),offset=(d.getDay()-weekStart()+7)%7;
  for(let i=0;i<7;i++)grid.append(el('span','hd-weekday',fmt(key(new Date(2023,0,1+((weekStart()+i)%7))),{weekday:'short'})));
  const gridStart=move(first,-offset);
  for(let i=0;i<42;i++){
    const date=move(gridStart,i);
    const day=button(String(parse(date).getDate()),()=>{
      if(day.dataset.held){delete day.dataset.held;return;}
      const rule=rulesAt(h,date);
      if(rule.mode!=='binary'||(rule!==h && rule.kind==='quit')||(h.kind==='quit' && date<(h.start||today()))){openDay(h,date,api);return;}
      changeAmount(h,date,valueAt(h,date)?0:1,h.logs?.[date]?.note||'');api.save();layers.at(-1)?.render();
    });
    let timer;
    day.onpointerdown=()=>{timer=setTimeout(()=>{day.dataset.held='1';openDay(h,date,api);},550);};
    day.onpointerup=day.onpointercancel=day.onpointerleave=()=>clearTimeout(timer);
    day.oncontextmenu=e=>{e.preventDefault();};
    day.setAttribute('aria-label',humanDay(date)+', '+(completed(h,date)?'Выполнено':'Не выполнено'));
    day.disabled=date>today();day.classList.add('hd-day');
    if(date.slice(0,7)!==first.slice(0,7))day.classList.add('adjacent');
    if(completed(h,date))day.classList.add('done');
    else if(filled(h,date))day.classList.add('filled');
    if(h.logs?.[date]?.note)day.classList.add('noted');
    if(date===today() && api.prefs?.highlightToday!==false)day.classList.add('today');
    grid.append(day);
  }
  const [prev,choose]=[head.children[0],head.children[1]];
  head.replaceChildren(choose,button('Сегодня',()=>onMonth(today())),prev,next);
  root.append(grid,head,el('small','hd-cal-hint','Удерживайте день, чтобы добавить заметку'));return root;
}
function heatmap(habits,end,compact=false){
  const card=el('div','hd-heat');
  const cols=compact?Math.max(19,Math.min(44,Math.floor((innerWidth-76)/13))):44;
  card.style.setProperty('--heat-cols',cols);
  const offset=(parse(end).getDay()-weekStart()+7)%7;
  const start=move(end,-(cols-1)*7-offset);
  const months=el('div','hd-heat-labels'),grid=el('div','hd-heat-grid');let previous='';
  card.setAttribute('aria-label','Тепловая карта');
  for(let col=0;col<cols;col++){
    const date=move(start,col*7),month=date.slice(0,7);
    const tag=el('small','',previous && month!==previous ?fmt(date,{month:'short'}):'');
    previous=month;months.append(tag);
    for(let row=0;row<7;row++){
      const day=move(date,row),dot=el('i'),count=habits.filter(h=>completed(h,day)).length;
      if(day>end)dot.style.visibility='hidden';
      else if(count)dot.style.background='color-mix(in srgb,var(--habit) '+Math.round(40+60*count/habits.length)+'%,var(--panel))';
      if(!count && habits.some(h=>filled(h,day)))dot.classList.add('filled');
      if(day===today())dot.classList.add('today');
      dot.title=day+' · '+count;grid.append(dot);
    }
  }
  card.append(months,grid);return card;
}
function notesList(h,api,limit=Infinity){
  const entries=Object.entries(h.logs||{}).filter(([,v])=>v.note).sort(([a],[b])=>b.localeCompare(a));
  const box=el('div','hd-card');
  if(!entries.length)box.append(el('p','hd-empty','Заметок пока нет'),el('small','hd-caption','Удерживайте день, чтобы добавить заметку'));
  for(const [date,data] of entries.slice(0,limit)){
    const row=button('',()=>openDay(h,date,api));row.className='hd-noterow';row.setAttribute('aria-label','Заметка · '+humanDay(date));
    row.append(el('small','hd-caption',humanDay(date)),userText('span','',data.note));box.append(row);
  }
  if(entries.length>limit)box.append(button('Все заметки',()=>layer('Все заметки',api,body=>body.append(notesList(h,api)))));
  return box;
}
export function formatSeries(h,n){
  const unit=h.repeat?.streakUnit||h.repeat?.unit;
  const locale=typeof document!=='undefined'?(document.documentElement.lang||'ru'):'ru';
  if(locale!=='ru' && h.repeat?.type!=='interval'){
    const selected=unit?.startsWith('week')?'week':unit?.startsWith('month')?'month':'day';
    return new Intl.NumberFormat(locale,{style:'unit',unit:selected,unitDisplay:'long'}).format(n);
  }
  const forms=(unit==='weeks'||unit==='week')?['неделя','недели','недель']:(unit==='months'||unit==='month')?['месяц','месяца','месяцев']:h.repeat?.type==='interval'?['отметка','отметки','отметок']:['день','дня','дней'];
  return n+' '+forms[n%10===1&&n%100!==11?0:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?1:2];
}
function metric(label,value){const m=el('div','hd-metric');m.append(el('small','hd-caption',label),el('strong','',value));return m;}
function summary(h){
  const {current,best}=series(h,today()), g=el('div','hd-metrics');
  g.append(metric('Текущая серия',formatSeries(h,current)),metric('Самая длинная серия',formatSeries(h,best)));return g;
}
export function openDetail(h,api){
  let month=today();
  layer(h.name,api,(body,actions,view)=>{
    view.node.classList.add('hd-detail');
    view.node.querySelector('h2').textContent='';
    const leave=fn=>{while(layers.length)pop();fn(h);};
    actions.append(button('Редактировать',()=>leave(api.edit),'square-pen',true),
      button('Настройки',()=>{
        const old=view.node.querySelector('.hd-popmenu');if(old){old.remove();return;}
        const menu=el('div','hd-popmenu');
        menu.append(button('Поделиться привычкой',()=>{menu.remove();openShare(h,api);},'share-2'),
          button('Архив',()=>{if(confirm('Вы хотите отправить привычку в архив?'))leave(api.archive);},'archive'));
        actions.append(menu);translateUI(menu);
      },'settings',true));
    const hero=el('div','hd-hero'),desc=el('div');desc.append(userText('strong','',h.name),h.description?userText('p','hd-caption',h.description):el('p','hd-caption','Нет описания'));hero.append(icon(h.icon || 'activity',30),desc);
    const badges=el('div','hd-badges');
    const repeat=h.repeat||{},freq=({daily:'Каждый день',weekdays:'В определённые дни',weekly:repeat.goal+' / неделя',monthly:repeat.goal+' / месяц',interval:'Раз в '+repeat.goal+' дн.'})[repeat.type]||'Каждый день';
    badges.append(button(formatSeries(h,streak(h,today())),()=>layer('Серия',api,b=>b.append(summary(h)),h.color),'flame'),button(freq,()=>leave(api.edit),'repeat-2'));
    body.append(hero,heatmap([h],today(),true),badges,monthCard(h,month,date=>{month=date;view.render();},api));
    const list=notesList(h,api,3);
    if(!Object.values(h.logs||{}).some(v=>v.note)){
      const label=el('div');label.append(el('strong','','Заметок пока нет'),el('small','hd-caption','Что получилось? Что помешало?'));
      list.replaceChildren(icon('square-pen'),label,button('Добавить заметку',()=>openDay(h,today(),api),'plus',true));list.classList.add('hd-note-empty');
    }else list.append(button('Добавить заметку',()=>openDay(h,today(),api),'plus'));
    if(api.prefs?.notes!==false)body.append(list);
  },h.color);
}
function colorMixForShare(hex) {
  const rgb=hex.slice(1).match(/.{2}/g);
  if(rgb?.length!==3)return hex;
  return '#'+rgb.map((channel,index)=>Math.round(parseInt(channel,16)*.72+(index===0?42:4)).toString(16).padStart(2,'0')).join('');
}
export function openShare(h,api){
  let dark=true, color=h.color, showDone=true, showDescription=true, showSeries=true;
  layer('Поделиться привычкой',api,(body,actions,view)=>{
    view.node.classList.add('hd-share');
    const close=view.node.querySelector('.hd-head > button');
    close.setAttribute('aria-label','Закрыть');
    close.replaceChildren(icon('x',17));
    const canvas=el('canvas','hd-share-preview');
    canvas.width=1020;canvas.height=768;
    const ctx=canvas.getContext('2d');
    ctx.scale(3,3);
    const rounded=(x,y,w,height,radius,fill)=>{
      ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,height,radius);ctx.fill();
    };
    const gradient=ctx.createLinearGradient(0,0,340,256);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,colorMixForShare(color));
    rounded(0,0,340,256,24,gradient);
    rounded(30,34,280,188,12,dark?'#161619':'#fafafa');
    rounded(39,43,50,50,12,dark?'#292124':'#f1e9ed');
    const code=globalThis.iconCodes?.[h.icon];
    ctx.fillStyle=dark?'#f2f2f4':'#18181b';
    ctx.font=code?'27px Lucide':'23px sans-serif';
    ctx.textAlign='center';
    ctx.fillText(code?String.fromCodePoint(code):h.icon||'✦',64,78,40);
    ctx.textAlign='left';ctx.font='bold 17px sans-serif';ctx.fillText(h.name,106,74,showDone?139:188);
    if(showDescription&&h.description){
      ctx.font='10px sans-serif';ctx.fillStyle=dark?'#a2a2ab':'#62626a';
      ctx.fillText(h.description,106,91,showDone?139:188);
    }
    const end=today(),offset=(parse(end).getDay()-weekStart()+7)%7,first=move(end,-(18*7+offset));
    for(let column=0;column<19;column++)for(let row=0;row<7;row++){
      const date=move(first,column*7+row);
      rounded(39+column*13,105+row*13,10,10,3,completed(h,date)?color:dark?'#242124':'#eae7e9');
    }
    if(showDone){
      rounded(251,43,50,50,12,completed(h,end)?color:(dark?'#292124':'#e9e5e8'));
      ctx.fillStyle=completed(h,end)?'#fff':dark?'#aaa':'#555';ctx.textAlign='center';ctx.font='25px sans-serif';
      ctx.fillText(completed(h,end)?'✓':'○',276,77);
    }
    ctx.fillStyle=dark?'#a2a2ab':'#62626a';ctx.textAlign='left';ctx.font='9px monospace';
    ctx.fillText('habitkit.app',39,211);
    if(showSeries){ctx.textAlign='right';ctx.fillText(formatSeries(h,streak(h,end)),300,211);}
    ctx.fillStyle='#fff';ctx.textAlign='right';ctx.font='bold 13px sans-serif';ctx.fillText('HabitKit',319,247);
    const shareImage=()=>shareCanvas(canvas,'HabitKit');
    actions.append(button('Поделиться привычкой',shareImage,'share-2',true));
    body.append(canvas,heading('Внешний вид'));
    const appearance=el('div','hd-card hd-share-appearance');
    const themeRow=el('div','hd-row','Тема');
    themeRow.append(switcher([[false,'Светлая'],[true,'Тёмная']],dark,val=>{dark=val;view.render();}));
    appearance.append(themeRow,heading('Цвет'));
    body.append(appearance);
    const swatches=el('div','hd-swatches');
    for(const shade of ['#fb634c','#fb8620','#ffad16','#ffb300','#9ac719','#4ac155','#2abf72','#25b588','#1eaf9e','#349fa6','#508fb1','#776aaa','#996ba9','#ac64aa','#d75caa','#f56383','#f45e56','#979586','#a59983','#ab9678','#af9474']){
      const swatch=button(shade,()=>{color=shade;view.render();});swatch.style.background=shade;swatch.setAttribute('aria-pressed',String(color===shade));swatches.append(swatch);
    }appearance.append(swatches);
    for(const [label,enabled,set] of [['Показывать индикатор выполнения',showDone,v=>showDone=v],['Показывать описание',showDescription,v=>showDescription=v],['Показывать серию',showSeries,v=>showSeries=v]]){
      const row=el('label','hd-row',label),check=el('input');check.type='checkbox';check.checked=enabled;check.onchange=()=>{set(check.checked);view.render();};row.append(check);appearance.append(row);
    }
    const share=button('Поделиться привычкой',shareImage,'share-2');
    share.className='hd-primary';body.append(share);
  },h.color);
}
function sumSeries(habits,from,to){
  let ok=0, possible=0, total=0;
  for(const h of habits){
    const start=firstDay(h);
    for(const d of days(start>from?start:from,to)){
      const checked=completed(h,d);
      if(due(h,d)||checked){possible++;if(checked)ok++;}
      total+=valueAt(h,d);
    }
  }
  return {ok,possible,total};
}
export function openStats(habits,api){
  const available=habits.filter(h=>!h.archived);
  let selected=available.length===1?String(available[0].id):'', anchor=today();
  layer('Графики и статистика',api,(body,actions,view)=>{
    const choose=el('select','hd-select');choose.setAttribute('aria-label','Выбрать привычку');
    for(const [id,label] of [['','Все привычки'],...available.map(h=>[h.id,h.name])]){
      const opt=id?userText('option','',label):el('option','',label);opt.value=id;choose.append(opt);
    }
    choose.value=selected;choose.onchange=()=>{selected=choose.value;view.render();};
    view.node.classList.add('hd-stats');
    const head=view.node.querySelector('.hd-head');
    head.replaceChildren(choose,button('Готово',pop));head.lastChild.className='hd-done';
    if(!available.length){body.append(el('p','hd-empty','Привычек не найдено'));return;}
    const active=selected?available.filter(h=>String(h.id)===selected):available,single=active.length===1?active[0]:null;
    view.node.style.setProperty('--habit','var(--accent)');
    const d=parse(anchor),start=key(new Date(d.getFullYear(),0,1)),end=key(new Date(d.getFullYear(),11,31));
    const change=n=>{anchor=key(new Date(d.getFullYear()+n,0,1));view.render();};
    const header=el('div','hd-month-head hd-year-nav'),right=button('Следующий год',()=>change(1),'chevron-right',true);
    right.disabled=d.getFullYear()>=new Date().getFullYear();
    header.append(button('Предыдущий год',()=>change(-1),'chevron-left',true),el('strong','',String(d.getFullYear())),right);
    body.append(header,heatmap(active,end>today()?today():end));
    const pastEnd=end>today()?today():end, all=sumSeries(active,start,pastEnd);
    const loggedUnits=new Set();
    if(single)for(const [date,log] of Object.entries(single.logs||{})){
      if(date<start||date>pastEnd||!Number(log.value))continue;
      const rule=rulesAt(single,date);
      if(rule.mode!=='binary')loggedUnits.add(log.unit??rule.unit??'');
    }
    const counted=single && (single.mode!=='binary' || loggedUnits.size>0);
    const mixed=loggedUnits.size>1,unit=!counted||mixed?'':([...loggedUnits][0]??single.unit??'');
    const metrics=el('div','hd-metrics');
    metrics.append(metric('Выполнений',number(all.ok)),metric('Процент выполнения',(all.possible?Math.round(100*all.ok/all.possible):0)+'%'));
    if(counted)metrics.append(metric('Всего записано',number(all.total)+' '+unit));
    body.append(metrics);
    if(mixed){const hint=el('details','hd-card');hint.append(el('summary','','Разные единицы'),el('p','hd-caption','В течение этого периода единицы измерения менялись. Значения складываются так, как были записаны, без пересчёта единиц.'));body.append(hint);}
    const chart=el('div','hd-card'), points=[];
    chart.append(heading(counted?'Записано / Месяц':'Выполнений / Месяц'));
    for(let m=0;m<12;m++){
      const a=key(new Date(d.getFullYear(),m,1)), b=key(new Date(d.getFullYear(),m+1,0)), s=sumSeries(active,a,b>today()?today():b);
      points.push([fmt(a,{month:'short'}),counted?s.total:s.ok]);
    }
    const svgNS='http://www.w3.org/2000/svg', graph=document.createElementNS(svgNS,'svg');
    graph.setAttribute('viewBox','0 0 600 120');graph.setAttribute('preserveAspectRatio','none');
    graph.setAttribute('role','img');graph.setAttribute('aria-label',points.map(p=>p.join(' ')).join(', '));
    const max=Math.max(1,...points.map(p=>p[1]));
    const line=document.createElementNS(svgNS,'polyline');
    line.setAttribute('fill','none');line.setAttribute('stroke','var(--habit)');line.setAttribute('stroke-width','2');
    line.setAttribute('points',points.map((p,i)=>(i*598/(points.length-1)+1)+','+(118-112*p[1]/max)).join(' '));graph.append(line);
    const caps=el('div','hd-line-labels');points.forEach(([label])=>caps.append(el('small','',label)));
    chart.append(graph,caps);chart.classList.add('hd-linechart');body.append(chart);
    const history=active.map(h=>series(h,pastEnd));
    const streakMetrics=el('div','hd-metrics');
    streakMetrics.append(metric('Текущая серия',String(Math.max(0,...history.map(x=>x.current)))),metric('Лучшая серия',String(Math.max(0,...history.map(x=>x.best)))));
    const wrapped=button('HabitKit Wrapped · Обзор вашего года',()=>openWrapped(available,api));
    wrapped.className='hd-wrapped-banner';
    wrapped.replaceChildren(el('strong','','HabitKit Wrapped'),el('small','','Обзор вашего года'));
    body.append(streakMetrics,wrapped);
  });
}
function openWrapped(habits,api){
  const thisYear=new Date().getFullYear(),firstYear=Math.min(thisYear-1,...habits.map(h=>Number(firstDay(h).slice(0,4))));
  let year=thisYear-1,chosen=new Set(habits.map(h=>h.id)),accent='#a04db2',dark=true,ratio='9:16';
  layer('Годовой отчёт',api,(body,_,view)=>{
    const canvas=el('canvas','hd-wrapped'),[w,k]=ratio.split(':').map(Number);
    canvas.width=720;canvas.height=720*k/w;const c=canvas.getContext('2d');
    const active=habits.filter(h=>chosen.has(h.id)), H=canvas.height;
    const grad=c.createLinearGradient(0,0,720,H);
    grad.addColorStop(0,accent);grad.addColorStop(1,'#922c9e');
    c.fillStyle=grad;c.fillRect(0,0,720,H);
    const contentHeight=126+active.length*120;
    const scale=Math.min(1,(H-50)/contentHeight);
    c.save();c.translate((720-666*scale)/2,(H-contentHeight*scale)/2);c.scale(scale,scale);
    const block=(x,y,width,height,radius,color)=>{
      c.fillStyle=color;c.beginPath();c.roundRect(x,y,width,height,radius);c.fill();
    };
    block(0,0,666,contentHeight,10,dark?'#201c18':'#faf8f5');
    const ink=dark?'#f8e5c4':'#322a23';
    c.fillStyle=ink;c.font='bold 30px sans-serif';c.fillText('HabitKit Wrapped',88,48);
    c.fillStyle=accent;c.font='bold 21px sans-serif';c.fillText(year+' In Review',88,77);
    const brand=['#a3cb31','#b78cb6','#57bb8b','#ee6552'];
    for(let i=0;i<49;i++)block(28+(i%7)*7,29+Math.floor(i/7)*7,5.8,5.8,1.3,brand[Math.floor(i/14)]);
    const start=year+'-01-01',offset=(parse(start).getDay()-weekStart()+7)%7;
    active.forEach((h,i)=>{
      const y=125+i*120;
      block(25,y-19,30,30,7,h.color+'30');
      c.fillStyle=h.color;c.font='bold 21px sans-serif';c.fillText(h.name,64,y+4,567);
      const glyph=globalThis.iconCodes?.[h.icon];
      c.font=glyph?'18px Lucide':'16px sans-serif';c.fillText(glyph?String.fromCodePoint(glyph):(h.icon||'✓'),31,y+3,20);
      for(let j=0;j<366;j++){
        const date=move(start,j);if(+date.slice(0,4)!==year)break;
        const col=Math.floor((j+offset)/7),row=(j+offset)%7;
        if(date.endsWith('-01')){c.fillStyle=ink;c.font='bold 8px sans-serif';c.fillText(fmt(date,{month:'short'}),28+col*11.5,y+25);}
        block(28+col*11.5,y+32+row*9.8,9,8,1.5,completed(h,date)?h.color:h.color+'38');
      }
    });
    c.restore();
    body.append(heading(year+' в обзоре'),canvas);
    const form=el('div','hd-wrapped-form'), yearSelect=el('select','hd-select');yearSelect.setAttribute('aria-label','Год');
    for(let y=thisYear;y>=firstYear;y--){const option=el('option','',y);option.value=y;yearSelect.append(option);}yearSelect.value=year;yearSelect.onchange=()=>{year=Number(yearSelect.value);view.render();};
    const aspect=el('select','hd-select');aspect.setAttribute('aria-label','Формат');for(const r of ['1:1','9:16','16:9']){const opt=el('option','',r);aspect.append(opt);}aspect.value=ratio;aspect.onchange=()=>{ratio=aspect.value;view.render();};
    const pick=button('Привычки',()=>layer('Привычки',api,(list)=>{
      for(const h of habits){const row=userText('label','hd-row',h.name),check=el('input');check.type='checkbox';check.checked=chosen.has(h.id);check.onchange=()=>{if(check.checked)chosen.add(h.id);else chosen.delete(h.id);};row.append(check);list.append(row);}
      list.append(button('Готово',pop));
    }),'list-checks');
    const tint=el('label','hd-row','Цвет'),color=el('input');color.type='color';color.value=accent;color.onchange=()=>{accent=color.value;view.render();};tint.append(color);
    form.append(yearSelect,pick,tint,button(dark?'Тёмная':'Светлая',()=>{dark=!dark;view.render();},'contrast'),aspect);
    const share=button('Поделиться',()=>shareCanvas(canvas,'HabitKit-Wrapped-'+year));share.className='hd-primary';body.append(form,share);
  });
}
async function shareCanvas(canvas,name){
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  const file=new File([blob],name+'.png',{type:'image/png'});
  if(navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file],title:name});return;}catch(error){if(error.name==='AbortError')return;}
  }
  const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
