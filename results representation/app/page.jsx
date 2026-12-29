'use client'
import {useEffect,useState} from 'react'
import 'chart.js/auto'
import {Line,Doughnut} from 'react-chartjs-2'
import {ChartNoAxesCombined,FileText,Handshake,Layers,CheckCheck,Download,Database} from 'lucide-react'
import {Card} from './card'

const colors=['#10796a','#e28b50','#8a97cc','#c9ced2']
const tabs=['Обзор','Этап 1','Этап 2','Источники']
const filters={country:['Все страны','Вьетнам','Сингапур','АСЕАН'],field:['Все направления','ИИ','Кибербезопасность'],year:['2019 – 2026',...Array.from({length:8},(_,i)=>2019+i)]}
function Details({groups}){
 return <section className="grid">{Object.entries(groups).map(([title,values])=>
 <Card key={title}><h3>{title}</h3><div className="scroll">{Object.entries(values).map(([key,v])=><div className="row" key={key}>{key}<b>{v}</b></div>)}{!Object.keys(values).length&&'Нет данных'}</div></Card>)}</section>
}
export default function Home(){
 const [tab,T]=useState(0),[filter,F]=useState({}),[data,D]=useState(),[search,S]=useState('')
 useEffect(()=>{let active=true
 fetch('/api/results?'+new URLSearchParams(filter)).then(r=>r.json()).then(d=>active&&D(d)).catch(()=>active&&D({error:'Ошибка соединения'}))
 return ()=>{active=false}},[filter])
 const labels=Object.keys(data?.countries||{}), values=Object.values(data?.countries||{})
 return <><header><nav><strong><ChartNoAxesCombined/> DocScope</strong>{tabs.map((t,i)=><button key={i} className={tab===i?'active':''} onClick={()=>T(i)}>{t}</button>)}<small><Database size={15}/>{data?.demo?'Демоданные':'SQLite'}</small></nav></header>
 <main><aside>ЯПОНИЯ &nbsp; / &nbsp; ЮГО-ВОСТОЧНАЯ АЗИЯ</aside>
 <h1>{['Цифровое сотрудничество','Структура сотрудничества','Приоритеты и реализация','Реестр источников'][tab]}</h1>
 <p>{['Япония, Вьетнам и Сингапур в сфере ИИ и кибербезопасности','Распределение документов и инициатив. Одна запись может иметь несколько меток.','Подтверждение учитывает все годы для выбранных договорённостей.','Документы, инициативы и договорённости с их идентификаторами.'][tab]}</p>
 <div className="filters">{Object.entries(filters).map(([key,opts])=><select aria-label={opts[0]} key={key} onChange={e=>{D(null);F({...filter,[key]:e.target.value})}}>{opts.map((o,i)=><option key={i} value={i?o:''}>{o}</option>)}</select>)}
 {data?.rows&&<a download="results.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(data,null,2))}><Download size={16}/>Экспорт JSON</a>}</div>
 {!data?'Загрузка…':data.error||(!data.rows.length?'По выбранным фильтрам записей нет.':<>
 {tab===0&&<><section className="stats">{['Документы','Инициативы','Договорённости','С реализацией'].map((name,i)=>{
 const Icon=[FileText,Layers,Handshake,CheckCheck][i]
 return <Card key={name}><span><Icon size={18}/>{name}</span><strong>{data.counts[i]}</strong></Card>})}</section>
 <section className="charts"><Card><h3>Динамика по годам</h3><div className="legend"><span><i/>Документы</span><span><i style={{background:colors[1]}}/>Инициативы</span></div>
 <div style={{height:255}}><Line data={{labels:data.years,datasets:data.series.map((s,i)=>({label:['Документы','Инициативы'][i],data:s,borderColor:colors[i],backgroundColor:colors[i]+'10',fill:true,tension:.32,pointRadius:4,pointBackgroundColor:'white',borderWidth:2.6}))}} options={{maintainAspectRatio:false,interaction:{intersect:false,mode:'index'},plugins:{legend:{display:false}},scales:{x:{grid:{display:false}},y:{beginAtZero:true,ticks:{precision:0},grid:{color:'#edf0ef'}}}}}/></div></Card>
 <Card><h3>Документы по странам</h3><div className="ring"><Doughnut data={{labels,datasets:[{data:values,backgroundColor:colors,borderWidth:3}]}} options={{cutout:'76%',plugins:{legend:{display:false}}}}/><strong>{data.counts[0]}<em>всего</em></strong></div>
 {labels.map((l,i)=><div className="row" key={l}><span><i style={{background:colors[i]}}/>{l}</span><b>{values[i]}</b></div>)}</Card></section></>}
 {tab===1&&<Details groups={data.first}/>}{tab===2&&<Details groups={data.second}/>}
 {tab===3&&<Card><input placeholder="Поиск по всем полям" value={search} onChange={e=>S(e.target.value)}/>{data.rows.filter(r=>JSON.stringify(r).toLowerCase().includes(search.toLowerCase())).map(r=><details key={r.id}><summary>{r.year} · {r.kind} · {r.title||r.id} {r.review&&'· На проверку'}</summary><pre>{JSON.stringify(r,null,2)}</pre></details>)}</Card>}
 </>)}</main></>
}
