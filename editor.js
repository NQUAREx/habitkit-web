import {translateUI} from './locale.js';
const palette = [
  ['Красный','#ff5f4d'],['Оранжевый','#ff8425'],['Янтарный','#ffad12'],['Жёлтый','#ffba00'],['Лайм','#a4cd24'],['Зелёный','#49c657'],['Изумрудный','#30b96a'],
  ['Сине-зелёный','#28bb84'],['Бирюзовый','#1bb9a3'],['Небесный','#34a5ae'],['Синий','#6093a9'],['Индиго','#817ca8'],['Фиолетовый','#a778a6'],['Пурпурный','#be74a7'],
  ['Фуксия','#e56aad'],['Розовый','#f86178'],['Роза','#ff6359'],['Шиферный','#94927f'],['Серый','#9d927a'],['Нейтральный','#a69471'],['Камень','#ac916d']
];
const repeats = {daily:'Каждый день', weekdays:'В определённые дни', weekly:'Несколько раз в неделю', monthly:'Несколько раз в месяц', interval:'Раз в несколько дней'};
const kindLabels = {build:'Создать',quit:'Бросить'};
const modeLabels = {binary:'Да / Нет',count:'Счётчик',measure:'Измерение'};
const modeHints = {
  build:{binary:'Отмечайте день — сделано или не сделано',count:'Считайте до дневной цели — стаканы, подходы, страницы',measure:'Записывайте количество с единицей — 2 л воды, 7,5 км'},
  quit:{binary:'День считается чистым, пока вы не отметите срыв',count:'Считай срывы и оставайся ниже дневного лимита',measure:'Записывай количество и оставайся ниже дневного лимита'}
};
const labels = {main:'Новая привычка',repeat:'Цель и серия',icon:'Изменить значок',reminders:'Напоминание',time:'Напоминание',categories:'Категории',category:'Создать категорию'};
const week = [[1,'Пн'],[2,'Вт'],[3,'Ср'],[4,'Чт'],[5,'Пт'],[6,'Сб'],[0,'Вс']];
const allDays = week.map(([id]) => id);
const groups = {
  'Еда и напитки':'apple banana beef beer cake candy carrot cherry citrus coffee cookie cooking-pot croissant cup-soda dessert donut egg fish grape ice-cream-cone leaf milk pizza popcorn salad sandwich soup utensils vegan wine',
  'Спорт':'activity award bike biceps-flexed circle-dot dumbbell flag flame footprint footprints goal heart-pulse medal mountain mountain-snow person-standing scale shield trophy volleyball waves zap',
  'Финансы':'banknote briefcase calculator chart-column coins credit-card diamond gift hand-coins landmark piggy-bank receipt shopping-bag shopping-cart tag trending-up wallet',
  'Искусство':'aperture brush camera clapperboard drums film guitar headphones image keyboard lamp mic music paint-bucket paintbrush palette pen-tool pencil piano scissors sparkles video',
  'Деятельность':'alarm-clock armchair backpack bath bed book book-open bookmark brain calendar check circle-check clock code compass computer contact droplet flask-conical flower flower-2 gamepad-2 glasses globe graduation-cap hammer hand heart heart-handshake house laptop library lightbulb list map message-circle moon notebook notebook-pen phone pill plug puzzle rocket ruler school scissors shirt smartphone smile sprout star stethoscope sun target tent timer trees umbrella users washing-machine watch wind wrench',
  'Разное':'airplay anchor archive bell bird bolt box bus cat circle cloud compass crown dog feather fire-extinguisher fish folder key layers link lock magnet map-pin orbit package paw-print plane power radio rainbow route sailboat send shield-check snowflake sparkle square star sunrise sunset train tree-pine truck umbrella waves wheat wrench'
};
const namesForIcons = Object.fromEntries(Object.entries(groups).map(([label,names])=>[label,names.split(' ')]));
const basicCategories = {'Здоровье':'heart','Фитнес':'dumbbell','Работа':'briefcase','Финансы':'wallet','Личное':'user','Обучение':'book-open'};
const esc = value => String(value??'').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const glyph = (name,size=20) => /^[a-z][a-z0-9-]*$/.test(name) ? window.icon(name,size) : '<span class="he-emoji">'+esc(name)+'</span>';
const label = value => '<span class="he-label">'+esc(value)+'</span>';
const cmd = (action,value='') => 'type="button" data-cmd="'+esc(action)+'" data-val="'+esc(value)+'"';
const row = (name,action,value='',trailing='') => '<button class="he-row" '+cmd(action,value)+'>'+esc(name)+'<span class="he-tail">'+trailing+'</span></button>';
const options = (items, selected, action) => '<div class="he-segment">'+Object.entries(items).map(([value,title])=>'<button '+cmd(action,value)+' aria-pressed="'+(selected===value)+'">'+esc(title)+'</button>').join('')+'</div>';
const days = (values,action) => '<div class="he-daylist">'+week.map(([value,title])=>'<button '+cmd(action,value)+' aria-pressed="'+values.includes(value)+'">'+title+'</button>').join('')+'</div>';
const caption = value => '<p class="he-caption">'+esc(value)+'</p>';
const dateKey = () => new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const defaultRepeat = () => ({type:'daily',days:[...allDays],goal:1,streakUnit:'days',fill:false});
const clone = obj => JSON.parse(JSON.stringify(obj));
const toggle = (list,item) => list.includes(item)?list.filter(v=>v!==item):[...list,item];
const readCategories = () => {try{return {...basicCategories,...JSON.parse(localStorage.getItem('habitkit.categories')||'{}')}}catch{return {...basicCategories}}};
let emojiCatalog;
async function getEmojis(){
  if(!emojiCatalog) emojiCatalog=fetch(new URL('./emoji.json',import.meta.url)).then(r=>r.json()).catch(()=>{emojiCatalog=null;return [['😀','grinning face'],['⭐','star'],['❤️','heart'],['🎯','target'],['📚','books']]});
  return emojiCatalog;
}
export function editHabit(habit,onSave,onClose){
  const original = habit ? clone(habit) : null;
  const data = {id:crypto.randomUUID(),name:'',description:'',color:palette[0][1],icon:'activity',kind:'build',mode:'binary',target:1,unit:'',step:1,onTap:'incremental',reminders:[],categories:[],start:dateKey(),logs:{},...original};
  data.repeat={...defaultRepeat(),...data.repeat};
  data.reminders=data.reminders.map(r=>typeof r==='string'?{time:r,days:[...allDays]}:{days:[...allDays],...r});
  const initial=JSON.stringify(data);
  const overlay=document.createElement('section');
  overlay.className='he-shade';
  overlay.setAttribute('aria-label',habit?'Редактировать привычку':'Новая привычка');
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.innerHTML='<div class="he-sheet"><div class="he-handle"></div><div class="he-head"></div><div class="he-body"></div><div class="he-foot"></div></div>';
  const lastFocus=document.activeElement;
  document.body.append(overlay);
  const body=overlay.querySelector('.he-body'),head=overlay.querySelector('.he-head'),foot=overlay.querySelector('.he-foot');
  let page='main', parents=[], iconTab='icons', query='',iconTarget='habit', remindersIndex=-1, reminderDraft, categoryDraft, catalog=readCategories(),emojiEntries=[];
  let alert=null;
  const valid=()=>data.name.trim() && (data.mode==='binary'||Number.isFinite(Number(data.target))&&Number(data.target)>0) && (data.repeat.type!=='weekdays'||data.repeat.days.length);
  function dismiss(){
    document.removeEventListener('keydown',keyDown,true);
    if(window.habitEditorBack===back)delete window.habitEditorBack;
    overlay.remove(); lastFocus?.focus?.({preventScroll:true});
  }
  function save(){
    if(!valid())return;
    data.name=data.name.trim();data.target=Number(data.target)||1;
    dismiss();onSave(data);
  }
  function cancel(){dismiss();onClose?.()}
  function confirmExit(){
    if(initial===JSON.stringify(data)){cancel();return}
    showAlert('Сохранить изменения?','Твои изменения не сохранены.',[['Сохранить',save,!valid()],['Не сохранять',cancel],['Отменить',closeAlert]]);
  }
  function showAlert(title,message,choices){
    closeAlert();alert=document.createElement('div');alert.className='he-alert-shade';
    const panel=document.createElement('div');panel.className='he-alert';
    panel.innerHTML='<h3>'+esc(title)+'</h3><p class="he-help">'+esc(message)+'</p>';
    for(const [title,action,disabled] of choices){const b=document.createElement('button');b.type='button';b.className='he-row';b.textContent=title;b.disabled=!!disabled;b.onclick=action;panel.append(b)}
    alert.append(panel);overlay.append(alert);translateUI(panel);
  }
  function closeAlert(){alert?.remove();alert=null}
  function back(){
    if(alert){closeAlert();return true}
    if(page==='main'){confirmExit();return true}
    const parent=parents.pop();page=parent.page;render(parent.scroll);return true;
  }
  function keyDown(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();back()}}
  document.addEventListener('keydown',keyDown,true);window.habitEditorBack=back;
  function open(next){parents.push({page,scroll:body.scrollTop});page=next;render(0)}
  function field(title,key,value,type='text',extra=''){
    return '<label class="he-field">'+label(title)+'<input class="he-input" type="'+type+'" data-field="'+key+'" value="'+esc(value)+'" '+extra+'></label>';
  }
  function repeatDescription(){
    const r=data.repeat;
    if(r.type==='weekly')return r.goal+'× в неделю';
    if(r.type==='monthly')return r.goal+'× в месяц';
    if(r.type==='interval')return 'Раз в '+r.goal+' дн.';
    if(r.type==='weekdays')return week.filter(([id])=>r.days.includes(id)).map(([,d])=>d).join(', ');
    return repeats.daily;
  }
  function main(){
    const backdrop=Object.values(namesForIcons).flat().slice(0,90).map(v=>glyph(v,18)).join('');
    const pattern='<div class="he-pattern" aria-hidden="true">'+backdrop+'</div>';
    const miniweek='<span class="he-miniweek">'+week.map(([n])=>'<i class="'+(data.repeat.type!=='weekdays'||data.repeat.days.includes(n)?'on':'')+'"></i>').join('')+'</span>';
    return '<div class="he-hero">'+pattern+'<button class="he-icon-main" aria-label="Изменить значок" '+cmd('icons','habit')+'>'+glyph(data.icon,47)+'<span class="he-edit-mark">'+glyph('pencil',14)+'</span></button><button class="he-icon-caption" '+cmd('icons','habit')+'>Изменить значок</button></div>'+
      field('Название','name',data.name)+field('Описание','description',data.description)+label('Цвет')+
      '<div class="he-colors">'+palette.map(([name,c])=>'<button '+cmd('color',c)+' style="--swatch:'+c+'" aria-label="'+name+'" aria-pressed="'+(data.color===c)+'"></button>').join('')+'</div>'+
      label('Тип привычки')+options(kindLabels,data.kind,'kind')+caption(data.kind==='quit'?'По умолчанию выполнено — отмечайте только дни, когда был срыв. Ваша серия считает дни подряд без срывов.':'Отмечайте каждый день, когда вы её выполняете.')+
      label('Повтор')+row(repeatDescription(),'open','repeat',miniweek+glyph('chevron-right',16))+
      label('Учёт')+options(modeLabels,data.mode,'mode')+caption(modeHints[data.kind][data.mode])+trackingFields()+
      label('Напоминание')+row(data.reminders.length?data.reminders.map(r=>r.time).join(', '):'Нет напоминаний','open','reminders',glyph('chevron-right',16))+
      label('Категории')+row(data.categories.length?data.categories.join(', '):'Категории','open','categories',glyph('chevron-right',16));
  }
  function trackingFields(){
    if(data.mode==='binary')return '';
    const quit=data.kind==='quit';
    return (data.mode==='measure'?field('Единица','unit',data.unit,'text','placeholder="км, страницы, минуты…"'):'')+
      field(quit?'Оставайся ниже':'Дневная цель','target',data.target,'number','inputmode="decimal" min="0.000001" step="'+(data.mode==='measure'?'any':'1')+'"')+
      caption(quit?'День остаётся чистым, пока вы держитесь ниже этого количества':'Квадрат будет полностью заполнен при достижении этого числа')+
      (data.mode==='count'?label('При нажатии')+options({incremental:'Добавить 1',manual:'Ввести итог'},data.onTap,'onTap')+caption(data.onTap==='manual'?'Открывает редактор для ввода итога за день.':'Добавляет единицу. При достижении '+(quit?'лимита':'цели')+' открывает редактор.'):'');
  }
  function repeatPage(){
    const r=data.repeat, period=r.type==='monthly'?'месяц':'неделя', limit=r.type==='weekly'?7:31;
    const step='<div class="he-inner"><div class="he-step"><button '+cmd('goal',-1)+' aria-label="Уменьшить" '+(r.goal<=1?'disabled':'')+'>−</button><b>'+r.goal+' / '+(r.type==='interval'?'дни':period)+'</b><button '+cmd('goal',1)+' aria-label="Увеличить" '+(r.goal>=limit?'disabled':'')+'>+</button></div></div>';
    let html=label('Повтор')+'<div class="he-group">'+Object.entries(repeats).map(([key,name])=>row(name,'repeat',key,key===r.type?glyph('check',20):'')+(key===r.type&&['weekly','monthly','interval'].includes(key)?step:'')).join('')+'</div>';
    if(r.type==='weekdays')html+=label('Какие дни')+days(r.days,'repeatDay')+'<div class="he-presets"><button '+cmd('preset','work')+'>Будни</button><button '+cmd('preset','weekend')+'>Выходные</button></div><p class="he-help">Серия считает выбранные дни подряд. Остальные дни свободны. В остальные дни напоминания автоматически отключены.</p>';
    if(r.type==='weekly'||r.type==='monthly'){
      const monthly=r.type==='monthly', countUnit=monthly?'months':'weeks';
      html+=label('Единица серии')+options({days:'Дни',[countUnit]:monthly?'Месяцы':'Недели'},r.streakUnit,'streakUnit')+
        caption(r.streakUnit==='days'?'Каждый день выполнения засчитывается в серию, если достигнута цель на '+(monthly?'месяц':'неделю')+' ('+r.goal+').':(monthly?'Каждый месяц':'Каждая неделя')+' с достигнутой целью добавляет единицу к серии.')+
        fillSwitch(monthly?'Заполнять выполненный месяц':'Заполнять выполненную неделю','Когда вы набираете '+r.goal+', остальные дни получают маленькую отметку.');
    }
    if(r.type==='interval')html+=label('Как считается')+'<p class="he-help">Отмечайте хотя бы раз в '+r.goal+' дн. В дни, которые можно пропустить, напоминаний нет.</p>'+fillSwitch('Заполнять дни между отметками','Дни, которые можно пропустить, получают маленький квадрат вместо точки.');
    return html;
  }
  function fillSwitch(title,desc){return '<label class="he-switch"><span><b>'+esc(title)+'</b><br><span class="he-help">'+esc(desc)+'</span></span><input type="checkbox" data-field="fill" '+(data.repeat.fill?'checked':'')+'></label>'}
  let limit=96;
  function iconResults(){
    const current=iconTarget==='habit'?data.icon:categoryDraft.icon;
    const search=query.trim().toLowerCase();
    const available=Object.keys(window.iconCodes||{});
    const wrap=(name,desc)=>'<button '+cmd('pickIcon',name)+' aria-label="'+esc(desc)+'" title="'+esc(desc)+'" aria-pressed="'+(current===name)+'">'+glyph(name,24)+'</button>';
    if(iconTab==='emoji'||search){
      const choices=iconTab==='emoji'?emojiEntries:(available.length?available:Object.values(namesForIcons).flat()).map(name=>[name,name]);
      const matches=choices.filter(([name,desc])=>String(desc).toLowerCase().includes(search)||name.includes(search));
      return matches.length?'<div class="he-picks">'+matches.slice(0,limit).map(([n,d])=>wrap(n,d)).join('')+'</div>'+(matches.length>limit?row('Больше','more'):''):'<div class="he-empty"><strong>'+ (iconTab==='emoji'?'Эмодзи не найдены':'Значки не найдены')+'</strong>Попробуйте другой поисковый запрос</div>';
    }
    const sections=Object.entries(namesForIcons).map(([title,names])=>label(title)+'<div class="he-picks">'+names.filter(name=>!available.length||available.includes(name)).map(name=>wrap(name,name)).join('')+'</div>');
    if(available.length)sections.push(label('Больше значков')+'<div class="he-picks">'+available.slice(0,limit).map(name=>wrap(name,name)).join('')+'</div>'+(available.length>limit?row('Больше','more'):''));
    return sections.join('');
  }
  function iconPage(){
    return options({icons:'Значок',emoji:'Эмодзи'},iconTab,'iconTab')+'<input type="search" class="he-picker-search" data-field="search" aria-label="Поиск" placeholder="'+(iconTab==='emoji'?'Поиск на английском (или эмодзи)':'Поиск на английском')+'" value="'+esc(query)+'"><div data-results>'+iconResults()+'</div>';
  }
  function remindersPage(){
    return (data.reminders.length?'<div class="he-group">'+data.reminders.map((r,i)=>row(r.time,'editReminder',i,esc(week.filter(([id])=>r.days.includes(id)).map(([,day])=>day).join(' '))+glyph('chevron-right',16))).join('')+'</div>':'<div class="he-empty">'+glyph('bell',38)+'<strong>Нет напоминаний</strong>Добавьте напоминание к вашей привычке для ежедневных уведомлений.</div>')+
      (data.reminders.length<3?row('Добавить напоминание','editReminder',-1,glyph('plus',18)):'');
  }
  function timePage(){
    return field('Время','time',reminderDraft.time,'time','required')+label('Дни')+days(reminderDraft.days,'reminderDay')+
      '<div class="he-presets"><button '+cmd('reminderPreset','all')+'>Выбрать всё</button><button '+cmd('reminderPreset','none')+'>Убрать всё</button></div>'+
      (data.repeat.type==='weekdays'?row('Использовать дни привычки','reminderPreset','habit'):'')+
      '<p class="he-help">Напоминания повторяются в это время и не приходят, если привычка на сегодня уже выполнена.</p>'+
      (reminderDraft.days.length?row('Добавить в календарь','exportReminder','',glyph('calendar-plus',18)):'')+
      (remindersIndex>=0?row('Удалить напоминание','removeReminder','','<span class="he-danger">'+glyph('trash-2',18)+'</span>'):'');
  }
  function categoryPage(){
    const items={...catalog};
    for(const name of data.categories)items[name]||='tag';
    return '<p class="he-help">Выберите одну или несколько категорий, которые соответствуют вашей привычке</p><div class="he-group">'+
      Object.entries(items).map(([name,ic])=>'<div class="he-category"><button class="he-row" '+cmd('toggleCategory',name)+'>'+glyph(ic,21)+esc(name)+'<span class="he-tail">'+(data.categories.includes(name)?glyph('check',20):'')+'</span></button><button '+cmd('editCategory',name)+' aria-label="Редактировать '+esc(name)+'">'+glyph('pencil',16)+'</button></div>').join('')+
      '</div>'+row('Создать категорию','editCategory','',glyph('plus',18));
  }
  function editCategoryPage(){
    return '<p class="he-help">'+(categoryDraft.original?'Измените существующую категорию, измените имя или значок':'Создайте новую категорию. Выберите значок и имя')+'</p>'+
      field('Название','categoryName',categoryDraft.name,'text','placeholder="Фитнес, Финансы, Личное, ..."')+row('Выбрать значок','icons','category',glyph(categoryDraft.icon,24));
  }
  function render(scroll=body.scrollTop){
    const focusKey=document.activeElement?.dataset?.cmd, focusVal=document.activeElement?.dataset?.val;
    overlay.style.setProperty('--hc',data.color);
    const title=page==='main'&&original?'Редактировать привычку':page==='category'&&categoryDraft?.original?'Редактировать категорию':labels[page];
    head.innerHTML='<button class="he-back" '+cmd('back')+' aria-label="'+(page==='main'?'Закрыть':'Назад')+'">'+glyph(page==='main'?'x':'chevron-left',20)+'</button><span>'+esc(title)+'</span><span></span>';
    body.innerHTML=({main,repeat:repeatPage,icon:iconPage,reminders:remindersPage,time:timePage,categories:categoryPage,category:editCategoryPage})[page]();
    foot.hidden=!['main','time','category'].includes(page);
    foot.innerHTML=foot.hidden?'':'<button class="he-primary" '+cmd('save')+'>Сохранить</button>';
    translateUI(overlay,new Set([data.name,data.description,...Object.keys(catalog).filter(k=>!Object.hasOwn(basicCategories,k))]));
    validate();body.scrollTop=scroll;
    if(focusKey){
      const matches=overlay.querySelectorAll('[data-cmd="'+CSS.escape(focusKey)+'"]');
      [...matches].find(el=>el.dataset.val===focusVal)?.focus({preventScroll:true});
    }
  }
  function validate(){
    const btn=foot.querySelector('button');if(!btn)return;
    if(page==='main')btn.disabled=!valid();
    if(page==='time')btn.disabled=!reminderDraft.time||!reminderDraft.days.length;
    if(page==='category')btn.disabled=!categoryDraft.name.trim()||Object.hasOwn(catalog,categoryDraft.name.trim())&&categoryDraft.name.trim()!==categoryDraft.original;
  }
  function startIcons(target){
    iconTarget=target;query='';iconTab='icons';limit=96;open('icon');
    getEmojis().then(list=>{emojiEntries=list;if(page==='icon'&&iconTab==='emoji')body.querySelector('[data-results]').innerHTML=iconResults()});
  }
  overlay.addEventListener('input',event=>{
    const el=event.target,key=el.dataset.field;
    if(!key)return;
    if(key==='search'){query=el.value;limit=96;body.querySelector('[data-results]').innerHTML=iconResults()}
    else if(key==='time')reminderDraft.time=el.value;
    else if(key==='fill')data.repeat.fill=el.checked;
    else if(key==='categoryName')categoryDraft.name=el.value;
    else data[key]=el.value;
    validate();
  });
  overlay.addEventListener('click',event=>{
    if(event.target===overlay){back();return}
    const hit=event.target.closest('[data-cmd]');if(!hit||alert)return;
    const {cmd:action,val}=hit.dataset;
    switch(action){
      case 'back':back();return;
      case 'open':open(val);return;
      case 'icons':startIcons(val);return;
      case 'save':
        if(page==='time'){
          const saved={...reminderDraft,days:[...reminderDraft.days]};
          if(remindersIndex<0)data.reminders.push(saved);else data.reminders[remindersIndex]=saved;
          back();
        }else if(page==='category'){
          const name=categoryDraft.name.trim();
          if(categoryDraft.original&&name!==categoryDraft.original){delete catalog[categoryDraft.original];data.categories=data.categories.filter(c=>c!==categoryDraft.original)}
          catalog[name]=categoryDraft.icon;
          localStorage.setItem('habitkit.categories',JSON.stringify(catalog));
          if(!data.categories.includes(name))data.categories.push(name);
          back();
        }else save();
        return;
      case 'kind':case 'color':case 'onTap':data[action]=val;break;
      case 'mode':data.mode=val;if(val==='measure')data.onTap='manual';if(val==='count'&&data.target%1)data.target=Math.ceil(data.target);break;
      case 'repeat':
        if(data.repeat.type!==val)data.repeat={...defaultRepeat(),type:val,goal:({weekly:3,monthly:10,interval:2})[val]||1,days:val==='weekdays'?[1,2,3,4,5]:[...allDays]};
        break;
      case 'goal':data.repeat.goal=Math.min(data.repeat.type==='weekly'?7:31,Math.max(1,+data.repeat.goal+Number(val)));break;
      case 'repeatDay':{const next=toggle(data.repeat.days,Number(val));if(next.length)data.repeat.days=next;break}
      case 'preset':data.repeat.days=val==='work'?[1,2,3,4,5]:[0,6];break;
      case 'streakUnit':data.repeat.streakUnit=val;break;
      case 'editReminder':remindersIndex=Number(val);reminderDraft=remindersIndex<0?{time:'09:00',days:[...data.repeat.days]}:clone(data.reminders[remindersIndex]);open('time');return;
      case 'reminderDay':reminderDraft.days=toggle(reminderDraft.days,Number(val));break;
      case 'reminderPreset':reminderDraft.days=val==='all'?[...allDays]:val==='habit'?[...data.repeat.days]:[];break;
      case 'exportReminder':{
        const selected=reminderDraft.days.filter(d=>data.repeat.type!=='weekdays'||data.repeat.days.includes(d));
        if(selected.length)import('./settings.js').then(({exportReminderCalendar})=>exportReminderCalendar({...reminderDraft,days:selected},data.name.trim()||'HabitKit',data.id+'-'+reminderDraft.time));
        else showAlert('Дни вне расписания привычки','В эти дни напоминаний не будет.',[['Закрыть',closeAlert]]);
        return;
      }
      case 'removeReminder':data.reminders.splice(remindersIndex,1);back();return;
      case 'iconTab':iconTab=val;query='';limit=96;break;
      case 'more':limit+=192;body.querySelector('[data-results]').innerHTML=iconResults();return;
      case 'pickIcon':if(iconTarget==='category')categoryDraft.icon=val;else data.icon=val;back();return;
      case 'toggleCategory':data.categories=toggle(data.categories,val);break;
      case 'editCategory':categoryDraft={name:val,original:val,icon:catalog[val]||'tag'};open('category');return;
      default:return;
    }
    render();
  });
  render(0);
  head.querySelector('button').focus({preventScroll:true});
}
