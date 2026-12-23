/* Trinity daily planner — independent implementation, 2026-12-23. */
(function(G){
'use strict';
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const fail=(msg)=>{throw new Error(msg)};
const str=(v,max=1000,label='Текст')=>{if(typeof v!=='string'||v.length>max)fail(label+': неверный тип или лишняя длина');return v};
const num=(v,min,max,label='Число')=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail(label+': неверное значение');return v};
const bool=v=>{if(typeof v!=='boolean')fail('Неверная отметка');return v};
function dateOf(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function validDate(v){if(typeof v!=='string'||!DAY.test(v))return false;let d=new Date(v+'T12:00:00');return !isNaN(d)&&dateOf(d)===v}
const date=(v,allowBlank=false)=>{if(allowBlank&&v==='')return '';if(!validDate(v))fail('Неверная дата');return v};
function addDays(v,n){let d=new Date(v+'T12:00:00');d.setDate(d.getDate()+n);return dateOf(d)}
function monday(v){let d=new Date(v+'T12:00:00');return addDays(v,-((d.getDay()+6)%7))}
const week=v=>Array.from({length:7},(_,i)=>addDays(monday(v),i));
function monthShift(v,n){let d=new Date(v+'T12:00:00');return dateOf(new Date(d.getFullYear(),d.getMonth()+n,1,12))}
const parts=['Без времени','Утро','День','Вечер'];
const defaultCategories=['Работа','Личное','Здоровье','Финансы'];
const authId=v=>{if(typeof v!=='string'||! /^[a-zA-Z0-9_:-]{1,100}$/.test(v)||['__proto__','constructor','prototype'].includes(v))fail('Неверный ID');return v};
function uid(){return 'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,11)}
const arr=(v,max,label)=>{if(!Array.isArray(v)||v.length>max)fail(label+': неверный список');return v};
function obj(v,label='Объект'){if(!plain(v))fail(label+': неверный формат');return v}
function defaults(){return {version:1,visited:false,tasks:[],habits:[],goals:[],projects:[],categories:defaultCategories.slice(),journal:{},visions:{}}}
const cleanText=(v,max=180)=>String(v??'').trim().slice(0,max);
function unique(a,label){if(new Set(a).size!==a.length)fail('Повторяющиеся '+label);return a}
function cleanWorkspace(v){
 obj(v,'Планер');if(v.version!==1)fail('Неподдерживаемая версия планера');let D=defaults();D.visited=bool(v.visited);
 D.categories=unique(arr(v.categories,100,'Категории').map(x=>{x=str(x,80,'Категория').trim();if(!x)fail('Создана пустая категория');return x}),'категории');
 D.projects=arr(v.projects,1000,'Проекты').map(x=>{obj(x,'Проект');return {id:authId(x.id),name:str(x.name,180),category:str(x.category,80),description:str(x.description,4000),archived:bool(x.archived)}});
 D.goals=arr(v.goals,1000,'Цели').map(x=>{obj(x,'Цель');if(!['steps','measure'].includes(x.mode))fail('Неизвестный способ измерения');return {id:authId(x.id),name:str(x.name,220),category:str(x.category,80),annualSource:str(x.annualSource,30),annualMetric:str(x.annualMetric,4000),annualDeadline:str(x.annualDeadline,4000),deadline:date(x.deadline,true),description:str(x.description,6000),mode:x.mode,target:num(x.target,0,1e9),actual:num(x.actual,0,1e9),unit:str(x.unit,120),archived:bool(x.archived)}});
 const projectIds=new Set(unique(D.projects.map(x=>x.id),'ID проектов')),goalIds=new Set(unique(D.goals.map(x=>x.id),'ID целей'));
 D.tasks=arr(v.tasks,10000,'Дела').map(x=>{obj(x,'Дело');const t={id:authId(x.id),title:str(x.title,220),date:date(x.date,true),part:str(x.part,20),time:str(x.time,5),minutes:num(x.minutes,0,1440),category:str(x.category,80),projectId:str(x.projectId,100),goalId:str(x.goalId,100),top:bool(x.top),done:bool(x.done),history:arr(x.history,200,'Переносы').map(h=>{obj(h);return {from:date(h.from,true),to:date(h.to),at:date(h.at)}})};
  if(!parts.includes(t.part)||t.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t.time))fail('Неверное расписание');
  if(t.projectId&&!projectIds.has(t.projectId)||t.goalId&&!goalIds.has(t.goalId))fail('Дело ссылается на отсутствующий проект или цель');
  if(t.top&&!t.date)fail('Важному делу требуется дата');return t});
 unique(D.tasks.map(x=>x.id),'ID дел');
 let topCount={};for(const t of D.tasks)if(t.top){topCount[t.date]=(topCount[t.date]||0)+1;if(topCount[t.date]>3)fail('На один день более трёх главных дел')}
 D.habits=arr(v.habits,300,'Привычки').map(x=>{obj(x);let checks={};obj(x.checks,'Отметки');if(Object.keys(x.checks).length>6000)fail('Слишком много отметок');for(const k of Object.keys(x.checks)){date(k);if(bool(x.checks[k]))checks[k]=true}return {id:authId(x.id),name:str(x.name,180),archived:bool(x.archived),checks}});
 unique(D.habits.map(x=>x.id),'ID привычек');
 obj(v.journal,'Дневник');if(Object.keys(v.journal).length>6000)fail('Слишком много дней в дневнике');
 for(const k of Object.keys(v.journal)){date(k);const j=obj(v.journal[k]);D.journal[k]={energy:j.energy===null?null:num(j.energy,1,10,'Энергия'),reflection:str(j.reflection,10000),gratitude:str(j.gratitude,10000),notes:str(j.notes,20000)}}
 obj(v.visions,'Видение');for(const k of Object.keys(v.visions)){if(!/^\d{4}$/.test(k))fail('Неверный год');D.visions[k]=str(v.visions[k],20000)}
 return D
}
function cleanAnnual(v,allowedFields,maxLast){
 obj(v,'Годовой планер');const out={};const allowed=new Set(allowedFields);
 for(const k of Object.keys(v)){
  if(k==='last'){out.last=num(v.last,-1,maxLast,'Шаг');if(!Number.isInteger(out.last))fail('Неверный шаг');continue}
  if(!allowed.has(k))fail('В годовом планере неизвестное поле: '+k);
  const x=obj(v[k]);for(const prop of Object.keys(x))if(!['a','t'].includes(prop))fail('Неверное поле ответа');
  const o={};if(own(x,'a'))o.a=arr(x.a,100,'Варианты ответа').map(a=>str(a,5000));
  if(own(x,'t'))o.t=str(x.t,20000);out[k]=o
 }
 return out
}
function parseBackup(raw,allowedFields,maxLast){
 if(typeof raw!=='string'||raw.length>8e6)fail('Файл резервной копии слишком большой');
 let b=JSON.parse(raw.replace(/^\uFEFF/,''));obj(b,'Резервная копия');if(b.format!=='trinity-planner-backup'||b.version!==1)fail('Это не резервная копия планера Trinity версии 1');
 return {annual:cleanAnnual(b.annual,allowedFields,maxLast),workspace:cleanWorkspace(b.workspace)}
}
function bundle(annual,workspace){return {format:'trinity-planner-backup',version:1,created:new Date().toISOString(),annual,workspace}}
function blankTask(day){return{id:uid(),title:'',date:day,part:parts[0],time:'',minutes:0,category:'',projectId:'',goalId:'',top:false,done:false,history:[]}}
function blankGoal(){return{id:uid(),name:'',category:'',annualSource:'',annualMetric:'',annualDeadline:'',deadline:'',description:'',mode:'steps',target:0,actual:0,unit:'',archived:false}}
function blankProject(){return{id:uid(),name:'',category:'',description:'',archived:false}}
function blankHabit(){return{id:uid(),name:'',archived:false,checks:{}}}
function journal(D,day){return D.journal[day]||(D.journal[day]={energy:null,reflection:'',gratitude:'',notes:''})}
const tasksOn=(D,day)=>D.tasks.filter(t=>t.date===day);
function rangeStats(D,a,b){let ts=D.tasks.filter(t=>t.date&&t.date>=a&&t.date<=b),done=ts.filter(t=>t.done);return {total:ts.length,done:done.length,minutes:ts.reduce((n,t)=>n+t.minutes,0),completedMinutes:done.reduce((n,t)=>n+t.minutes,0),percent:ts.length?Math.round(done.length/ts.length*100):0}}
function goalStats(D,g){if(g.mode==='measure')return {done:g.actual,total:g.target,percent:g.target>0?Math.min(100,Math.round(g.actual/g.target*100)):0};let tasks=D.tasks.filter(t=>t.goalId===g.id),done=tasks.filter(t=>t.done).length;return {done,total:tasks.length,percent:tasks.length?Math.round(done/tasks.length*100):0}}
function topAvailable(D,day,except=''){return !!day&&D.tasks.filter(t=>t.date===day&&t.top&&t.id!==except).length<3}
function moveTask(D,id,to,today){date(to);let t=D.tasks.find(x=>x.id===id);if(!t||t.done||t.date===to)return {moved:false,demoted:false};let demoted=t.top&&!topAvailable(D,to,id);t.history.push({from:t.date,to,at:date(today)});if(t.history.length>200)t.history.shift();t.date=to;if(demoted)t.top=false;return {moved:true,demoted}}
function syncGoals(D,items){let added=0,updated=0;for(let i of items){if(!i.name.trim())continue;let g=D.goals.find(x=>x.annualSource===i.source);if(!g){g=blankGoal();g.annualSource=i.source;D.goals.push(g);added++}else if(g.name!==i.name||g.annualMetric!==i.metric||g.annualDeadline!==i.deadline)updated++;g.name=i.name.slice(0,220);g.annualMetric=i.metric.slice(0,4000);g.annualDeadline=i.deadline.slice(0,4000)}return {added,updated}}
const core={dateOf,validDate,addDays,monday,week,monthShift,uid,parts,defaults,cleanWorkspace,cleanAnnual,parseBackup,bundle,blankTask,blankGoal,blankProject,blankHabit,journal,tasksOn,rangeStats,goalStats,topAvailable,moveTask,syncGoals,cleanText};
if(typeof module!=='undefined'&&module.exports)module.exports=core;else G.TrinityDailyCore=core
})(typeof window!=='undefined'?window:globalThis);
