export const statuses={count:'Запуск в периоде',earlier:'До 2019 года',review:'Год не установлен'}
export const formats=['Вьетнам','Сингапур','АСЕАН','Другие форматы']
export const tabs=['По годам','Инициативы','Документы','Методика']
export const series=['Документы','Новые инициативы']
export const pages=['overview','initiatives','documents','method']

export function filterRows(data,{init,year='',scope='',status='',q='',exactId=''}) {
 return (init?data.initiatives:data.documents).filter(r=>{
 if(exactId && r.id!==exactId)return false
 if(year&&r.year!==Number(year))return false
 if(scope&&(init?r.scope:r.sheet)!==scope)return false
 if(init&&status&&r.status!==status)return false
 if(!init&&status==='context'&&!r.context)return false
 if(!init&&status==='limited'&&!['Проверить оригинал','Фрагмент в поиске'].includes(r.access))return false
 if(!init&&status==='missing'&&r.access!=='Проверить оригинал')return false
 const words=init?[r.id,r.name,r.note,...r.documents]:[r.id,r.title,r.summary,r.publisher,r.field,...r.initiatives,...r.groups]
 return words.join(' ').toLowerCase().includes(q.trim().toLowerCase())
 })
}
