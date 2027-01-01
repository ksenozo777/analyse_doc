import {columns,series,statuses,linkType,linkLabels} from './catalog.mjs'
import {serializeCsv} from './csv.mjs'

const collator=new Intl.Collator('ru',{numeric:true,sensitivity:'base'})
const compare=(a,b)=>collator.compare(String(a),String(b))
const unique=items=>[...new Set(items.filter(Boolean))].sort(compare)
const agencies=d=>d.publisher.split(' / ')
const reasons=(r,key='contextLinks')=>Object.entries(r[key]||{}).map(([id,note])=>id+' — '+note).join(' / ')
const limited=d=>['Проверить оригинал','Фрагмент в поиске'].includes(d.access)
export class QueryError extends Error{
 constructor(message,status=400){super(message);this.status=status}
}

function validEvidence(e,initiative){
 if(!e||initiative.basisLinks?.[e.source]||initiative.contextLinks?.[e.source]||!initiative.documents.includes(e.source)||typeof e.role!=='string'||!e.role.trim())return false
 if(typeof e.date!=='string'||!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(e.date))return false
 const [year,month=1,day=1]=e.date.split('-').map(Number)
 const dt=new Date(Date.UTC(year,month-1,day))
 return year>=2019&&year<=2026&&dt.getUTCMonth()===month-1&&dt.getUTCDate()===day
}

function participation(data){
 return data.initiatives.filter(i=>i.status==='count'&&!data.study.starts.includes(i.id)&&
  ['АСЕАН','Другие форматы'].includes(i.scope)).flatMap(i=>
   ['Вьетнам','Сингапур'].map(country=>{
    const entry=i.participation?.[country]
    const evidence=validEvidence(entry,i)?entry:null
    return {id:i.id,name:i.name,scope:i.scope,country,year:i.year,date:evidence?.date||'',
     role:evidence?.role||'Требует проверки',source:evidence?.source||'',status:evidence?'confirmed':'pending'}
   }))
}

function options(view,items,annual=[]){
 const values=k=>unique(items.map(x=>x[k]))
 if(view==='participation')return {
  country:values('country'),status:{confirmed:'Есть источник',pending:'Требует проверки'},scope:values('scope')
 }
 const common={year:unique([...values('year'),...annual.map(x=>x.year)]).reverse(),period:{study:'Период диплома'}}
 if(view==='initiatives')return {...common,scope:values('scope'),status:statuses}
 return {...common,publisher:unique(items.flatMap(agencies)),field:values('field'),
  sheet:values('sheet'),access:values('access'),status:{...linkLabels,audit:'Повторная сверка',limited:'Ограниченный доступ',missing:'Проверить оригинал',linked:'С инициативами'},
  kind:values('kind'),initiative:unique(items.flatMap(d=>d.initiatives)),
  location:values('location'),group:unique(items.flatMap(d=>d.groups))}
}

function select(view,items,p,data){
 const terms=(p.q||'').trim().toLowerCase().split(/\s+/)
 const doc=view==='documents'
 return items.filter(r=>{
  if(p.period==='study'&&(doc?data.study.documents.includes(r.id):
    r.status!=='count'||data.study.starts.includes(r.id)))return false
  for(const k of ['year','field','sheet','scope','country','access','kind','location'])
   if(p[k]&&String(r[k])!==p[k])return false
  if(p.publisher&&!agencies(r).includes(p.publisher))return false
  if(p.initiative&&!r.initiatives.includes(p.initiative))return false
  if(p.group&&!r.groups.includes(p.group))return false
  if(p.status){
   if(!doc&&r.status!==p.status)return false
   if(doc&&linkType(r,p.initiative)!==p.status&&
     !({audit:Array.isArray(r.audit),linked:!!r.initiatives.length,limited:limited(r),missing:r.access==='Проверить оригинал'})[p.status])return false
  }
  const text=[r.id,r.name,r.title,r.summary,r.publisher,r.note,r.role,r.country,r.source,r.context,
    r.field,r.kind,r.scope,...(r.groups||[]),...(r.initiatives||[]),...(r.documents||[])].join(' ').toLowerCase()
  return terms.every(q=>text.includes(q))
 })
}

function exportRows(view,rows,data,selected){
 const docs=new Map(data.documents.map(d=>[d.id,d]))
 const head=Object.values(columns[view])
 if(view==='documents')return serializeCsv([[...head,'Инициативы','Вид','Доступ','Источник','Пояснение','Без привязки','Описание','Прямые связи','Тематические связи и основания','Дополнительная ссылка','Нормативная основа и подтверждение','Смежные инициативы','Тип связи'],
  ...rows.map(r=>[r.id,r.date,r.title,r.publisher,r.field,r.links,r.initiatives.join(', '),r.kind,r.access,r.url,r.note,r.context,r.summary,
    r.initiatives.filter(k=>linkType(r,k)==='direct').join(', '),reasons(r),r.alt,reasons(r,'basisLinks'),
    r.supplements?.join(', '),linkLabels[linkType(r,selected)]])])
 if(view==='initiatives')return serializeCsv([[...head,'Коды документов','Обоснование','Событие','Основной документ','Дополнительный источник','Действовала не позднее','Дата события','Тематические связи и основания','Нормативная основа и подтверждение'],
  ...rows.map(r=>[r.id,r.year,r.name,r.scope,statuses[r.status],r.links,r.documents.join(', '),r.note,r.event,docs.get(r.source)?.url,r.reference,r.knownBy,r.eventDate,reasons(r),reasons(r,'basisLinks')])])
 return serializeCsv([[...head,'Год запуска','Ссылка'],...rows.map(r=>[r.id,r.name,r.country,r.date,r.role,r.source,r.year,docs.get(r.source)?.alt||docs.get(r.source)?.url])])
}

export function query(data,p){
 const {view='overview',id,format}=p
 const csv=format==='csv'
 if(format&&!csv)throw new QueryError('Неизвестный формат выгрузки')
 if(view==='method')return {coverage:data.coverage,context:data.context,status:data.status}
 if(view==='overview'){
  const study=p.period==='study'
  if(p.period&&!study)throw new QueryError('Неизвестный период')
  const annual=study?data.study.annual:data.annual
  if(csv)return serializeCsv([['Год',...series],...annual.map(x=>[x.year,x.documents,x.starts])])
  return {annual,documents:annual.reduce((s,x)=>s+x.documents,0),starts:annual.reduce((s,x)=>s+x.starts,0),
   ...Object.fromEntries(Object.keys(linkLabels).map(k=>[k,data.documents.filter(d=>linkType(d)===k).length])),
   audit:data.documents.filter(d=>Array.isArray(d.audit)).length,supplements:data.status.supplement||0,
   review:data.status.review||0,earlier:data.status.earlier||0,
   limited:data.documents.filter(limited).length,excluded:{documents:data.study.documents,starts:data.study.starts}}
 }
 if(!Object.hasOwn(columns,view))throw new QueryError('Раздел не найден',404)
 const items=view==='participation'?participation(data):data[view]
 if(id){
  if(view==='participation'||csv)throw new QueryError('Неверный запрос карточки')
  const record=items.find(r=>r.id===id)
  if(!record)throw new QueryError('Запись не найдена',404)
  const related=view==='documents'?'initiatives':'documents'
  const index=new Map(data[related].map(r=>[r.id,r]))
  return {record,related:record[related].map(k=>index.get(k))}
 }
 const filters=options(view,items,data.annual)
 for(const k of Object.keys(p)){
  if(['view','format','sort','dir','page','size','q'].includes(k))continue
  if(!Object.hasOwn(filters,k))throw new QueryError('Неизвестный фильтр: '+k)
  const choices=filters[k]
  if(p[k]&&!(Array.isArray(choices)?choices.map(String):Object.keys(choices)).includes(p[k]))
    throw new QueryError('Недопустимый фильтр: '+k)
 }
 const sort=p.sort||({documents:'date',initiatives:'year',participation:'id'})[view]
 const dir=p.dir||(view==='participation'?'asc':'desc')
 const size=Number(p.size||20), requested=Number(p.page||1)
 if(!Object.hasOwn(columns[view],sort)||!['asc','desc'].includes(dir))throw new QueryError('Проверьте сортировку')
 if(![10,20,50,100].includes(size)||!Number.isSafeInteger(requested)||requested<1)throw new QueryError('Проверьте номер и размер страницы')
 const matches=select(view,items,p,data).map(r=>view==='participation'?r:{...r,links:(r.documents||r.initiatives).length})
 const value=r=>sort==='status'?statuses[r.status]:r[sort]
 matches.sort((a,b)=>{
  const x=value(a),y=value(b)
  const blank=v=>v==null||v===''
  if(blank(x)!==blank(y))return blank(x)?1:-1
  return (dir==='asc'?1:-1)*compare(x,y)||compare(a.id,b.id)||compare(a.country,b.country)
 })
 if(csv)return exportRows(view,matches,data,p.initiative)
 const pages=Math.max(1,Math.ceil(matches.length/size)),page=Math.min(pages,requested)
 const rows=matches.slice((page-1)*size,page*size).map(r=>{
  const row=Object.fromEntries(Object.keys(columns[view]).map(k=>[k,r[k]]))
  if(view==='initiatives')return {...row,knownBy:r.knownBy,eventDate:r.eventDate,event:r.event}
  if(view==='documents')return {...row,kindLabel:linkLabels[linkType(r,p.initiative)],codes:p.status==='audit'?r.audit:r.initiatives,
    decision:p.status==='audit'?r.note:undefined}
  return row
 })
 return {rows,filters,page,size,pages,sort,dir,total:matches.length}
}
