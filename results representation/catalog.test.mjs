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



test('Empty annual years remain selectable',()=>{
 for(const view of ['documents','initiatives'])
  assert.equal(query({...data,annual:[{year:2024}]},{view,year:'2024'}).total,0)
})
test('Evidence validation and preferred CSV link',()=>{
 const copy=structuredClone(data)
 const p={view:'participation',status:'confirmed'}
 const doc=copy.documents[1]
 doc.url='https://example.org/main'
 for(const alt of ['', 'https://example.org/alt']){
  doc.alt=alt
  assert.ok(query(copy,{...p,format:'csv'}).includes(alt||doc.url))
 }
 const e=copy.initiatives[0].participation['Вьетнам']
 for(const date of ['2025-02-29',{},'2025-13']){
  e.date=date
  assert.equal(query(copy,p).total,0)
 }
 e.date='2024-02-29'
 assert.equal(query(copy,p).total,1)
 e.role='  '
 assert.equal(query(copy,p).total,0)
})

test('Direct and thematic links are distinct by document and by initiative',()=>{
 const copy=structuredClone(data)
 copy.documents[0].contextLinks={V01:'Общая тема'}
 copy.documents[1].initiatives.push('V01')
 copy.documents[1].contextLinks={V01:'Общая тема'}
 const p={view:'documents',status:'thematic'}
 assert.equal(query(copy,p).total,1)
 assert.equal(query(copy,{...p,status:'direct'}).total,23)
 assert.equal(query(copy,{...p,initiative:'V01'}).total,2)
 assert.equal(query(copy,{...p,initiative:'A08'}).total,0)
 assert.ok(query(copy,{...p,format:'csv'}).includes('V01 — Общая тема'))
 copy.initiatives[0].contextLinks={D1:'Тема'}
 assert.equal(query(copy,{view:'participation',status:'confirmed'}).total,0)
})

test('Audit shows confirmed codes only and distinguishes normative and adjacent links',()=>{
 const d=structuredClone(data)
 Object.assign(d.documents[0],{audit:[],contextLinks:{V01:'Тема'},note:'Без подтверждения'})
 Object.assign(d.documents[1],{audit:['A08'],basisLinks:{A08:'D3'},note:'Основа'})
 Object.assign(d.documents[2],{audit:['V01'],supplements:['V01'],note:'Программа'})
 const view='documents'
 const audit=query(d,{view,status:'audit',dir:'asc'})
 assert.deepEqual(audit.rows.map(r=>r.codes),[[],['A08'],['V01']])
 for(const status of ['basis','supplement','thematic'])assert.equal(query(d,{view,status}).total,1)
 assert.equal(query(d,{view,status:'direct'}).total,21)
 assert.match(query(d,{view,status:'basis',format:'csv'}),/A08 — D3/)
})
