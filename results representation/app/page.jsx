'use client'
import {useEffect,useState} from 'react'
import 'chart.js/auto'
import {Line,Bar} from 'react-chartjs-2'
import {ChartNoAxesCombined,FileText,Handshake,Layers,Building2,Download,Database} from 'lucide-react'
import {Card} from './card'

const colors=['#10796a','#dc8043','#6876bc','#b85b80']
const tabs=['Обзор','Этап 1','Этап 2','Инициативы','Документы']
const titles=['Цифровое сотрудничество','Динамика сотрудничества','Темы и инструменты','Реестр инициатив','Документы']
const notes=['Япония, Вьетнам и Сингапур · ИИ и кибербезопасность',
'В каждом срезе инициатива учитывается один раз, если есть хотя бы одна связанная публикация.',
'Предварительная разметка кратких описаний из таблицы. Нажмите на тему, инструмент или роль, чтобы проверить примеры.',
'Рабочая выборка проектов и программ. Группы указателя могут объединять несколько событий или содержать только обзоры.',
'Одна запись соответствует одному коду документа. Раскройте строку для просмотра описания и разметки.']
const filters={country:['Все страны и форматы','Вьетнам','Сингапур','АСЕАН','Другие форматы'],field:['Все направления','ИИ','Кибербезопасность','Общий контекст'],year:['2019 – 2026',...Array.from({length:8},(_,i)=>2019+i),'Без даты'],sheet:['Оба листа','Министерства Японии','Другие издатели']}
const options={responsive:true,maintainAspectRatio:false,interaction:{intersect:false,mode:'index'},plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:16,boxHeight:7}}},scales:{x:{grid:{display:false}},y:{beginAtZero:true,ticks:{precision:0},grid:{color:'#edf0ef'}}}}
function Trend({labels,lines}){
 return <div className="plot"><Line options={options} data={{labels,datasets:Object.entries(lines).map(([label,data],i)=>({label,data,borderColor:colors[i],backgroundColor:colors[i],tension:.18,pointRadius:3,borderWidth:2.5}))}}/></div>
}
function Table({title,columns,rows}){
 return <Card><h3>{title}</h3><div className="scroll"><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{Object.entries(rows).map(([k,arr])=><tr key={k}><td>{k}</td>{arr.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table></div></Card>
}
function Matrix({title,groups,topics}){
 const labels=Object.keys(groups)
 return <Table title={title} columns={['Приоритет',...labels]} rows={Object.fromEntries(Object.keys(topics).map(t=>[t,labels.map(l=>groups[l][t]||0)]))}/>
}
function Evidence({data,label,attr,values}){
 return <Card><h3>{label}</h3>{Object.entries(values).sort(([a],[b])=>Number(a==='Не определено')-Number(b==='Не определено')).map(([name,n])=>
 <details key={name}><summary>{name} <b>{n}</b></summary><div className="scroll">{data.rows.filter(r=>name==='Не определено'?!Object.keys(r[attr]).length:r[attr][name]).map(r=><p key={r.id}><Source r={r}/> {r[attr][name]&&<mark>{r[attr][name]}</mark>} {r.summary}</p>)}</div></details>)}</Card>
}
function Source({r}){return /^https?:/.test(r.url)?<a className="source" href={r.url} target="_blank" rel="noreferrer">{r.id} ↗</a>:<b>{r.id}</b>}
function Register({data}){
 const [mode,M]=useState('initiatives')
 return <Card><div className="toggle"><button className={mode==='initiatives'?'active':''} onClick={()=>M('initiatives')}>Инициативы · {data.counts[1]}</button><button className={mode==='groups'?'active':''} onClick={()=>M('groups')}>Группы · {data.counts[2]}</button></div>
 {!data.counts[1]&&mode==='initiatives'&&<p>В этой выборке нет записей из чернового реестра.</p>}
 {Object.entries(data.catalog[mode]).map(([code,item])=>{
 const rows=data.rows.filter(r=>r[mode].includes(code))
 return rows.length>0&&<details key={code}><summary>{code} · {mode==='groups'?item[0]:item} <b>{rows.length}</b></summary>
 {mode==='groups'&&<p>{item[1]}</p>}{rows.map(r=><p key={r.id}><Source r={r}/> {r.date} · {r.title}</p>)}</details>
 })}</Card>
}
function Results({data,tab}){
 const [metric,M]=useState(0),[search,S]=useState('')
 const cols=['Категория','Документы','Инициативы*']
 const years=data.years.filter(y=>y!=='Без даты')
 const regions=Object.keys(data.countries)
 if(tab===0)return <><section className="stats">{['Документы','Инициативы*','Группы','Издатели'].map((name,i)=>{
 const Icon=[FileText,Handshake,Layers,Building2][i]
 return <Card key={name}><span><Icon size={18}/>{name}</span><strong>{data.counts[i]}</strong></Card>})}</section>
 <section className="charts"><Card><h3>Публикации по годам</h3>{years.length?<Trend labels={years} lines={{Документы:data.series[0].slice(0,years.length),'Инициативы*':data.series[1].slice(0,years.length)}}/>:<p>Год публикации неизвестен</p>}<p>Без даты · {data.rows.filter(r=>!r.year).length}</p></Card>
 <Card><h3>География упоминаний</h3><div className="plot"><Bar options={{...options,plugins:{legend:{display:false}},scales:{...options.scales,x:{ticks:{autoSkip:false}}}}} data={{labels:regions,datasets:[{label:'Документы',data:Object.values(data.countries).map(x=>x[0]),backgroundColor:colors,borderRadius:6}]}}/></div><p>Один документ может иметь несколько меток.</p></Card></section></>
 if(tab===1)return <>
 {Object.keys(data.trends).length>0&&years.length>0&&<Card><h3>Вьетнам и Сингапур по направлениям</h3><div className="toggle">{cols.slice(1).map((c,i)=><button className={metric===i?'active':''} key={c} onClick={()=>M(i)}>{c}</button>)}</div><Trend labels={years} lines={Object.fromEntries(Object.entries(data.trends).map(([k,a])=>[k,a.slice(0,years.length).map(x=>x[metric])]))}/></Card>}
 <section><Table title="Год публикации" columns={cols} rows={Object.fromEntries(data.years.map((y,i)=>[y,data.series.map(a=>a[i])]))}/>
 <Table title="Страны и регион" columns={cols} rows={data.countries}/><Table title="Технологии" columns={cols} rows={data.fields}/><Table title="Министерства и другие издатели" columns={cols} rows={data.agencies}/></section></>
 if(tab===2)return <><p>Числа показывают документы с найденной темой. Несколько совпадений одной темы в документе считаются один раз.</p>
 <section><Matrix title="Темы по направлениям" groups={data.themes} topics={data.topics}/><Matrix title="Темы по странам и региону" groups={data.geography} topics={data.topics}/></section>
 <Matrix title="Изменение приоритетов по годам" groups={data.timeline} topics={data.topics}/>
 <section><Evidence data={data} label="Темы и выражения" attr="topic" values={data.topics}/><div><Evidence data={data} label="Форматы и инструменты" attr="instrument" values={data.instruments}/><Evidence data={data} label="Роль Японии" attr="role" values={data.roles}/></div></section></>
 if(tab===3)return <Register data={data}/>
 const matches=data.rows.filter(r=>JSON.stringify(Object.values(r)).toLowerCase().includes(search.toLowerCase()))
 return <Card><input placeholder="Код, название, фраза или издатель" value={search} onChange={e=>S(e.target.value)}/><p>Найдено · {matches.length}</p>{matches.map(r=><details key={r.id}><summary>{r.date} · {r.id} · {r.title}</summary>
 <p>{r.summary}</p><p>{r.sheet} · {r.publisher.join(', ')} · {r.type} · {r.location} · {r.field.join(', ')}</p>
 <p>Группы · {r.groups.join(' / ')}</p>{[r.topic,r.instrument,r.role].map((obj,i)=><p key={i}>{['Темы','Инструменты','Роль Японии'][i]} · {Object.keys(obj).join(', ')||'Не определено'}</p>)}<Source r={r}/></details>)}</Card>
}
export default function Home(){
 const [tab,T]=useState(0),[filter,F]=useState({}),[data,D]=useState()
 useEffect(()=>{let active=true
 fetch('/api/results?'+new URLSearchParams(filter)).then(r=>r.json()).then(d=>active&&D(d)).catch(()=>active&&D({error:'Ошибка соединения'}))
 return ()=>{active=false}},[filter])
 return <><header><nav><strong><ChartNoAxesCombined/> DocScope</strong>{tabs.map((t,i)=><button key={i} className={tab===i?'active':''} onClick={()=>T(i)}>{t}</button>)}<small><Database size={15}/>SQLite</small></nav></header>
 <main><aside>ЯПОНИЯ &nbsp; / &nbsp; ЮГО-ВОСТОЧНАЯ АЗИЯ</aside><h1>{titles[tab]}</h1><p>{notes[tab]}</p>
 <div className="filters">{Object.entries({...filters,publisher:['Все издатели',...(data?.publishers||[])],groups:['Все группы',...Object.keys(data?.catalog?.groups||{})]}).map(([key,opts])=><select aria-label={opts[0]} value={filter[key]||''} key={key} onChange={e=>{F({...filter,[key]:e.target.value})}}>{opts.map((o,i)=><option key={i} value={i?o:''}>{o}</option>)}</select>)}
 <button onClick={()=>F({})}>Сбросить</button>
 {data?.rows&&<a download="results.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({...data,filter},null,2))}><Download size={16}/>JSON</a>}</div>
 {!data?'Загрузка…':data.error||(!data.rows.length?'По выбранным фильтрам записей нет.':<Results data={data} tab={tab}/>)}
 <footer>* Инициативы из предварительного реестра за годы публикаций. Это неполная выборка. Год публикации может отличаться от года запуска проекта.
 <details><summary>Как читать результаты</summary>Два листа японских источников. Страны взяты из графы упоминаний. Метка АСЕАН присвоена группам AS- и документам с АСЕАН или ASEAN в заголовке или описании. Совместные публикации учтены у каждого издателя. Смешанные темы входят в оба направления. Суммы категорий могут превышать итог. Второй этап использует словари для кратких описаний. Отсутствие совпадения не означает отсутствие явления. Указание на условия финансирования не подтверждает выплату.</details></footer></main></>
}
