'use client'
import {useEffect,useState} from 'react'
import {usePathname,useSearchParams,useRouter} from 'next/navigation'
import Link from 'next/link'
import {LayoutDashboard,Files,Flag,Globe2,BookOpen,ArrowUpRight,Table2,FileText,ChevronRight,Menu,X,Download} from 'lucide-react'
import {titles,url,csvUrl} from '../lib/catalog.mjs'
import {Overview} from './Overview'
import {Catalog} from './Catalog'
import {Entry} from './Entry'
import {Method} from './Method'

const icons={overview:LayoutDashboard,documents:Files,initiatives:Flag,participation:Globe2,method:BookOpen}
const source='https://docs.google.com/spreadsheets/d/1Q-2Y7cAcZGMhPJ-bjZrMfCgUFYLt5dN16bKJ8_V7-n0/edit?usp=sharing'
const plan='https://docs.google.com/document/d/1etPR0QyxbtwyhUVVhBOwIlqZrgUUZ2Am/edit?usp=sharing'

function MenuPanel({view,close}){
 return <aside>
  <div className="brand"><Link href="/" onClick={close}><svg viewBox="0 0 42 38" width="38" height="36" aria-hidden="true">
   <circle cx="21" cy="18" r="15" fill="#dc5545"/><path d="M1 22H41M4 28H38M9 34H33" stroke="#1b2940" strokeWidth="5"/>
   <path d="M1 19H41M2 25H40M5 31H37" stroke="#f6f7f9" strokeWidth="2"/>
  </svg>Япония и ЮВА</Link><button className="mobile" onClick={close} aria-label="Закрыть меню"><X/></button></div>
  <nav aria-label="Разделы">
   {Object.entries(titles).map(([key,title])=>{
    const Icon=icons[key]
    return <div key={key}>{key==='overview'?<h3>Исследование</h3>:key==='method'?<h3>Справка</h3>:null}
    <Link aria-current={key===view?'page':undefined} href={url(key)} onClick={close}><Icon/>{title}</Link></div>
   })}
  </nav>
  <div className="resources"><h3>Материалы</h3>
   <a href={source} target="_blank" rel="noreferrer"><Table2/>Таблица данных<ArrowUpRight/></a>
   <a href={plan} target="_blank" rel="noreferrer"><FileText/>План исследования<ArrowUpRight/></a>
  </div>
 </aside>
}

export default function Workspace(){
 const path=usePathname(),router=useRouter()
 const search=useSearchParams()
 const params=Object.fromEntries(search)
 const [,section,id]=path.split('/'),view=section||'overview'
 const [menu,toggle]=useState(false)
 const [state,set]=useState({})
 const api=new URLSearchParams(search)
 api.delete('format')
 api.set('view',view)
 if(id){api.set('id',decodeURIComponent(id))}else api.delete('id')
 const key='/api/results?'+api
 useEffect(()=>{
  const ctrl=new AbortController()
  fetch(key,{signal:ctrl.signal}).then(r=>r.json()).then(data=>{if(!ctrl.signal.aborted)set({key,path,data})})
   .catch(()=>{if(!ctrl.signal.aborted)set({key,data:{error:'Не удалось получить данные.'}})})
  return ()=>ctrl.abort()
 },[key,path])
 useEffect(()=>{
  function esc(e){if(e.key==='Escape')toggle(false)}
  window.addEventListener('keydown',esc)
  return ()=>window.removeEventListener('keydown',esc)
 },[])
 const ready=state.key===key
 const data=ready||state.path===path&&state.data?.rows?state.data:null
 function open(where,params){router.push(url(where,params))}
 const update=(patch,replace=false)=>router[replace?'replace':'push'](url(view,{...params,page:null,...patch}),{scroll:false})
 const detail=id&&view!=='method'
 return <div className={'shell'+(menu?' expanded':'')}>
  {menu&&<button className="mask" aria-label="Скрыть меню" onClick={()=>toggle(false)}/>}
  <MenuPanel view={view} close={()=>toggle(false)}/>
  <div className="workspace">
   <header><button className="mobile" onClick={()=>toggle(true)} aria-label="Открыть меню"><Menu/></button>
    <span>Количественный анализ</span><ChevronRight/><Link href={detail&&!params.from?url(view,params):url(view)}>{titles[view]}</Link>
    {detail&&<><ChevronRight/><b>{decodeURIComponent(id)}</b></>}
    <small>2019 – 2026</small>
   </header>
   <main aria-busy={!ready}>
    {!detail&&<div className="heading"><h1>{view==='overview'?'Обзор исследования':titles[view]}</h1>
     {view==='overview'&&<div className="switch">{[['','Весь период'],['study','Период диплома']].map(([value,label])=>
      <button key={label} aria-pressed={(params.period||'')===value} onClick={()=>update({period:value})}>{label}</button>)}</div>}
     {view!=='method'&&<a className="button export" href={csvUrl(view,params)}><Download/>Скачать CSV</a>}
    </div>}
    {!data?<p className="notice">Загрузка…</p>:data.error?<div className="notice" role="alert">{data.error} <Link href={url(view)}>В начало раздела</Link></div>:
     detail?<Entry {...{view,data,params}}/>:
     view==='overview'?<Overview {...{data,open,params}}/>:
     view==='method'?<Method data={data} open={open}/>:
     <Catalog key={view} loading={!ready} {...{view,params,data,update}}/>}
   </main>
  </div>
 </div>
}
