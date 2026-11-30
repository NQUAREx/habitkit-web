import {bindSheetDrag,enterPanel,leavePanel,slideContent,travel} from './motion.js';
import {languageNames,resolveLocale,translateLabel,translateUI} from './locale.js';
import releases from './release-notes.js';

const BACKUPS='habitkit.web-backups.v1';
const categoriesKey='habitkit.categories';
const copy=x=>JSON.parse(JSON.stringify(x));
const isObject=x=>Boolean(x&&typeof x==='object'&&!Array.isArray(x));
const safeDate=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&x>='1900-01-01'&&x<='2200-12-31';
const stamp=()=>new Date().toISOString();
const weekdayNames=['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const weekLabels=['Неделя начинается в воскресенье','Неделя начинается с понедельника','Неделя начинается со вторника','Неделя начинается со среды','Неделя начинается с четверга','Неделя начинается с пятницы','Неделя начинается с субботы'];
const viewNames={cards:'Карточки',compact:'Компактный вид',month:'Вид по месяцам'};
const completedLabels={inline:'Показывать на месте',bottom:'Перемещать вниз',hide:'Скрыть'};
const modes={system:'Системная',light:'Светлая',dark:'Тёмная'};
const defaults={weekStart:1,haptics:true,notes:true,highlightToday:true,theme:'dark',widgetTheme:'system',bottomBar:true,swipeViews:true,showFilter:true,categoryNames:true,completedFilter:true,search:false,dragSort:true,cardsStreak:true,compactStreak:false,monthStreak:true,monthLabels:true,dayLabels:true,cardCategories:true,streak:true,streakGoal:true,completed:'inline',enabledViews:['cards','compact','month'],locale:'ru',dailyBackup:true};
const sections={home:'Настройки',general:'Основные',overview:'Обзор',theme:'Тема',language:'Язык',archive:'Архив привычек',backup:'Копия и восстановление',sort:'Отсортировать привычки',intro:'Показать введение',news:'Показать, что нового',pro:'HabitKit Pro',restore:'Восстановить из копии',week:'Начало недели',reminder:'Ежедневные напоминания о проверке',completed:'Выполненные привычки',confirm:'Восстановить из копии',archiveHabit:'Архив привычек',info:'О приложении'};
const readStored=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
export function applySettings(prefs={}) {
  document.documentElement.dataset.theme=prefs.theme||defaults.theme;
  document.documentElement.lang=resolveLocale(prefs.locale);
  document.documentElement.dir=['ar','he'].includes(document.documentElement.lang)?'rtl':'ltr';
  window.habitWeekStart=prefs.weekStart??1;
}
function snapshot(state) {
  return {format:'habitkit-web',version:1,created:stamp(),data:copy(state),categories:readStored(categoriesKey,{})};
}
function storeSnapshot(state) {
  const copies=readStored(BACKUPS,[]);
  localStorage.setItem(BACKUPS,JSON.stringify([snapshot(state),...copies].slice(0,5)));
}
export function maybeDailyBackup(state) {
  try {
    if(!state.habits.length||state.prefs?.dailyBackup===false)return;
    const newest=readStored(BACKUPS,[])[0];
    if(!newest||new Date(newest.created).toDateString()!==new Date().toDateString())storeSnapshot(state);
  }catch{/* A full browser store must not prevent the app from opening. */}
}
function validateBackup(file) {
  const data=file?.data;
  if(file?.format!=='habitkit-web'||file.version!==1||!isObject(data)||!Array.isArray(data.habits)||!isObject(data.prefs))throw Error('Неподдерживаемый формат копии');
  const ids=new Set();
  for(const h of data.habits){
    if(!isObject(h)||typeof h.id!=='string'||!h.id||ids.has(h.id)||typeof h.name!=='string'||!h.name.trim()||!safeDate(h.start)||!isObject(h.logs))throw Error('Повреждена запись привычки');
    ids.add(h.id);
    if(!/^#[0-9a-f]{6}$/i.test(h.color)||typeof h.icon!=='string'||!['build','quit'].includes(h.kind)||!['binary','count','measure'].includes(h.mode))throw Error('Повреждена запись привычки');
    if(!isObject(h.repeat)||!['daily','weekdays','interval','weekly','monthly'].includes(h.repeat.type)||!Array.isArray(h.repeat.days)||!h.repeat.days.every(d=>Number.isInteger(d)&&d>=0&&d<7))throw Error('Повреждено расписание');
    if(!Array.isArray(h.categories)||!h.categories.every(c=>typeof c==='string')||!Array.isArray(h.reminders))throw Error('Повреждена запись привычки');
    for(const [d,v] of Object.entries(h.logs)){
      if(!safeDate(d)||!isObject(v)||!Number.isFinite(Number(v.value??0))||(v.note!=null&&typeof v.note!=='string'))throw Error('Повреждена история привычки');
    }
  }
  if(data.prefs.enabledViews&&(!Array.isArray(data.prefs.enabledViews)||!data.prefs.enabledViews.length||!data.prefs.enabledViews.every(v=>Object.hasOwn(viewNames,v))))throw Error('Повреждены настройки обзора');
  if(file.categories&&(!isObject(file.categories)||!Object.values(file.categories).every(x=>typeof x==='string')))throw Error('Повреждены категории');
  return file;
}
function download(content,mime,filename) {
  const url=URL.createObjectURL(new Blob([content],{type:mime}));
  const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function exportReminderCalendar(reminder,title='HabitKit',uid='daily'){
  if(!reminder.days?.length||!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.time))return;
  const date=new Date();const [hour,minute]=reminder.time.split(':').map(Number);
  date.setHours(hour,minute,0,0);
  if(date<=new Date())date.setDate(date.getDate()+1);
  while(!reminder.days.includes(date.getDay()))date.setDate(date.getDate()+1);
  const pad=n=>String(n).padStart(2,'0');
  const local=[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('')+'T'+pad(hour)+pad(minute)+'00';
  const clean=x=>String(x).replaceAll('\\','\\\\').replaceAll('\r','').replaceAll('\n','\\n').replaceAll(',','\\,').replaceAll(';','\\;');
  const codes=['SU','MO','TU','WE','TH','FR','SA'];
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HabitKit Web//Reminders//RU','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+clean(uid)+'@habitkit-web','DTSTAMP:'+stamp().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z'),'DTSTART:'+local,'DURATION:PT1M','SUMMARY:'+clean(title),'RRULE:FREQ=WEEKLY;BYDAY='+reminder.days.map(d=>codes[d]).join(','),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:'+clean(reminder.message?.trim()||title),'END:VALARM',...(reminder.message?.trim()?['DESCRIPTION:'+clean(reminder.message.trim())]:[]),'END:VEVENT','END:VCALENDAR',''];
  download(lines.join('\r\n'),'text/calendar;charset=utf-8','habitkit-reminder.ics');
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(name,size=19)=>window.icon?.(name,size)||'';
const icon=(name,size)=>'<span class="hk-symbol" aria-hidden="true">'+ico(name,size)+'</span>';
const group=content=>'<div class="hk-group">'+content+'</div>';
const heading=text=>'<h3>'+esc(text)+'</h3>';
const note=text=>'<p class="hk-section-note">'+esc(text)+'</p>';
const action=(id,value='')=>'data-act="'+esc(id)+'" data-val="'+esc(value)+'"';
function row(title,opt={}){
  const {id,value,sub,symbol,tail,extra,raw}=opt;
  const tag=id?'button':'div';
  return '<'+tag+' class="hk-setting-row '+(extra||'')+'" '+(id?action(id,value):'')+'>'+
    (symbol?icon(symbol):'')+'<span class="hk-copy"'+(raw?' data-user-text':'')+'><strong>'+esc(title)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+
    (tail??(id?icon('chevron-right',16):''))+'</'+tag+'>';
}
const newScreen=(key,symbol,sub)=>row(sections[key],{id:'page',value:key,symbol,sub});
const mainButton=(title,id)=>'<button class="hk-primary" '+action(id)+'>'+esc(title)+'</button>';
const toggle=(title,id,value)=>'<button type="button" class="hk-setting-row" role="switch" aria-checked="'+!!value+'" '+action('switch',id)+'><span class="hk-copy"><strong>'+esc(title)+'</strong></span><span class="hk-track '+(value?'on':'')+'"><span class="hk-track-thumb"></span></span></button>';
const empty=(title,sub,symbol)=>'<div class="hk-setting-empty">'+ico(symbol,42)+'<strong>'+esc(title)+'</strong><span class="hk-muted">'+esc(sub)+'</span></div>';
const selected=()=>'<span class="hk-selected">'+ico('check',20)+'</span>';
const choice=(title,id,value,active)=>row(title,{id,value,tail:active?selected():''});
const intro=[
 ['sprout','Постройте новые привычки','Создавайте привычки и отслеживайте прогресс'],
 ['check','Отмечайте их','Отметьте, когда вы выполнили привычку'],['grid-3x3','Смотрите на общую картину','Визуализируйте завершения в виде крутой сетки'],
 ['flame','Получите мотивацию из серий','Количество серий показывает, насколько вы последовательны'],['bell','Не пропустите выполнение','Получайте уведомления в указанное время'],['palette','Создайте свою панель','Выбирайте разные цвета, иконки и темы'],['calendar-days','Поиск по истории','Посмотрите на прошлые завершения и редактируйте их'],['share-2','Поделитесь прогрессом','Создайте изображение со своей историей выполнения'],['smartphone','На экран «Домой»','Откройте меню «Поделиться» в Safari и выберите «На экран Домой».'],['lock-keyhole','Сохраняйте приватность','Ваши привычки и заметки остаются конфиденциальными']
];
export function openSettings(state,save,close,first='home') {
  document.querySelector('.hk-settings')?.remove();
  const overlay=document.createElement('div');overlay.className='hk-settings';
  overlay.innerHTML='<section class="hk-setting-sheet" role="dialog" aria-modal="true" aria-labelledby="hk-settings-title"><div class="hk-grip"></div><header><button type="button" data-act="back"></button><h2 id="hk-settings-title"></h2></header><div class="hk-scroll"></div></section>';
  const oldFocus=document.activeElement;
  document.body.append(overlay);
  const panel=overlay.querySelector('.hk-setting-sheet');
  const scroller=overlay.querySelector('.hk-scroll'),backBtn=overlay.querySelector('header button');
  const stack=[first],offsets=[];
  let notice='',pending=null,archivedId=null,dragId=null;
  let reminder=copy(state.prefs.reminder||{enabled:false,days:[1,2,3,4,5,6,0],time:'18:00'});
  const pref=k=>state.prefs[k]??defaults[k];
  const persist=()=>{applySettings(state.prefs);save()};
  const push=screen=>{offsets.push(scroller.scrollTop);stack.push(screen);notice='';render(0);slideContent(scroller,1);backBtn.focus({preventScroll:true})};
  function done(){
    leavePanel(overlay,panel);document.removeEventListener('keydown',onKey);if(window.habitKitSettingsBack===back)delete window.habitKitSettingsBack;
    close?.();if(oldFocus?.isConnected)oldFocus.focus({preventScroll:true});
  }
  function back(){
    if(stack.length===1){done();return true}
    stack.pop();notice='';pending=null;render(offsets.pop()||0);slideContent(scroller,-1);return true;
  }
  function onKey(event){
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();back();return}
    if(event.key!=='Tab')return;
    const elements=[...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href]')];
    if(event.shiftKey&&document.activeElement===elements[0]){event.preventDefault();elements.at(-1)?.focus()}
    if(!event.shiftKey&&document.activeElement===elements.at(-1)){event.preventDefault();elements[0]?.focus()}
  }
  document.addEventListener('keydown',onKey);
  window.habitKitSettingsBack=back;
  const screen=()=>stack.at(-1);
  const prefsRows=(pairs)=>pairs.map(([key,label])=>toggle(label,key,pref(key))).join('');
  const pick=(items,act,val)=>group(Object.entries(items).map(([key,label])=>choice(label,act,key,val===key)).join(''));
  function home(){
    return '<section class="hk-pro-card"><div><img src="./assets/icon-192.png" alt=""><span><strong>Habit<span class="hk-pro-mark">Kit</span> Pro</strong><small>Неограниченное количество привычек</small></span></div>'+
      '<button type="button" '+action('page','pro')+'>Подробнее о HabitKit Pro</button></section>'+
      heading('Приложение')+group(newScreen('general','settings-2')+newScreen('overview','layout-dashboard')+newScreen('reminder','bell')+newScreen('theme','sun-moon')+newScreen('language','languages')+newScreen('archive','archive')+newScreen('backup','database-backup')+newScreen('sort','list-ordered'))+
      heading('HabitKit')+group(newScreen('intro','hand')+newScreen('news','sparkles')+row('Обратная связь',{id:'link',value:'feedback',symbol:'message-square'}))+
      heading('Информация')+group(row('Сайт',{id:'link',value:'website',symbol:'globe'})+row('Политика конфиденциальности',{id:'privacy',symbol:'shield-check'})+newScreen('info','info'));
  }
  function general(){
    return group(row(weekLabels[pref('weekStart')],{id:'page',value:'week',symbol:'calendar-days'})+prefsRows([['highlightToday','Подсвечивать текущий день'],['haptics','Тактильный отклик'],['notes','Заметки']]))+
      heading('Виджеты главного экрана')+group(row('На экран «Домой»',{sub:'В Safari нажмите «Поделиться», затем «На экран Домой».',symbol:'smartphone'}));
  }
  function overview(){
    const compactDays=pref('compactDays')||5;
    return heading('Режимы просмотра панели')+group(prefsRows([['bottomBar','Показать нижнюю панель'],['swipeViews','Переключать режимы просмотра свайпом'],['showFilter','Показать фильтр'],['categoryNames','Показать названия категорий'],['completedFilter','Показать фильтр выполненных привычек'],['search','Показать кнопку поиска']])+row('Выполненные привычки',{id:'page',value:'completed',sub:completedLabels[pref('completed')]})+prefsRows([['dragSort','Перетаскивание для сортировки']]))+
      heading('Показывать длину серии')+group(prefsRows([['cardsStreak','Карточки'],['compactStreak','Компактный вид'],['monthStreak','Вид по месяцам']]))+
      heading('Настройка панели')+group(prefsRows([['streakGoal','Показывать цель серии'],['monthLabels','Показывать метки месяцев'],['dayLabels','Показывать метки дней'],['cardCategories','Показывать категории']]))+
      heading('Компактный список')+group(row('Отображаемые дни')+'<div class="hk-week">'+Array.from({length:7},(_,i)=>'<button '+action('compactDays',i+1)+' aria-pressed="'+(compactDays===i+1)+'">'+(i+1)+'</button>').join('')+'</div>'+row('Названия привычек')+'<div class="hk-week">'+['Скрыто','Видимо'].map((v,i)=>'<button '+action('compactNames',i)+' aria-pressed="'+((pref('compactNames')!==false)===!!i)+'">'+v+'</button>').join('')+'</div>');
  }
  function rem(){
    return note('Настройте ежедневное уведомление, чтобы напоминать о выполнении привычек.')+
      group(toggle('Включить ежедневные напоминания о проверке','draftReminder',reminder.enabled)+'<div class="hk-week">'+[1,2,3,4,5,6,0].map(d=>'<button '+action('day',d)+' aria-pressed="'+reminder.days.includes(d)+'">'+esc(new Intl.DateTimeFormat(document.documentElement.lang,{weekday:'short'}).format(new Date(2023,0,1+d)))+'</button>').join('')+'</div><label class="hk-setting-row"><span class="hk-copy">Время</span><input type="time" aria-label="Время" value="'+esc(reminder.time)+'"></label>'+
        '<label class="hk-setting-row hk-reminder-field"><span>Заголовок</span><input type="text" data-reminder="title" value="'+esc(reminder.title||'')+'"></label>'+
        '<label class="hk-setting-row hk-reminder-field"><span>Сообщение</span><textarea data-reminder="message" rows="2">'+esc(reminder.message||'')+'</textarea></label>')+
      mainButton('Сохранить','saveReminder')+group(row('Добавить в календарь',{id:'calendar',symbol:'calendar-plus',sub:'Скачайте событие с напоминанием для выбранных дней.'}))+note('Чтобы получать напоминания при закрытом приложении, импортируйте событие в календарь устройства.');
  }
  function backup(){
    return heading('Сохраните копию привычек')+group(toggle('Ежедневная копия','dailyBackup',pref('dailyBackup'))+row('Создать копию сейчас',{id:'backup',symbol:'database-backup'}))+
      note('HabitKit хранит до пяти последних копий в этом браузере.')+heading('Восстановление')+group(newScreen('restore','history','С этого устройства или из файла'))+
      heading('Своя копия')+group(row('Экспортировать копию',{id:'export',sub:'Сохраните файл, где вам удобно',symbol:'download'}));
  }
  function restore(){
    const files=readStored(BACKUPS,[]);
    return note('Восстановление заменит то, что сейчас есть в HabitKit. Сначала сохраним копию текущих привычек на этом устройстве.')+heading('На этом телефоне')+
      group(files.length?files.map((f,i)=>row(new Date(f.created).toLocaleString(document.documentElement.lang),{id:'local',value:i,symbol:'history',sub:f.data.habits.length+' · '+translateLabel('Привычки')})).join(''):row('Резервных копий пока нет.'))+
      heading('Из файла')+group(row('Выбрать файл',{id:'file',sub:'Копия, которую вы экспортировали или сохранили сами',symbol:'file-up'}))+'<input aria-label="Выбрать файл" type="file" hidden>';
  }
  function archive(){
    const habits=state.habits.filter(h=>h.archived);
    return habits.length?group(habits.map(h=>row(h.name,{raw:true,id:'archived',value:h.id,symbol:'archive'})).join(''))+note('Восстановленные привычки возвращаются со всей историей.'):empty('Архив пуст','Вам надо добавить в архив хотя бы одну привычку чтобы что-то здесь сделать','archive');
  }
  function sort(){
    const habits=state.habits.filter(h=>!h.archived);
    return habits.length?note('Перетащите для сортировки привычек')+group(habits.map((h,i)=>'<div class="hk-setting-row" draggable="true" data-drag="'+esc(h.id)+'">'+icon('grip-vertical')+'<span class="hk-copy" data-user-text><strong>'+esc(h.name)+'</strong></span><span class="hk-tools"><button aria-label="Переместить вверх" '+action('up',h.id)+(i===0?' disabled':'')+'>'+ico('chevron-up')+'</button><button aria-label="Переместить вниз" '+action('down',h.id)+(i===habits.length-1?' disabled':'')+'>'+ico('chevron-down')+'</button></span></div>').join('')):empty('Привычек не найдено','Вам надо создать хотя бы одну привычку чтобы что-то здесь сделать','list-ordered');
  }
  function render(top=scroller.scrollTop){
    let html='';
    switch(screen()){
      case 'home':html=home();break;
      case 'general':html=general();break;
      case 'week':html=note('Выберите день, с которого начинается неделя')+group(weekdayNames.map((d,i)=>choice(new Intl.DateTimeFormat(document.documentElement.lang,{weekday:'long'}).format(new Date(2023,0,1+i)),'week',i,i===pref('weekStart'))).join(''));break;
      case 'overview':html=overview();break;
      case 'completed':html=pick(completedLabels,'completed',pref('completed'));break;
      case 'theme':html=heading('Режим')+pick(modes,'theme',pref('theme'));break;
      case 'language':html=pick(languageNames,'locale',pref('locale'));break;
      case 'reminder':html=rem();break;
      case 'backup':html=backup();break;
      case 'restore':html=restore();break;
      case 'confirm':html=note('Данные из файла заменят текущие привычки и историю. Резервная копия текущих привычек останется на этом устройстве.')+group(row('Привычки',{tail:String(pending?.data.habits.length??0)}))+mainButton('Восстановить','applyBackup');break;
      case 'archive':html=archive();break;
      case 'archiveHabit':{const h=state.habits.find(h=>h.id===archivedId);html=group(row(h?.name,{raw:true,symbol:'archive'})+row('Восстановить',{id:'unarchive',symbol:'archive-restore'})+row('Удалить навсегда',{id:'delete',symbol:'trash-2'}));break}
      case 'sort':html=sort();break;
      case 'intro':html='<div class="hk-hero"><h2>'+esc(translateLabel('Добро пожаловать в'))+'<br>Habit<span>Kit</span></h2></div><div class="hk-intro-grid">'+intro.map(([symbol,title,sub])=>row(title,{symbol,sub})).join('')+'</div>'+mainButton('Продолжить','back');break;
      case 'news':html='<img class="hk-release-banner" src="./assets/release-1-19.webp" alt="">'+Object.entries(releases).map(([v,items])=>heading(v)+group((v==='1.19'?items.slice(0,3):items).map(([title,sub])=>row(title,{sub,symbol:'sparkles'})).join(''))).join('')+mainButton('Продолжить','back');break;
      case 'pro':html='<div class="hk-hero">'+ico('sparkles',48)+'<h2>HabitKit Pro</h2></div>'+group(row('Веб-версия',{sub:'Возможности трекера доступны без подписки.'}))+mainButton('Готово','back');break;
      case 'info':html='<div class="hk-hero">'+ico('grid-3x3',48)+'<h2>HabitKit</h2></div>'+group(row('GitHub Pages',{sub:'Данные хранятся в браузере на этом устройстве.'})+row('Исходный код',{id:'link',value:'repo',symbol:'github'}));break;
      case 'privacy':html=note('Привычки, заметки и настройки сохраняются в хранилище браузера на этом устройстве. Файл резервной копии содержит эти данные. Статические файлы приложения загружаются с GitHub Pages.')+group(row('GitHub Privacy Statement',{id:'link',value:'policy',symbol:'external-link'}));break;
    }
    overlay.dataset.page=screen();
    const backLabel=stack.length===1?'Закрыть':'Назад';
    backBtn.innerHTML=ico(stack.length===1?'x':'chevron-left',22);backBtn.setAttribute('aria-label',translateLabel(backLabel));
    overlay.querySelector('h2').textContent=translateLabel(sections[screen()]||'Политика конфиденциальности');
    scroller.innerHTML=(notice?'<div class="hk-notice" role="status">'+esc(notice)+'</div>':'')+html;
    translateUI(scroller);
    scroller.scrollTop=top;
  }
  function reorder(from,to) {
    const active=state.habits.filter(h=>!h.archived),a=active.findIndex(h=>h.id===from),b=active.findIndex(h=>h.id===to);
    if(a<0||b<0||a===b)return;
    active.splice(b,0,active.splice(a,1)[0]);
    let n=0;state.habits=state.habits.map(h=>h.archived?h:active[n++]);
    persist();render();
  }
  scroller.addEventListener('dragstart',e=>{dragId=e.target.closest('[data-drag]')?.dataset.drag;if(dragId)e.dataTransfer?.setData('text/plain',dragId)});
  scroller.addEventListener('dragover',e=>{if(dragId)e.preventDefault()});
  scroller.addEventListener('drop',e=>{e.preventDefault();const dest=e.target.closest('[data-drag]')?.dataset.drag;if(dragId&&dest)reorder(dragId,dest);dragId=null});
  scroller.addEventListener('dragend',()=>{dragId=null});
  scroller.addEventListener('input',e=>{
    if(e.target.type==='time')reminder.time=e.target.value;
    if(e.target.dataset.reminder)reminder[e.target.dataset.reminder]=e.target.value;
  });
  scroller.addEventListener('change',async e=>{
    if(e.target.type!=='file'||!e.target.files.length)return;
    try {
      const file=e.target.files[0];
      const parsed=JSON.parse(await file.text());
      if(!overlay.isConnected)return;
      pending=validateBackup(parsed.formatVersion?fromAndroid(parsed,state.prefs):parsed);push('confirm');
    }catch(err){notice='Не удалось импортировать. Существующие данные не были изменены. '+err.message;render(0)}
  });
  overlay.addEventListener('click',e=>{
    if(e.target===overlay){back();return}
    const button=e.target.closest('button[data-act]');if(!button)return;
    const {act:id,val}=button.dataset;
    try{
      switch(id){
        case 'back':back();return;
        case 'page':push(val);return;
        case 'switch':if(val==='draftReminder'){reminder.enabled=!reminder.enabled}else{state.prefs[val]=!pref(val);persist()}break;
        case 'week':state.prefs.weekStart=Number(val);persist();back();return;
        case 'completed':state.prefs.completed=val;persist();back();return;
        case 'compactDays':state.prefs.compactDays=Number(val);persist();break;
        case 'compactNames':state.prefs.compactNames=val==='1';persist();break;
        case 'view':{
          const list=pref('enabledViews'),next=list.includes(val)?list.filter(v=>v!==val):[...list,val];
          if(!next.length){notice='Оставьте хотя бы один режим просмотра.';break}
          state.prefs.enabledViews=next;if(!next.includes(state.prefs.view||'cards'))state.prefs.view=next[0];persist();break;
        }
        case 'theme':case 'locale':state.prefs[id]=val;persist();break;
        case 'day':{const d=Number(val);reminder.days=reminder.days.includes(d)?reminder.days.filter(n=>n!==d):[...reminder.days,d];break}
        case 'calendar':case 'saveReminder':
          if((id==='calendar'||reminder.enabled)&&(!reminder.days.length||!reminder.time)){notice='Выберите дни и время.';break}
          if(id==='calendar'){exportReminderCalendar(reminder,reminder.title?.trim()||'HabitKit');return}
          state.prefs.reminder=copy(reminder);persist();back();return;
        case 'backup':storeSnapshot(state);notice='Копия сохранена на этом устройстве.';break;
        case 'export':download(JSON.stringify(snapshot(state),null,2),'application/json','habitkit-web-'+stamp().slice(0,10)+'.json');return;
        case 'local':pending=validateBackup(readStored(BACKUPS,[])[Number(val)]);push('confirm');return;
        case 'file':scroller.querySelector('input[type=file]').click();return;
        case 'applyBackup':{
          if(!pending)return;
          const file=pending,old=snapshot(state);
          storeSnapshot(state);
          try{
            localStorage.setItem(categoriesKey,JSON.stringify(file.categories||{}));
            state.habits=copy(file.data.habits);state.prefs=copy(file.data.prefs);
            applySettings(state.prefs);if(save()===false)throw Error('Не удалось сохранить данные');
          }catch(err){
            state.habits=old.data.habits;state.prefs=old.data.prefs;localStorage.setItem(categoriesKey,JSON.stringify(old.categories));applySettings(state.prefs);throw err;
          }
          back();notice='Импорт прошёл успешно';break;
        }
        case 'archived':archivedId=val;push('archiveHabit');return;
        case 'unarchive':{const h=state.habits.find(h=>h.id===archivedId);if(h)h.archived=false;persist();back();return}
        case 'delete':if(window.confirm(translateLabel('Вы действительно хотите удалить привычку навсегда?'))){state.habits=state.habits.filter(h=>h.id!==archivedId);persist();back();return}return;
        case 'up':case 'down':{const list=state.habits.filter(h=>!h.archived),i=list.findIndex(h=>h.id===val),other=list[i+(id==='up'?-1:1)];if(other)reorder(val,other.id);return}
        case 'link':{const urls={feedback:'https://github.com/NQUAREx/habitkit-web/issues',website:'https://www.habitkit.app/',repo:'https://github.com/NQUAREx/habitkit-web',policy:'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement'};if(urls[val])window.open(urls[val],'_blank','noopener,noreferrer');return}
        case 'privacy':push('privacy');return;
      }
    }catch(err){notice=err.message||'Не удалось выполнить действие'}
    render();
    if(id==='switch'){
      const track=scroller.querySelector('[data-act="switch"][data-val="'+CSS.escape(val)+'"] .hk-track');
      const checked=track?.classList.contains('on');
      if(track)travel(track.firstElementChild,{transform:`translateX(${checked?0:20}px)`},
        {transform:`translateX(${checked?20:0}px)`},220);
    }
  });
  render(0);backBtn.focus({preventScroll:true});
  bindSheetDrag(overlay.querySelector('.hk-grip'),panel,done);enterPanel(panel);
  return done;
}
export function openIntroduction(state,save,close){return openSettings(state,save,close,'intro')}

const colorNames=['red','orange','amber','yellow','lime','green','emerald','teal','cyan','sky','blue','indigo','violet','purple','fuchsia','pink','rose','slate','gray','neutral','stone'];
const colors=['#f87171','#fb923c','#fbbf24','#facc15','#a3e635','#4ade80','#34d399','#2dd4bf','#22d3ee','#38bdf8','#60a5fa','#818cf8','#a78bfa','#c084fc','#e879f9','#f472b6','#fb7185','#94a3b8','#9ca3af','#a3a3a3','#a8a29e'];
function localDate(value,offset=0){
  if(typeof value!=='string')throw Error('Некорректная дата');
  if(safeDate(value))return value;
  const n=Date.parse(value);
  if(!Number.isFinite(n)||!Number.isFinite(offset))throw Error('Некорректная дата');
  return new Date(n+offset*60000).toISOString().slice(0,10);
}
export function fromAndroid(source,prefs={}){
  if(source.formatVersion!==2||!['habits','completions','intervals','categories','categoryMappings','reminders'].every(k=>Array.isArray(source[k])))throw Error('Неподдерживаемый формат HabitKit');
  const cats=new Map(source.categories.map(c=>[c.id,c]));
  const kinds={binary:'binary',count:'count',counter:'count',measure:'measure',measurement:'measure'};
  const types={day:'daily',week:'weekly',month:'monthly',weekdays:'weekdays',everyNDays:'interval'};
  const habits=source.habits.slice().sort((a,b)=>a.orderIndex-b.orderIndex).map(h=>{
    const intervals=source.intervals.filter(i=>i.habitId===h.id).sort((a,b)=>String(b.startDate).localeCompare(String(a.startDate)));
    const interval=intervals.find(i=>!i.endDate)||intervals[0]||{};
    let type=types[interval.type||'day'];
    if(interval.intervalDays>1)type='interval';
    if(Number.isInteger(interval.weekdaysMask)&&interval.weekdaysMask>0&&interval.weekdaysMask!==127)type='weekdays';
    if(!type||!kinds[h.kind||'binary'])throw Error('Неизвестный тип привычки');
    const days=[1,2,3,4,5,6,0].filter((d,i)=>type!=='weekdays'||(interval.weekdaysMask&(1<<i)));
    const links=source.categoryMappings.filter(c=>c.habitId===h.id).map(c=>cats.get(c.categoryId)?.name).filter(Boolean);
    const reminders=source.reminders.filter(r=>r.habitId===h.id).map(r=>({time:String(r.hour).padStart(2,'0')+':'+String(r.minute).padStart(2,'0'),days:(r.weekdayIndices||[0,1,2,3,4,5,6]).map(n=>n%7)}));
    const logs=Object.create(null);
    for(const c of source.completions.filter(c=>c.habitId===h.id)){
      const date=localDate(c.date,c.timezoneOffsetInMinutes??0);
      logs[date]={value:Number(c.amountOfCompletions??1),note:c.note??''};
    }
    return {id:h.id,name:h.name,description:h.description||'',icon:h.emoji||String(h.icon||'activity').replaceAll('_','-'),color:colors[colorNames.indexOf(h.color)]||colors[0],archived:!!h.archived,kind:h.isInverse?'quit':'build',mode:kinds[h.kind||'binary'],target:interval.requiredNumberOfCompletionsPerDay??1,unit:h.unit||'',step:1,onTap:h.loggingMode==='manual'?'manual':'incremental',repeat:{type,days,goal:interval.intervalDays??interval.requiredNumberOfCompletions??1,streakUnit:h.streakUnit==='periods'&&type==='weekly'?'weeks':h.streakUnit==='periods'&&type==='monthly'?'months':'days',fill:!!h.fillMetPeriods},categories:links,reminders,start:localDate(h.inverseStartDate||intervals.at(-1)?.startDate||h.createdAt),logs};
  });
  return validateBackup({format:'habitkit-web',version:1,created:stamp(),data:{habits,prefs:{...prefs,categories:source.categories.slice().sort((a,b)=>a.orderIndex-b.orderIndex).map(c=>c.name)}},categories:Object.fromEntries([...cats.values()].map(c=>[c.name,c.icon||'tag']))});
}
