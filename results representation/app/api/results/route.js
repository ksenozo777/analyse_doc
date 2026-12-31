import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import path from 'node:path'
import {query,QueryError} from '../../lib/query.mjs'

export const dynamic='force-dynamic'
export const runtime='nodejs'

export async function GET(request){
 const cwd=path.resolve('..','analyzer')
 const python=path.join(cwd,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python')
 const headers={'Cache-Control':'no-store'}
 try{
  const {stdout}=await promisify(execFile)(python,['annual.py','report'],{
   cwd,maxBuffer:16*1024*1024,timeout:20000,windowsHide:true
  })
  const snapshot=JSON.parse(stdout)
  const params=new URL(request.url).searchParams
  if(!params.size)return Response.json(snapshot,{headers})
  const result=query(snapshot,Object.fromEntries(params))
  if(typeof result==='string')return new Response(result,{headers:{...headers,
   'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="'+(params.get('view')||'overview')+'.csv"'}})
  return Response.json(result,{headers})
 }catch(error){
  if(error instanceof QueryError)return Response.json({error:error.message},{status:error.status,headers})
  return Response.json({error:'Не удалось прочитать расчёт. Проверьте окружение Python и выполните annual.py build.'},{status:503,headers})
 }
}
