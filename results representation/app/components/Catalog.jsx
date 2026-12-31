import {Card} from '../card'
import {useState,useMemo} from 'react'
import {Download,Search,X} from 'lucide-react'
import {filterRows,statuses,formats,tabs} from '../lib/catalog.mjs'
import {saveCSV} from '../lib/csv.mjs'
import {Entry} from './Entry'

export function Catalog({tab,data,open,initial}){
 const init=tab===1
 const [year,Y]=useState(initial.year),[status,S]=useState(initial.status||(init?'count':'')),[q,Q]=useState(initial.exactId),[scope,F]=useState('')
 const [exactId,setExactId]=useState(initial.exactId)
 const indexes=useMemo(()=>({
  documents:Object.fromEntries(data.documents.map(d=>[d.id,d])),
  initiatives:Object.fromEntries(data.initiatives.map(i=>[i.id,i]))
 }),[data])
 const rows=filterRows(data,{init,year,status,q,scope,exactId})
 function download(){
 const head=init?['Код','Инициатива','Год запуска','Статус','Формат','Документы','Обоснование','Событие','Основной документ','Дополнительный источник датировки']:['Код','Дата','Название','Группы','Инициативы','Источник','Доступ','Пояснение','Контекст']
 saveCSV(tabs[tab],[head,...rows.map(r=>init?[r.id,r.name,r.year,statuses[r.status],r.scope,r.documents.join(', '),r.note,r.event,indexes.documents[r.source].url,r.reference]:[r.id,r.date,r.title,r.groups.join(', '),r.initiatives.join(', '),r.url,r.access,r.note,r.context])])
 }
 return <Card><div className="line"><h2>{init?'Реестр инициатив':'Корпус документов'} <small>{rows.length}</small></h2><button className="save" onClick={download}><Download size={15}/>CSV</button></div>
 <div className="filters">
 <label><Search size={16}/><input aria-label="Поиск" placeholder="Код или название" value={q} onChange={e=>{setExactId('');Q(e.target.value)}}/></label>
 <select aria-label="Статус" value={status} onChange={e=>{S(e.target.value);Y('')}}><option value="">Все записи</option>
 {Object.entries(init?statuses:{context:'Только контекст',limited:'Ограниченный доступ',missing:'Проверить оригинал'}).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
 <select aria-label="Год" value={year} onChange={e=>{Y(e.target.value);if(init&&e.target.value)S('count')}}><option value="">{init?'Год запуска':'Год документа'}</option>
 {data.annual.map(a=><option key={a.year}>{a.year}</option>)}</select>
 <select aria-label="Раздел" value={scope} onChange={e=>F(e.target.value)}><option value="">{init?'Все форматы':'Оба листа'}</option>
 {(init?formats:[...new Set(data.documents.map(r=>r.sheet))]).map(x=><option key={x}>{x}</option>)}</select>
 <button className="reset" onClick={()=>{setExactId('');Q('');S('');F('');Y('')}}><X size={15}/>Сбросить</button></div>
 {!rows.length&&<p>Нет записей. Измените условия поиска.</p>}
 {rows.map(r=><Entry key={r.id} r={r} init={init} indexes={indexes} open={open}/>)}</Card>
}
