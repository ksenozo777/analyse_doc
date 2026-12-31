import 'chart.js/auto'
import {Bar} from 'react-chartjs-2'
import {series} from '../lib/catalog.mjs'
const labels={
  id:'values',
  afterDatasetsDraw(chart){
    const c=chart.ctx
    c.save()
    c.font='bold 11px Arial'
    c.textAlign='center'
    chart.data.datasets.forEach((s,i)=>{
      if(!chart.isDatasetVisible(i))return
      c.fillStyle=i?'#ae422f':'#294164'
      chart.getDatasetMeta(i).data.forEach((b,j)=>c.fillText(s.data[j],b.x,b.y-7))
    })
    c.restore()
  }
}

export function Chart({data,open}){
  const years=data.annual.map(a=>a.year)
  return <div className="plot"><Bar aria-label="Годовые значения также приведены в таблице" plugins={[labels]}
    data={{labels:years,datasets:series.map((label,i)=>({
      label,data:data.annual.map(a=>i?a.starts:a.documents),backgroundColor:i?'#e16b53':'#344e79',
      borderRadius:4,maxBarThickness:32,categoryPercentage:.78,barPercentage:.9
    }))}}
    options={{maintainAspectRatio:false,animation:false,layout:{padding:{top:16}},
      plugins:{legend:{display:false}},onClick:(ev,els)=>{if(els.length)open(els[0].datasetIndex?'initiatives':'documents',{year:years[els[0].index]})},
      onHover:(ev,els)=>{ev.native.target.style.cursor=els.length?'pointer':'default'},
      scales:{y:{beginAtZero:true,grace:'8%',ticks:{precision:0},grid:{color:'#e9ecf1'},border:{display:false}},
              x:{ticks:{autoSkip:false,font:{size:11},maxRotation:45},grid:{display:false},border:{display:false}}}}}/></div>
}

