import assert from 'node:assert/strict'
import test from 'node:test'
import {query,QueryError} from './app/lib/query.mjs'
import {serializeCsv} from './app/lib/csv.mjs'

const data={
 documents:Array.from({length:24},(_,i)=>({
  id:'D'+i,date:'2025-01-'+String(i+1).padStart(2,'0'),year:2025,publisher:'A / B',
  title:'Документ '+i,groups:['G'],initiatives:[i%2?'A08':'V01'],field:'ИИ',access:'Веб-версия'
 })),
 initiatives:[{id:'A08',year:2025,scope:'АСЕАН',status:'count',documents:['D1'],source:'D1',
                participation:{'Вьетнам':{date:'2026',source:'D1',role:'Организатор'}}},
              {id:'V01',status:'earlier',documents:['JICA08']}],
 study:{starts:[],documents:['D0'],annual:[]}
}

test('Exact links and free searches are independent',()=>{
 const view='initiatives'
 assert.equal(query(data,{view,id:'A08'}).record.id,'A08')
 assert.equal(query(data,{view,q:'jica08'}).rows[0].id,'V01')
 assert.throws(()=>query(data,{view,id:'missing'}),e=>e.status===404)
})
test('Filters precede sorting, pagination and whole-selection CSV',()=>{
 const p={view:'documents',initiative:'A08',group:'G',publisher:'B',sort:'id',dir:'asc',size:'10',page:'2'}
 const result=query(data,p)
 assert.equal(result.total,12)
 assert.deepEqual(result.rows.map(r=>r.id),['D21','D23'])
 const csv=query(data,{...p,format:'csv'}).split('\r\n')
 assert.equal(csv.length,13)
 assert.ok(csv[1].startsWith('"D1";'))
 assert.equal(query(data,{view:'documents',period:'study'}).total,23)
})
test('Pending participation and malformed queries',()=>{
 assert.equal(query(data,{view:'participation',status:'pending'}).rows[0].country,'Сингапур')
 assert.equal(query(data,{view:'participation',country:'Вьетнам'}).rows[0].role,'Организатор')
 for(const invalid of [{page:'-1'},{size:'123'},{dir:'bad'},{sort:'constructor'},{field:'bad'}])
  assert.throws(()=>query(data,{view:'documents',...invalid}),QueryError)
})
test('CSV preserves delimiters, line breaks, escaping and formula protection',()=>{
 assert.equal(serializeCsv([['a;"b','c\nd'],['=1','+1','-1','@1']]),
  "\ufeff\"a;\"\"b\";\"c\nd\"\r\n\"'=1\";\"'+1\";\"'-1\";\"'@1\"")
})


