import {bindSheetDrag,enterPanel,leavePanel,slideContent} from './motion.js';
import {translateUI} from './locale.js';
const palette = [
  ['Красный','#f87171'],['Оранжевый','#fb923c'],['Янтарный','#fbbf24'],['Жёлтый','#facc15'],['Лайм','#a3e635'],['Зелёный','#4ade80'],['Изумрудный','#34d399'],
  ['Сине-зелёный','#2dd4bf'],['Бирюзовый','#22d3ee'],['Небесный','#38bdf8'],['Синий','#60a5fa'],['Индиго','#818cf8'],['Фиолетовый','#a78bfa'],['Пурпурный','#c084fc'],
  ['Фуксия','#e879f9'],['Розовый','#f472b6'],['Роза','#fb7185'],['Шиферный','#94a3b8'],['Серый','#9ca3af'],['Нейтральный','#a3a3a3'],['Камень','#a8a29e']
];
const repeats = {daily:'Каждый день', weekdays:'В определённые дни', weekly:'Несколько раз в неделю', monthly:'Несколько раз в месяц', interval:'Раз в несколько дней'};
const kindLabels = {build:'Создать',quit:'Бросить'};
const modeLabels = {binary:'Да / Нет',count:'Счётчик',measure:'Измерение'};
const modeHints = {
  build:{binary:'Отмечайте день — сделано или не сделано',count:'Считайте до дневной цели — стаканы, подходы, страницы',measure:'Записывайте количество с единицей — 2 л воды, 7,5 км'},
  quit:{binary:'День считается чистым, пока вы не отметите срыв',count:'Считай срывы и оставайся ниже дневного лимита',measure:'Записывай количество и оставайся ниже дневного лимита'}
};
const labels = {main:'Новая привычка',repeat:'Цель и серия',weekdays:'В определённые дни',icon:'Изменить значок',reminders:'Напоминание',categories:'Категории',category:'Создать категорию'};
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
const basicCategories = {Art:'palette',Finances:'wallet',Fitness:'dumbbell',Health:'heart',Nutrition:'apple',Social:'users',Study:'book-open',Work:'briefcase',Other:'layers',Morning:'sunrise',Day:'sun',Evening:'moon'};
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
  const data = {id:crypto.randomUUID(),name:'',description:'',color:palette[10][1],icon:'activity',kind:'build',mode:'binary',target:1,unit:'',step:1,onTap:'incremental',reminders:[],categories:[],start:dateKey(),logs:{},...original};
  data.repeat={...defaultRepeat(),...data.repeat};
  data.reminders=data.reminders.map(r=>typeof r==='string'?{time:r,days:[...allDays]}:{days:[...allDays],...r});
  const initial=JSON.stringify(data);
  const overlay=document.createElement('section');
  overlay.className='he-shade';
  overlay.setAttribute('aria-label',habit?'Редактировать привычку':'Новая привычка');
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.innerHTML='<div class="he-sheet"><div class="he-handle"></div><div class="he-head"></div><div class="he-body"></div><div class="he-foot"></div></div>';
  const panel=overlay.querySelector('.he-sheet');
  const lastFocus=document.activeElement;
  document.body.append(overlay);
  const body=overlay.querySelector('.he-body'),head=overlay.querySelector('.he-head'),foot=overlay.querySelector('.he-foot');
  let page='main', parents=[], iconTab='icons', query='',iconTarget='habit', categoryDraft, catalog=readCategories(),emojiEntries=[];
  let iconSearchOpen=false;
  let categorySelection=[],alert=null;
  const valid=()=>data.name.trim() && (data.mode==='binary'||Number.isFinite(Number(data.target))&&Number(data.target)>0) && data.reminders.every(r=>r.days.length&&r.time) && (data.repeat.type!=='weekdays'||data.repeat.days.length);
  function dismiss(){
    document.removeEventListener('keydown',keyDown,true);
    if(window.habitEditorBack===back)delete window.habitEditorBack;
    leavePanel(overlay,panel); lastFocus?.focus?.({preventScroll:true});
  }
  function save(){
    if(!valid())return;
    data.name=data.name.trim();data.target=Number(data.target)||1;
    const finish=()=>{dismiss();onSave(data)};
    if(!original||!['kind','mode','target','unit','step'].some(k=>String(original[k]??'')!==String(data[k]??''))){finish();return}
    const rules=data.historyRules||[],now=dateKey();
    const nextDay=(key,delta)=>{const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+delta);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
    const from=rules.length?nextDay(rules.at(-1).until,1):original.start;
    if(!from||from>=now){finish();return}
    const rule={from,until:nextDay(now,-1),kind:original.kind,mode:original.mode,target:original.target,unit:original.unit,step:original.step};
    const apply=clear=>{
      if(clear){
        rule.cleared=true;
        for(const [day,entry] of Object.entries(data.logs)){
          if(day<rule.from||day>rule.until)continue;
          if(entry.note)data.logs[day]={value:0,note:entry.note};else delete data.logs[day];
        }
      }
      data.historyRules=[...rules,rule];finish();
    };
    if(original.kind==='quit'&&data.kind==='build'){
      showAlert('Сохранить чистые дни?','С '+rule.from+' по '+rule.until+' это была привычка, которую вы бросали. Сохраните её чистые дни или очистите этот период.',[['Сохранить как выполненные',()=>apply(false)],['Очистить период',()=>apply(true)],['Отменить',closeAlert]]);
    }else apply(false);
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
    const parent=parents.pop();page=parent.page;render(parent.scroll);slideContent(body,-1);return true;
  }
  function keyDown(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();back()}}
  document.addEventListener('keydown',keyDown,true);window.habitEditorBack=back;
  function open(next){parents.push({page,scroll:body.scrollTop});page=next;render(0);slideContent(body,1)}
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
      label('Категории')+row(data.categories.length?data.categories.join(', '):'Нет','open','categories',glyph('chevron-right',16));
  }
  function trackingFields(){
    if(data.mode==='binary')return '';
    const quit=data.kind==='quit';
    return (data.mode==='measure'?field('Единица','unit',data.unit,'text','placeholder="км, страницы, минуты…"'):'')+
      field(quit?'Оставайся ниже':'Дневная цель','target',data.target,'number','inputmode="decimal" min="0.000001" step="'+(data.mode==='measure'?'any':'1')+'"')+
      caption(quit?'День остаётся чистым, пока вы держитесь ниже этого количества':'Достигнув этого количества, вы завершаете день')+
      (label('При нажатии')+options({incremental:'Добавить 1',manual:'Ввести итог'},data.onTap,'onTap')+caption(data.onTap==='manual'?'Открывает редактор для ввода итога за день.':'Добавляет единицу. При достижении '+(quit?'лимита':'цели')+' открывает редактор.'));
  }
  function repeatPage(){
    const r=data.repeat, period=r.type==='monthly'?'месяц':'неделя', limit=r.type==='weekly'?7:31;
    const step='<div class="he-inner"><div class="he-step"><b>'+(r.type==='interval'?'Каждые '+r.goal+' дн.':r.goal+' / '+period)+'</b><button '+cmd('goal',-1)+' aria-label="Уменьшить" '+(r.goal<=1?'disabled':'')+'>−</button><button '+cmd('goal',1)+' aria-label="Увеличить" '+(r.goal>=limit?'disabled':'')+'>+</button></div></div>';
    const samples={daily:[0,1,2,3,4,5,6],weekdays:[0,1,2,3,4],weekly:[0,2,4],monthly:[0,1,3,6],interval:[0,3,6]};
    let html=label('Повтор')+'<div class="he-group">'+Object.entries(repeats).map(([key,name])=>{
      const dots='<span class="he-repeat-dots" aria-hidden="true">'+week.map((_,i)=>'<i class="'+(samples[key].includes(i)?'on':'')+'"></i>').join('')+'</span>';
      const selected=key===r.type;
      return '<div class="he-repeat-option'+(selected?' selected':'')+'"><button class="he-row" '+cmd('repeat',key)+' aria-pressed="'+selected+'">'+dots+esc(name)+'<span class="he-tail">'+(selected?'<span class="he-check">'+glyph('check',14)+'</span>':key==='weekdays'?glyph('chevron-right',15):'')+'</span></button>'+(selected&&['weekly','monthly','interval'].includes(key)?step:'')+'</div>';
    }).join('')+'</div>';
    if(r.type==='weekly'||r.type==='monthly'){
      const monthly=r.type==='monthly', countUnit=monthly?'months':'weeks';
      html+=label('Единица серии')+options({days:'Дни',[countUnit]:monthly?'Месяцы':'Недели'},r.streakUnit,'streakUnit')+
        caption(r.streakUnit==='days'?'Каждый день выполнения засчитывается в серию, если достигнута цель на '+(monthly?'месяц':'неделю')+' ('+r.goal+').':(monthly?'Каждый месяц':'Каждая неделя')+' с достигнутой целью добавляет единицу к серии.')+
        fillSwitch(monthly?'Заполнять выполненный месяц':'Заполнять выполненную неделю','Когда вы набираете '+r.goal+', остальные дни получают маленькую отметку.');
    }
    if(r.type==='interval')html+=label('Как считается')+fillSwitch('Заполнять дни между отметками','Дни, которые можно пропустить, получают маленький квадрат вместо точки, и сетка выглядит заполненной.')+label('Пример')+
      '<div class="he-rule-example">'+Array.from({length:Math.min(r.goal*3,14)},(_,i)=>'<span><i class="'+(i%r.goal===0?'done':r.fill?'soft':'')+'"></i></span>').join('')+'</div>'+caption('сделано · не нужно')+'<p class="he-help">Отмечайте хотя бы раз в '+r.goal+' дн. Между отметками можно пропустить '+(r.goal-1)+' дн., и серия не прервётся.</p><p class="he-help">В дни, которые можно пропустить, напоминаний нет. Они приходят, когда пора сделать следующую отметку.</p>';
    return html;
  }
  function weekdayPage(){
    return label('Какие дни')+days(data.repeat.days,'repeatDay')+'<div class="he-presets"><button '+cmd('preset','work')+'>Будни</button><button '+cmd('preset','weekend')+'>Выходные</button><button '+cmd('preset','all')+'>Каждый день</button></div>'+label('Как считается')+
      '<div class="he-rule-example">'+week.map(([id,short])=>'<span><i class="'+(data.repeat.days.includes(id)?'done':'')+'"></i>'+short+'</span>').join('')+'</div>'+
      '<p class="he-help">Серия считает выбранные дни подряд. Остальные дни свободны: они никогда не прерывают серию и не снижают вашу регулярность.</p><p class="he-help">Сделали в свободный день? Это видно в сетке и учитывается в общем итоге.</p><p class="he-help">В остальные дни напоминания автоматически отключены.</p>';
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
    const sections=['Деятельность','Спорт','Еда и напитки','Финансы','Искусство','Разное'].map(k=>[k,namesForIcons[k]]).map(([title,names])=>label(title)+'<div class="he-picks">'+names.filter(name=>!available.length||available.includes(name)).map(name=>wrap(name,name)).join('')+'</div>');
    if(available.length)sections.push(label('Больше значков')+'<div class="he-picks">'+available.slice(0,limit).map(name=>wrap(name,name)).join('')+'</div>'+(available.length>limit?row('Больше','more'):''));
    return sections.join('');
  }
  function iconPage(){
    return (iconSearchOpen?'<input type="search" class="he-picker-search" data-field="search" aria-label="Поиск" placeholder="'+(iconTab==='emoji'?'Поиск на английском (или эмодзи)':'Поиск на английском')+'" value="'+esc(query)+'">':'')+'<div data-results>'+iconResults()+'</div>';
  }
  function remindersPage(){
    const cards=data.reminders.map((r,i)=>{
      const selected=d=>r.days.includes(d);
      const dayBtns=week.map(([d,title])=>'<button '+cmd('reminderDay',i+':'+d)+' aria-pressed="'+selected(d)+'">'+title+'</button>').join('');
      const overlap=data.repeat.type==='weekdays'&&r.days.some(d=>!data.repeat.days.includes(d));
      return '<section class="he-reminder-card"><strong>Напоминание #'+(i+1)+'</strong><div class="he-daylist">'+dayBtns+'</div><div class="he-time-row"><input class="he-input" type="time" value="'+esc(r.time)+'" data-field="reminderTime" data-idx="'+i+'" aria-label="Время"><button '+cmd('removeReminder',i)+' class="he-danger" aria-label="Удалить напоминание">'+glyph('trash-2',19)+'</button></div>'+
        (overlap?'<p class="he-help">Нет напоминаний: '+week.filter(([d])=>selected(d)&&!data.repeat.days.includes(d)).map(([,n])=>n).join(', ')+'</p>'+row('Использовать дни привычки','useHabitDays',i):'')+
        (!r.days.length?'<p class="he-help">Выберите хотя бы один день.</p>':row('Добавить в календарь','exportReminder',i,glyph('calendar-plus',16)))+'</section>';
    }).join('');
    return (cards?caption('Напоминания повторяются в это время и не приходят, если привычка на сегодня уже выполнена.')+cards:'<div class="he-empty">'+glyph('bell',38)+'<strong>Нет напоминаний</strong>Добавьте напоминание к вашей привычке для ежедневных уведомлений.</div>')+
      (data.reminders.length<3?row('Добавить напоминание','addReminder','',glyph('plus',18)):'');
  }
  function categoryPage(){
    const items={...catalog};
    for(const name of data.categories)items[name]||='tag';
    return '<p class="he-help">Выберите одну или несколько категорий, которые соответствуют вашей привычке</p><div class="he-category-chips">'+
      Object.entries(items).map(([name,ic])=>'<span class="he-category-chip"><button '+cmd('toggleCategory',name)+' aria-pressed="'+categorySelection.includes(name)+'">'+glyph(ic,17)+esc(name)+'</button>'+(!Object.hasOwn(basicCategories,name)?'<button class="he-category-edit" aria-label="Редактировать '+esc(name)+'" '+cmd('editCategory',name)+'>'+glyph('pencil',14)+'</button>':'')+'</span>').join('')+
      '<button class="he-new-category" '+cmd('editCategory','')+'>'+glyph('plus',17)+'Создать категорию</button></div>';
  }
  function editCategoryPage(){
    return '<p class="he-help">'+(categoryDraft.original?'Измените существующую категорию, измените имя или значок':'Создайте новую категорию. Выберите значок и имя')+'</p>'+
      '<div class="he-category-fields"><button aria-label="Выбрать значок" class="he-category-icon" '+cmd('icons','category')+'>'+glyph(categoryDraft.icon,24)+'</button>'+
      '<input class="he-input" type="text" data-field="categoryName" aria-label="Название" placeholder="Фитнес, Финансы, Личное, …" value="'+esc(categoryDraft.name)+'"></div>';
  }
  function render(scroll=body.scrollTop){
    const focusKey=document.activeElement?.dataset?.cmd, focusVal=document.activeElement?.dataset?.val;
    overlay.style.setProperty('--hc',data.color);overlay.dataset.page=page;
    const title=page==='reminders'?'Напоминание ('+data.reminders.length+' / 3)':page==='main'&&original?'Редактировать привычку':page==='category'&&categoryDraft?.original?'Редактировать категорию':labels[page];
    head.innerHTML='<button class="he-back" '+cmd('back')+' aria-label="'+(page==='main'?'Закрыть':'Назад')+'">'+glyph(page==='main'?'x':'chevron-left',20)+'</button>'+ (page==='icon'
      ?options({icons:'Значок',emoji:'Эмодзи'},iconTab,'iconTab')+'<button class="he-back" aria-label="Поиск" '+cmd('iconSearch')+'>'+glyph('search',17)+'</button>'
      :'<span>'+esc(title)+'</span><span></span>');
    body.innerHTML=({main,repeat:repeatPage,weekdays:weekdayPage,icon:iconPage,reminders:remindersPage,categories:categoryPage,category:editCategoryPage})[page]();
    foot.hidden=!['main','category','categories'].includes(page);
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
    if(page==='category')btn.disabled=!categoryDraft.name.trim()||Object.hasOwn(catalog,categoryDraft.name.trim())&&categoryDraft.name.trim()!==categoryDraft.original;
  }
  function startIcons(target){
    iconSearchOpen=false;iconTarget=target;query='';iconTab='icons';limit=96;open('icon');
    getEmojis().then(list=>{emojiEntries=list;if(page==='icon'&&iconTab==='emoji')body.querySelector('[data-results]').innerHTML=iconResults()});
  }
  overlay.addEventListener('input',event=>{
    const el=event.target,key=el.dataset.field;
    if(!key)return;
    if(key==='search'){query=el.value;limit=96;body.querySelector('[data-results]').innerHTML=iconResults()}
    else if(key==='reminderTime'&&el.value)data.reminders[Number(el.dataset.idx)].time=el.value;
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
      case 'open':if(val==='categories')categorySelection=[...data.categories];open(val);return;
      case 'icons':startIcons(val);return;
      case 'save':
        if(page==='categories'){data.categories=[...categorySelection];back()}else if(page==='category'){
          const name=categoryDraft.name.trim();
          if(categoryDraft.original&&name!==categoryDraft.original){delete catalog[categoryDraft.original];categorySelection=categorySelection.filter(c=>c!==categoryDraft.original)}
          catalog[name]=categoryDraft.icon;
          localStorage.setItem('habitkit.categories',JSON.stringify(catalog));
          if(!categorySelection.includes(name))categorySelection.push(name);
          back();
        }else save();
        return;
      case 'kind':case 'color':case 'onTap':data[action]=val;break;
      case 'mode':data.mode=val;if(val==='count'&&data.target%1)data.target=Math.ceil(data.target);break;
      case 'repeat':
        if(data.repeat.type!==val)data.repeat={...defaultRepeat(),type:val,goal:({weekly:3,monthly:5,interval:2})[val]||1,days:val==='weekdays'?[1,2,3,4,5]:[...allDays]};
        if(val==='weekdays'){open('weekdays');return}
        break;
      case 'goal':data.repeat.goal=Math.min(data.repeat.type==='weekly'?7:31,Math.max(1,+data.repeat.goal+Number(val)));break;
      case 'repeatDay':{const next=toggle(data.repeat.days,Number(val));if(next.length)data.repeat.days=next;break}
      case 'preset':data.repeat.days=val==='work'?[1,2,3,4,5]:val==='weekend'?[0,6]:[...allDays];break;
      case 'streakUnit':data.repeat.streakUnit=val;break;
      case 'addReminder':if(data.reminders.length<3)data.reminders.push({time:'10:00',days:[...data.repeat.days]});break;
      case 'reminderDay':{
        const [id,day]=val.split(':').map(Number),r=data.reminders[id];r.days=toggle(r.days,day);break;
      }
      case 'useHabitDays':data.reminders[Number(val)].days=[...data.repeat.days];break;
      case 'exportReminder':{
        const r=data.reminders[Number(val)];
        const selected=r.days.filter(d=>data.repeat.type!=='weekdays'||data.repeat.days.includes(d));
        if(selected.length)import('./settings.js').then(({exportReminderCalendar})=>exportReminderCalendar({...r,days:selected},data.name.trim()||'HabitKit',data.id+'-'+val));
        else showAlert('Дни вне расписания привычки','В эти дни напоминаний не будет.',[['Закрыть',closeAlert]]);
        return;
      }
      case 'removeReminder':data.reminders.splice(Number(val),1);break;
      case 'iconSearch':iconSearchOpen=!iconSearchOpen;query='';render(0);if(iconSearchOpen)body.querySelector('[data-field="search"]').focus();return;
      case 'iconTab':iconTab=val;query='';limit=96;break;
      case 'more':limit+=192;body.querySelector('[data-results]').innerHTML=iconResults();return;
      case 'pickIcon':if(iconTarget==='category')categoryDraft.icon=val;else data.icon=val;back();return;
      case 'toggleCategory':categorySelection=toggle(categorySelection,val);break;
      case 'editCategory':categoryDraft={name:val,original:val,icon:catalog[val]||'tag'};open('category');return;
      default:return;
    }
    render();
  });
  bindSheetDrag(overlay.querySelector('.he-handle'),panel,confirmExit);enterPanel(panel);
  render(0);
  head.querySelector('button').focus({preventScroll:true});
}
