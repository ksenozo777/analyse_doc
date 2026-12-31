export function serializeCsv(rows){
 const quote=v=>{let s=String(v??''); if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 return '\ufeff'+rows.map(row=>row.map(quote).join(';')).join('\r\n') 
}
