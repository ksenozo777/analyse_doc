export const titles={overview:'Обзор',documents:'Документы',initiatives:'Инициативы',participation:'Участие стран',method:'Методика'}
export const statuses={count:'Запуск в периоде',earlier:'До 2019 года',review:'Год не установлен'}
export const series=['Документы','Запуски инициатив']
export const columns={
 documents:{id:'Код',date:'Дата',title:'Документ',publisher:'Издатель',field:'Тематика',links:'Связи'},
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
