import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import path from 'node:path'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const cwd = path.resolve('..','analyzer')
  const python = path.join(cwd,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python')
  try {
    const {stdout} = await promisify(execFile)(python,['annual.py','report'],{
      cwd, maxBuffer:16*1024*1024, timeout:20000, windowsHide:true
    })
    return Response.json(JSON.parse(stdout),{headers:{'Cache-Control':'no-store'}})
  } catch {
    return Response.json({error:'Не удалось прочитать расчёт. Проверьте окружение Python и выполните annual.py build.'},{status:503})
  }
}
