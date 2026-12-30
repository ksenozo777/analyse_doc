import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import path from 'node:path'

export async function GET(req){
 const q=new URL(req.url).searchParams
 const args=['country','field','year','publisher','sheet','groups'].map(k=>q.get(k)||'')
 const cwd=path.resolve('..','analyzer')
 const python=path.join(cwd,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python')
 try{
  const {stdout}=await promisify(execFile)(python,['research.py','report',...args],{cwd,maxBuffer:32*1024*1024,timeout:30000})
  return Response.json(JSON.parse(stdout),{headers:{'Cache-Control':'no-store'}})
 }catch{
  return Response.json({error:'Проверьте окружение Python и импорт в SQLite.'},{status:500})
 }
}


