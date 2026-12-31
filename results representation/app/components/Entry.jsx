import {ArrowUpRight,ChevronDown} from 'lucide-react'
import {statuses} from '../lib/catalog.mjs'
function Link({url,children}){
 return <a target="_blank" rel="noopener noreferrer" href={url}>{children} <ArrowUpRight size={14}/></a>
}

function InitiativeEntry({r,byId}){
 return <><strong>{statuses[r.status]}</strong>{r.event&&<p>{r.event}</p>}<p>{r.note}</p>
 <div className="links"><Link url={byId[r.source].url}>Документ {r.source}</Link>
 {r.reference&&<Link url={r.reference}>Источник датировки</Link>}</div>
 <h4>Связанные документы за все годы</h4>
 {r.documents.map(k=><div className="citation" key={k}><Link url={byId[k].url}>{k}</Link><span>{byId[k].date} · {byId[k].title}</span></div>)}
 </>
}

function DocumentEntry({r,initiatives,open}){
 return <><p>{r.summary}</p><small>{r.sheet} · {r.field} · {r.location}</small>
 {r.note&&<p>{r.note}</p>}
 <div className="links"><Link url={r.url}>Оригинал</Link>{r.alt&&<Link url={r.alt}>Другой источник</Link>}<small>{r.access}</small></div>
 {r.context?<p><strong>Только контекст. </strong>{r.context}</p>:r.initiatives.map(id=>{
 const p=initiatives[id]
 return <button className="jump" key={id} onClick={()=>open('initiatives',{status:p.status,exactId:id})}>{id} · {p.name} ({p.status==='count'?p.year:statuses[p.status]}) ↗</button>})}</>
}

export function Entry({r,init,indexes,open}){

 return <details>
 <summary><span className="code">{r.id}</span><span className="name">{init?r.name:r.title}<small>{init?r.scope+' · Источников в корпусе: '+r.documents.length:r.publisher+' · '+r.kind+' · '+r.groups.join(' / ')}</small></span>
 <span className={r.status==='review'?'warn':''}>{init?r.status==='count'?r.year:r.status==='earlier'?r.year||'До 2019':'Уточнить':r.date}</span><ChevronDown size={16}/></summary>
 <div className="body">{init?<InitiativeEntry r={r} byId={indexes.documents}/>:<DocumentEntry r={r} initiatives={indexes.initiatives} open={open}/>}</div>
 </details>
}
