import {useEffect,useRef,useState} from 'react'
import Link from 'next/link'
import {ArrowDown,ArrowUp,ArrowUpDown,ChevronLeft,ChevronRight,Search,RotateCcw,SlidersHorizontal} from 'lucide-react'
import {Card} from '../card'
import {columns,statuses,url} from '../lib/catalog.mjs'

const labels={location:'Упомянутые страны',group:'Группа',year:'Год',scope:'Формат',country:'Страна',status:'Статус',sheet:'Лист',kind:'Вид документа',
 publisher:'Издатель',field:'Тематика',access:'Доступ',period:'Период',initiative:'Инициатива'}

function SearchBox({q,update}){
 const [value,setValue]=useState(q)
 const timer=useRef()
 useEffect(()=>{setValue(q);return ()=>clearTimeout(timer.current)},[q])
 function search(text){
  clearTimeout(timer.current)
  setValue(text)
  timer.current=setTimeout(()=>update({q:text},true),350)
 }
 return <form className="search" onSubmit={e=>{e.preventDefault();clearTimeout(timer.current);update({q:value})}}>
  <Search/><input type="search" aria-label="Поиск" placeholder="Поиск по коду или тексту" value={value}
   onChange={e=>search(e.target.value)}/>
 </form>
}

function cell(view,r,k,params){
 const target=view==='documents'?'documents':'initiatives'
 const origin=view==='participation'?{...params,from:'participation'}:params
 const href=url(target,origin,r.id)
 switch(k){
  case 'id':case 'name':case 'title':return <Link href={href}>{r[k]}</Link>
  case 'source':return r.source?<Link href={url('documents',origin,r.source)}>{r.source}</Link>:'—'
  case 'status':return <span className={'tag '+r.status}>{statuses[r.status]}</span>
  case 'links':return view==='initiatives'?<Link href={url('documents',{initiative:r.id})}>{r.links}</Link>:<Link href={href}>{r.links}</Link>
  case 'role':return r.source?r.role:<span className="tag review">{r.role}</span>
  case 'year':return r.year||(r.status==='earlier'?'До 2019':'—')
  default:return r[k]||'—'
 }
}

export function Catalog({view,data,params,update,loading}){
 const {rows,filters,sort,dir,page,size,pages,total}=data
 const cols=Object.entries(columns[view])
 const start=(page-1)*size
 const extra=['sheet','access','status','kind','initiative','location','group']
 const advanced=view==='documents'?extra.filter(k=>filters[k]):[]
 const active=advanced.filter(k=>params[k]).length
 const [expanded,expand]=useState(!!active)
 function select(k){
  const choices=filters[k]
  return <select key={k} aria-label={labels[k]} title={labels[k]}
   className={params[k]?'active':''} value={params[k]||''} onChange={e=>update({[k]:e.target.value})}>
   <option value="">{k==='period'?'Весь период':labels[k]}</option>
   {(Array.isArray(choices)?choices.map(x=>[x,x]):Object.entries(choices)).map(([key,title])=>
    <option key={key} value={key}>{title}</option>)}
  </select>
 }
 return <>
  {view==='participation'&&<p className="intro">Многосторонние инициативы за период диплома. Дата сведений указывает, когда участие подтверждено источником. Оно могло начаться раньше.</p>}
  <Card className="filters">
   <SearchBox q={params.q||''} update={update}/>
   {Object.keys(filters).filter(k=>!advanced.includes(k)).map(select)}
   {!!advanced.length&&<button className="button more" aria-expanded={expanded} onClick={()=>expand(!expanded)}><SlidersHorizontal/>Ещё{active?' · '+active:''}</button>}
   <Link href={url(view)} className="reset"><RotateCcw/>Сбросить</Link>
   {expanded&&<div className="extra">{advanced.map(select)}</div>}
  </Card>
  <Card className="catalog">
   <div className="bar"><span aria-live="polite">{loading?'Загрузка…':'Найдено записей'} <b>{total}</b></span>
    <label>На странице<select aria-label="На странице" value={size} onChange={e=>update({size:e.target.value})}>
     {[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select></label></div>
   <div className="scroll"><table className={view}>
    <thead><tr>{cols.map(([k,label])=>{
     const Arrow=k!==sort?ArrowUpDown:dir==='asc'?ArrowUp:ArrowDown
     return <th key={k} className={k} aria-sort={k===sort?(dir==='asc'?'ascending':'descending'):'none'}>
      <button onClick={()=>update({sort:k,dir:k===sort&&dir==='asc'?'desc':'asc'})}>{label}<Arrow/></button></th>
    })}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.id+(r.country||'')}>{cols.map(([k])=>
     <td className={k} key={k}>{cell(view,r,k,params)}</td>)}</tr>)}</tbody>
   </table></div>
   {!total&&<p className="notice">Нет записей по заданным условиям. <Link href={url(view)}>Сбросить фильтры</Link></p>}
   <div className="bar footer"><span>{total?start+1:0}–{start+rows.length} из {total}</span>
    <div><button aria-label="Предыдущая страница" disabled={page<=1} onClick={()=>update({page:page-1})}><ChevronLeft/></button>
    <span>{page} из {pages}</span>
    <button aria-label="Следующая страница" disabled={page>=pages} onClick={()=>update({page:page+1})}><ChevronRight/></button></div></div>
  </Card>
 </>
}
