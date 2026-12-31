import Link from 'next/link'
import {ArrowUpRight,Files,Flag,CalendarDays} from 'lucide-react'
import {Card} from '../card'
import {Chart} from './AnnualChart'
import {series,url} from '../lib/catalog.mjs'

export function Overview({data,open,params}){
 const period=params.period
 const scope=(initiative,year)=>({period,year,status:initiative?'count':undefined})
 const review=[
  ['Уточнить год запуска',data.review,'initiatives','review'],
  ['Проверить оригиналы',data.limited,'documents','limited'],
  ['Документы без привязки',data.context,'documents','context'],
  ['Инициативы до 2019 года',data.earlier,'initiatives','earlier']
 ]
 return <>
  <p className="intro">Сотрудничество Японии с Вьетнамом и Сингапуром в области ИИ и кибербезопасности</p>
  <div className="metrics">
   <Link href={url('documents',scope(false))}><span><Files/>Документы</span><strong>{data.documents}</strong><ArrowUpRight/></Link>
   <Link href={url('initiatives',scope(true))}><span><Flag/>Запуски инициатив</span><strong>{data.starts}</strong><ArrowUpRight/></Link>
   <div><span><CalendarDays/>Период анализа</span><strong>{period?'06.2019 – 10.2026':'2019 – 2026'}</strong></div>
  </div>
  <div className="panels">
   <Card><h2>Динамика по годам</h2>
    <div className="legend">{series.map(l=><span key={l}>{l}</span>)}</div>
    <Chart data={data} open={(target,{year})=>open(target,scope(target==='initiatives',year))}/>
   </Card>
   <Card className="totals"><h2>Годовые итоги</h2>
    <table><thead><tr><th>Год</th><th>Документы</th><th>Запуски</th></tr></thead><tbody>
     {data.annual.map(x=><tr key={x.year}><td>{x.year}</td><td><Link href={url('documents',scope(false,x.year))}>{x.documents}</Link></td>
     <td><Link href={url('initiatives',scope(true,x.year))}>{x.starts}</Link></td></tr>)}
    </tbody><tfoot><tr><td>Всего</td><td>{data.documents}</td><td>{data.starts}</td></tr></tfoot></table>
   </Card>
  </div>
  {period&&<p className="exclusions">За пределами периода диплома
   {data.excluded.documents.map(k=><Link key={k} href={url('documents',{},k)}>Документ {k}</Link>)}
   {data.excluded.starts.map(k=><Link key={k} href={url('initiatives',{},k)}>Запуск {k}</Link>)}</p>}
  <Card className="checks"><h2>Проверка всего корпуса</h2>
   <div>{review.map(([label,count,target,status])=><Link key={label} href={url(target,{status})}>{label}<b>{count}</b><ArrowUpRight/></Link>)}</div>
  </Card>
 </>
}
