import {Card} from '../card'
import {Chart} from './AnnualChart'
import {ArrowUpRight,Download,FileText,Flag,CircleHelp} from 'lucide-react'
import {series} from '../lib/catalog.mjs'
import {saveCSV} from '../lib/csv.mjs'
export function Overview({data,open}){
 const annual=data.annual
 const study=data.study
 const count=data.status.count||0
 const items=[[FileText,data.documents.length,'Документы','documents'],[Flag,count,'Новые инициативы','initiatives'],[CircleHelp,data.status.review||0,'Уточнить запуск','initiatives','review']]
 return <>
 <div className="stats">{items.map(([Icon,n,title,t,s])=><button key={title} onClick={()=>open(t,{status:s})}>
  <Icon size={20}/><span>{title}</span><b>{n}</b><ArrowUpRight size={17}/></button>)}</div>
 <div className="panels">
 <Card><h2>Динамика за восемь лет</h2><div className="legend">{series.map(l=><span key={l}>{l}</span>)}</div>
 <Chart data={data} open={open}/><p className="hint">Выберите столбец, чтобы открыть записи за год.</p></Card>
 <Card><div className="line"><h2>Годовые итоги</h2><button className="save" onClick={()=>saveCSV('Динамика',[['Год',...series],...annual.map(x=>[x.year,x.documents,x.starts])])}><Download size={15}/>CSV</button></div>
 <table><thead><tr><th>Год</th><th>Документы</th><th>Запуски</th></tr></thead><tbody>{annual.map(x=>
 <tr key={x.year}><td>{x.year}</td><td><button onClick={()=>open('documents',{year:x.year})}>{x.documents}</button></td><td><button onClick={()=>open('initiatives',{year:x.year})}>{x.starts}</button></td></tr>)}</tbody>
 <tfoot><tr><td>Всего</td><td>{data.documents.length}</td><td>{count}</td></tr></tfoot></table></Card></div>
 {study&&<Card><div className="line"><h2>По плану исследования · июнь 2019 — октябрь 2026</h2>
 <button className="save" onClick={()=>saveCSV('Период исследования',[['Год',...series],...study.annual.map(x=>[x.year,x.documents,x.starts])])}><Download size={15}/>CSV</button></div>
 <p>Документов — <b>{data.documents.length-study.documents.length}</b>. Запусков — <b>{count-study.starts.length}</b>. Выше показана вся таблица за 2019–2026 годы.</p>
 <div className="links">{study.documents.map(k=><button key={k} onClick={()=>open('documents',{exactId:k})}>За рамками периода · документ {k}</button>)}
 {study.starts.map(k=><button key={k} onClick={()=>open('initiatives',{exactId:k})}>За рамками периода · запуск {k}</button>)}</div>
 </Card>}
 <Card><h2>Что вошло в подсчёт</h2>
 <p>Документ относится к году из таблицы, инициатива — только к году запуска. Включены двусторонние, региональные и другие международные форматы. Мероприятия одной программы и её повторные упоминания не увеличивают число запусков.</p>
 <div className="links"><button onClick={()=>open('initiatives',{status:'earlier'})}>Начались раньше · {data.status.earlier||0}</button>
 <button onClick={()=>open('documents',{status:'context'})}>Только контекст · {data.context}</button>
 <button onClick={()=>open('method')}>Как считали <ArrowUpRight size={14}/></button></div></Card>
 </>
}
