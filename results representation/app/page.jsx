'use client'
import {useEffect,useState} from 'react'
import 'chart.js/auto'
import {Bar} from 'react-chartjs-2'
import {BookOpenText, ArrowUpRight, Download, Search, ChevronDown, X, FileText, Flag, CircleHelp} from 'lucide-react'
import {Card} from './card'

const statuses={count:'Запуск в периоде',earlier:'До 2019 года',review:'Год не установлен'}
const formats=['Вьетнам','Сингапур','АСЕАН','Другие форматы']
const tabs=['По годам','Инициативы','Документы','Методика']
const series=['Документы','Новые инициативы']
const labels={
  id:'values',
  afterDatasetsDraw(chart){
    const c=chart.ctx
    c.save()
    c.font='bold 11px Arial'
    c.textAlign='center'
    chart.data.datasets.forEach((s,i)=>{
      if(!chart.isDatasetVisible(i))return
      c.fillStyle=i?'#9c431a':'#124d50'
      chart.getDatasetMeta(i).data.forEach((b,j)=>c.fillText(s.data[j],b.x,b.y-7))
    })
    c.restore()
  }
}

function Chart({data,open}){
  const years=data.annual.map(a=>a.year)
  return <div className="plot"><Bar aria-label="Годовые значения также приведены в таблице" plugins={[labels]}
    data={{labels:years,datasets:series.map((label,i)=>({
      label,data:data.annual.map(a=>i?a.starts:a.documents),backgroundColor:i?'#ed9054':'#167775',
      borderRadius:4,maxBarThickness:32,categoryPercentage:.78,barPercentage:.9
    }))}}
    options={{maintainAspectRatio:false,animation:false,layout:{padding:{top:16}},
      plugins:{legend:{display:false}},onClick:(ev,els)=>{if(els.length)open(els[0].datasetIndex?1:2,years[els[0].index])},
      onHover:(ev,els)=>{ev.native.target.style.cursor=els.length?'pointer':'default'},
      scales:{y:{beginAtZero:true,grace:'8%',ticks:{precision:0},grid:{color:'#e4eeeb'},border:{display:false}},
              x:{ticks:{autoSkip:false,font:{size:11},maxRotation:45},grid:{display:false},border:{display:false}}}}}/></div>
}

function saveCSV(name,rows){
 const quote=v=>{let s=String(v??''); if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url
 a.download=name+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}

function Overview({data,open}){
 const annual=data.annual
 const study=data.study
 const count=data.status.count||0
 const items=[[FileText,data.documents.length,'Документы',2],[Flag,count,'Новые инициативы',1],[CircleHelp,data.status.review||0,'Уточнить запуск',1,'review']]
 return <>
 <div className="stats">{items.map(([Icon,n,title,t,s])=><button key={title} onClick={()=>open(t,'',s)}>
  <Icon size={20}/><span>{title}</span><b>{n}</b><ArrowUpRight size={17}/></button>)}</div>
 <div className="panels">
 <Card><h2>Динамика за восемь лет</h2><div className="legend">{series.map(l=><span key={l}>{l}</span>)}</div>
 <Chart data={data} open={open}/><p className="hint">Выберите столбец, чтобы открыть записи за год.</p></Card>
 <Card><div className="line"><h2>Годовые итоги</h2><button className="save" onClick={()=>saveCSV('Динамика',[['Год',...series],...annual.map(x=>[x.year,x.documents,x.starts])])}><Download size={15}/>CSV</button></div>
 <table><thead><tr><th>Год</th><th>Документы</th><th>Запуски</th></tr></thead><tbody>{annual.map(x=>
 <tr key={x.year}><td>{x.year}</td><td><button onClick={()=>open(2,x.year)}>{x.documents}</button></td><td><button onClick={()=>open(1,x.year)}>{x.starts}</button></td></tr>)}</tbody>
 <tfoot><tr><td>Всего</td><td>{data.documents.length}</td><td>{count}</td></tr></tfoot></table></Card></div>
 {study&&<Card><div className="line"><h2>По плану исследования · июнь 2019 — октябрь 2026</h2>
 <button className="save" onClick={()=>saveCSV('Период исследования',[['Год',...series],...study.annual.map(x=>[x.year,x.documents,x.starts])])}><Download size={15}/>CSV</button></div>
 <p>Документов — <b>{data.documents.length-study.documents.length}</b>. Запусков — <b>{count-study.starts.length}</b>. Выше показана вся таблица за 2019–2026 годы.</p>
 <div className="links">{study.documents.map(k=><button key={k} onClick={()=>open(2,'','',k)}>За рамками периода · документ {k}</button>)}
 {study.starts.map(k=><button key={k} onClick={()=>open(1,'','count',k)}>За рамками периода · запуск {k}</button>)}</div>
 </Card>}
 <Card><h2>Что вошло в подсчёт</h2>
 <p>Документ относится к году из таблицы, инициатива — только к году запуска. Включены двусторонние, региональные и другие международные форматы. Мероприятия одной программы и её повторные упоминания не увеличивают число запусков.</p>
 <div className="links"><button onClick={()=>open(1,'','earlier')}>Начались раньше · {data.status.earlier||0}</button>
 <button onClick={()=>open(2,'','context')}>Только контекст · {data.context}</button>
 <button onClick={()=>open(3)}>Как считали <ArrowUpRight size={14}/></button></div></Card>
 </>
}
function Link({url,children}){
 return <a target="_blank" rel="noopener noreferrer" href={url}>{children} <ArrowUpRight size={14}/></a>
}
function Entry({r,init,data,open}){
 const byId=Object.fromEntries(data.documents.map(d=>[d.id,d]))
 return <details>
 <summary><span className="code">{r.id}</span><span className="name">{init?r.name:r.title}<small>{init?r.scope+' · Источников в корпусе: '+r.documents.length:r.publisher+' · '+r.kind+' · '+r.groups.join(' / ')}</small></span>
 <span className={r.status==='review'?'warn':''}>{init?r.status==='count'?r.year:r.status==='earlier'?r.year||'До 2019':'Уточнить':r.date}</span><ChevronDown size={16}/></summary>
 <div className="body">{init?<><strong>{statuses[r.status]}</strong><p>{r.note}</p>
 <div className="links"><Link url={byId[r.source].url}>Документ {r.source}</Link>
 {r.reference&&<Link url={r.reference}>Дополнительный источник</Link>}</div>
 <h4>Связанные документы за все годы</h4>
 {r.documents.map(k=><div className="citation" key={k}><Link url={byId[k].url}>{k}</Link><span>{byId[k].date} · {byId[k].title}</span></div>)}
 </>:<><p>{r.summary}</p><small>{r.sheet} · {r.field} · {r.location}</small>
 {r.note&&<p>{r.note}</p>}
 <div className="links"><Link url={r.url}>Оригинал</Link>{r.alt&&<Link url={r.alt}>Другой источник</Link>}<small>{r.access}</small></div>
 {r.context?<p><strong>Только контекст. </strong>{r.context}</p>:r.initiatives.map(id=>{
 const p=data.initiatives.find(x=>x.id===id)
 return <button className="jump" key={id} onClick={()=>open(1,'',p.status,id)}>{id} · {p.name} ({p.status==='count'?p.year:statuses[p.status]}) ↗</button>})}</>}
 </div></details>
}

function Catalog({tab,data,open,initial}){
 const init=tab===1
 const [year,Y]=useState(initial.year),[status,S]=useState(initial.status||(init?'count':'')),[q,Q]=useState(initial.q),[scope,F]=useState('')
 const rows=(init?data.initiatives:data.documents).filter(r=>{
 if(year&&r.year!==Number(year))return false
 if(scope&&(init?r.scope:r.sheet)!==scope)return false
 if(init&&status&&r.status!==status)return false
 if(!init&&status==='context'&&!r.context)return false
 if(!init&&status==='limited'&&!['Проверить оригинал','Фрагмент в поиске'].includes(r.access))return false
 if(!init&&status==='missing'&&r.access!=='Проверить оригинал')return false
 const words=init?[r.id,r.name,r.note,...r.documents]:[r.id,r.title,r.summary,r.publisher,r.field,...r.initiatives,...r.groups]
 return words.join(' ').toLowerCase().includes(q.trim().toLowerCase())
 })
 function download(){
 const head=init?['Код','Инициатива','Год запуска','Статус','Формат','Документы','Обоснование','Дополнительный источник']:['Код','Дата','Название','Группы','Инициативы','Источник','Доступ','Пояснение','Контекст']
 saveCSV(tabs[tab],[head,...rows.map(r=>init?[r.id,r.name,r.year,statuses[r.status],r.scope,r.documents.join(', '),r.note,r.reference]:[r.id,r.date,r.title,r.groups.join(', '),r.initiatives.join(', '),r.url,r.access,r.note,r.context])])
 }
 return <Card><div className="line"><h2>{init?'Реестр инициатив':'Корпус документов'} <small>{rows.length}</small></h2><button className="save" onClick={download}><Download size={15}/>CSV</button></div>
 <div className="filters">
 <label><Search size={16}/><input aria-label="Поиск" placeholder="Код или название" value={q} onChange={e=>Q(e.target.value)}/></label>
 <select aria-label="Статус" value={status} onChange={e=>{S(e.target.value);Y('')}}><option value="">Все записи</option>
 {Object.entries(init?statuses:{context:'Только контекст',limited:'Ограниченный доступ',missing:'Проверить оригинал'}).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
 <select aria-label="Год" value={year} onChange={e=>{Y(e.target.value);if(init&&e.target.value)S('count')}}><option value="">{init?'Год запуска':'Год документа'}</option>
 {data.annual.map(a=><option key={a.year}>{a.year}</option>)}</select>
 <select aria-label="Раздел" value={scope} onChange={e=>F(e.target.value)}><option value="">{init?'Все форматы':'Оба листа'}</option>
 {(init?formats:[...new Set(data.documents.map(r=>r.sheet))]).map(x=><option key={x}>{x}</option>)}</select>
 <button className="reset" onClick={()=>{Q('');S('');F('');Y('')}}><X size={15}/>Сбросить</button></div>
 {!rows.length&&<p>Нет записей. Измените условия поиска.</p>}
 {rows.map(r=><Entry key={r.id} r={r} init={init} data={data} open={open}/>)}</Card>
}
function Method({data,open}){
 return <div className="method"><Card><h2>Год документа</h2>
 <p>Один код из двух листов — один документ. Сохраняем дату из таблицы, включая частичные даты. Для P07 это дата создания PDF. В отдельных записях дата относится к событию или редакции. ADD95 и ADD96 — два текста в одном файле.</p>
 <h2>Год запуска</h2><p>Для проекта берём начало работ, для соглашения — подписание, для серии диалогов — первую встречу. Многолетняя инициатива учитывается один раз. Подготовка, ежегодные отчёты, продления и новые заседания не добавляют запусков.</p>
 <p>Год относится к самой инициативе. Участие отдельной страны могло начаться позже. Региональные механизмы и стратегические партнёрства с цифровыми положениями включены в общий итог. Самостоятельно подписанные соглашения внутри широкой рамки имеют свой код.</p>
 <h2>Проверка</h2><p>Старые коды групп сохранены для поиска. Новые связи заданы вручную. Один документ может описывать несколько инициатив. Метки доступа показывают способ получения материала и не означают, что весь текст прочитан.</p>
 {Object.entries(data.coverage).map(([k,v])=><div className="line" key={k}>{k}<b>{v}</b></div>)}
 <div className="links"><button onClick={()=>open(2,'','limited')}>Проверить доступ</button><button onClick={()=>open(1,'','review')}>Неустановленные запуски</button></div>
 </Card></div>
}
export default function Home(){
 const [data,set]=useState(),[view,V]=useState({tab:0})
 useEffect(()=>{fetch('/api/results',{cache:'no-store'}).then(r=>r.json()).then(set).catch(()=>set({error:'Не удалось получить данные.'}))},[])
 function open(tab,year='',status='',q=''){V({tab,year,status,q});window.scrollTo(0,0)}
 const t=view.tab
 return <><header><nav><strong><BookOpenText size={23}/>Япония и ЮВА</strong><div>{tabs.map((s,i)=><button aria-pressed={t===i} key={s} onClick={()=>open(i)}>{s}</button>)}</div></nav></header>
 <main><div className="eyebrow">2019 — 2026 <i/> ИИ и кибербезопасность</div>
 <h1>{['Документы и инициативы','Запуски инициатив','Источники исследования','Правила подсчёта'][t]}</h1>
 <p className="intro">{['Сотрудничество Японии с Вьетнамом и Сингапуром в двусторонних и многосторонних форматах','Раскройте запись, чтобы проверить дату запуска и связанные публикации.','Поиск по названию, описанию, издателю и кодам групп или инициатив.','Единицы анализа и основания для включения в годовые итоги.'][t]}</p>
 {!data?<p>Загрузка данных…</p>:data.error?<p role="alert">{data.error}</p>:t===0?<Overview data={data} open={open}/>:t===3?<Method data={data} open={open}/>:<Catalog key={JSON.stringify(view)} tab={t} data={data} initial={view} open={open}/>}
 </main></>
}
