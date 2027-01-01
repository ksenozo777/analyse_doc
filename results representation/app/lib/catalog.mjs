export const titles={overview:'Обзор',documents:'Документы',initiatives:'Инициативы',participation:'Участие стран',method:'Методика'}
export const statuses={count:'Запуск в 2019–2026',earlier:'Действовала до 2019',review:'Запуск не датирован',supplement:'Вне подсчёта запусков'}
export const linkLabels={
 direct:'Прямая связь',basis:'Нормативная основа',supplement:'Смежная инициатива',
 thematic:'Тематическая связь',context:'Без привязки'
}
export function linkType(doc,id){
 const ids=id?doc.initiatives.filter(k=>k===id):doc.initiatives
 const kinds=ids.map(k=>doc.contextLinks?.[k]?'thematic':doc.basisLinks?.[k]?'basis':
  doc.supplements?.includes(k)?'supplement':'direct')
 return Object.keys(linkLabels).find(k=>kinds.includes(k))||'context'
}
export function launchLabel(item){
 if(item.year)return String(item.year)
 if(item.status==='supplement'&&item.eventDate)return 'Событие '+item.eventDate
 if(item.knownBy)return 'Не позднее '+item.knownBy
 return item.status==='earlier'?'До 2019':'Не установлен'
}

export const series=['Документы','Запуски инициатив']
export const columns={
 documents:{id:'Код',date:'Дата',title:'Документ',publisher:'Издатель',field:'Тематика',links:'Инициативы'},
 initiatives:{id:'Код',year:'Запуск',name:'Инициатива',scope:'Формат',status:'Статус',links:'Документы'},
 participation:{id:'Код',name:'Инициатива',country:'Страна',date:'Дата сведений',role:'Роль',source:'Источник'}
}
export function url(view,params={},id=''){
 const query=new URLSearchParams()
 for(const [k,v] of Object.entries(params))if(v!=null&&v!=='')query.set(k,v)
 return (view==='overview'?'/':'/'+view)+(id?'/'+encodeURIComponent(id):'')+(query.size?'?'+query:'')
}
export function csvUrl(view,params){
 const query=new URLSearchParams({...params,view,format:'csv'})
 query.delete('page')
 query.delete('id')
 return '/api/results?'+query
}

export function listContext(view,{from,...filters}){
 const origin=['documents','initiatives','participation'].includes(from)?from:view
 return {origin,filters,relatedParams:{...filters,from:origin}}
}
