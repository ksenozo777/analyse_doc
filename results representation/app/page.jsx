import {Suspense} from 'react'
import Workspace from './components/Workspace'

export default function Page(){
 return <Suspense fallback={<p className="notice">Загрузка…</p>}><Workspace/></Suspense>
}
