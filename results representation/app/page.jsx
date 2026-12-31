'use client'
import {useEffect,useState} from 'react'
import {BookOpenText} from 'lucide-react'
import {pages,tabs} from './lib/catalog.mjs'
import {Overview} from './components/Overview'
import {Catalog} from './components/Catalog'
import {Method} from './components/Method'

export default function Home(){
 const [data,set]=useState(),[view,V]=useState({tab:0})
 useEffect(()=>{fetch('/api/results',{cache:'no-store'}).then(r=>r.json()).then(set).catch(()=>set({error:'Не удалось получить данные.'}))},[])
 function open(page,{year='',status='',exactId=''}={}){V({tab:pages.indexOf(page),year,status,exactId});window.scrollTo(0,0)}
 const t=view.tab
 return <><header><nav><strong><BookOpenText size={23}/>Япония и ЮВА</strong><div>{tabs.map((s,i)=><button aria-pressed={t===i} key={s} onClick={()=>open(pages[i])}>{s}</button>)}</div></nav></header>
 <main><div className="eyebrow">2019 — 2026 <i/> ИИ и кибербезопасность</div>
 <h1>{['Документы и инициативы','Запуски инициатив','Источники исследования','Правила подсчёта'][t]}</h1>
 <p className="intro">{['Сотрудничество Японии с Вьетнамом и Сингапуром в двусторонних и многосторонних форматах','Раскройте запись, чтобы проверить дату запуска и связанные публикации.','Поиск по названию, описанию, издателю и кодам групп или инициатив.','Единицы анализа и основания для включения в годовые итоги.'][t]}</p>
 {!data?<p>Загрузка данных…</p>:data.error?<p role="alert">{data.error}</p>:t===0?<Overview data={data} open={open}/>:t===3?<Method data={data} open={open}/>:<Catalog key={JSON.stringify(view)} tab={t} data={data} initial={view} open={open}/>}
 </main></>
}
