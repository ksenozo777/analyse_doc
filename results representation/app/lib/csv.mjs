export function serializeCsv(rows){
 const quote=v=>{let s=String(v??''); if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 return '\ufeff'+rows.map(row=>row.map(quote).join(';')).join('\r\n') 
}

export function saveCSV(name,rows){
 const url=URL.createObjectURL(new Blob([serializeCsv(rows)],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url
 a.download=name+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}
