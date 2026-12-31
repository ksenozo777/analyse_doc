import Link from 'next/link'
import {ArrowLeft,ArrowUpRight} from 'lucide-react'
import {Card} from '../card'
import {statuses,url,titles} from '../lib/catalog.mjs'

function Source({href,children}){
 return href?<a className="button" href={href} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight/></a>:null
}

export function Entry({view,params,data:{record:r,related}}){
 const doc=view==='documents'
 const other=doc?'initiatives':'documents'
 const {from,...filters}=params
 const origin=from==='participation'?from:view
 const meta=doc?[
  ['Дата документа',r.date],['Издатель',r.publisher],['Вид документа',r.kind],['Тематика',r.field],['Упомянутые страны',r.location],
  ['Лист',r.sheet],['Группы',r.groups.join(' / ')],['Доступ',r.access]
 ]:[['Год запуска',r.year||'Не установлен'],['Статус',statuses[r.status]],['Формат',r.scope],
    ['Событие',r.event],['Основной документ',<Link href={url('documents',{},r.source)}>{r.source}</Link>]]
 return <>
  <Link className="back" href={url(origin,filters)}><ArrowLeft/> {titles[origin]}</Link>
  <div className="detailHeading"><span>{r.id}</span><h1>{r.title||r.name}</h1></div>
  <div className="details">
   <Card><h2>{doc?'Краткое описание':'Основание датировки'}</h2>
    <p>{doc?r.summary:r.note}</p>
    {doc&&r.note&&<p>{r.note}</p>}
    {r.context&&<p><b>Только контекст. </b>{r.context}</p>}
    <div className="actions">
     <Source href={doc?r.url:related.find(d=>d.id===r.source)?.url}>{doc?'Оригинал':'Документ '+r.source}</Source>
     <Source href={r.alt||r.reference}>{doc?'Другой источник':'Источник датировки'}</Source>
    </div>
    {Object.entries(r.participation||{}).map(([country,x])=><p key={country}><b>{country} · {x.date}</b><br/>{x.role} <Link href={url('documents',{},x.source)}>{x.source}</Link></p>)}
   </Card>
   <Card><h2>Сведения</h2><dl>{meta.map(([k,v])=>v?<div key={k}><dt>{k}</dt><dd>{v}</dd></div>:null)}</dl></Card>
  <Card className="related"><h2>{doc?'Связанные инициативы':'Связанные документы'} <small>{related.length}</small></h2>
   {related.length?<div className="scroll"><table><thead><tr><th>Код</th><th>{doc?'Запуск':'Дата'}</th><th>Название</th></tr></thead>
    <tbody>{related.map(x=><tr key={x.id}><td className="id"><Link href={url(other,{},x.id)}>{x.id}</Link></td>
    <td className="date">{x.date||x.year||statuses[x.status]}</td><td><Link href={url(other,{},x.id)}>{x.title||x.name}</Link></td></tr>)}</tbody>
   </table></div>:<p>Для этой записи связи не установлены.</p>}
  </Card>
  </div>
 </>
}
