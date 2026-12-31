import assert from 'node:assert/strict'
import test from 'node:test'
import {filterRows} from './app/lib/catalog.mjs'
import {serializeCsv} from './app/lib/csv.mjs'

test('Exact navigation and free search are independent',()=>{
 const data={initiatives:[{id:'A08',documents:['ADD61']},{id:'V01',documents:['JICA08']}]}
 const select=params=>filterRows(data,{init:true,...params}).map(r=>r.id)
 assert.deepEqual(select({exactId:'A08',q:'A08'}),['A08'])
 assert.deepEqual(select({q:'jica08'}),['V01'])
 assert.deepEqual(select({q:''}),['A08','V01'])
})
test('CSV preserves delimiters, line breaks, escaping and formula protection',()=>{
 assert.equal(serializeCsv([['a;"b','c\nd'],['=1','+1','-1','@1']]),
  "\ufeff\"a;\"\"b\";\"c\nd\"\r\n\"'=1\";\"'+1\";\"'-1\";\"'@1\"")
})
