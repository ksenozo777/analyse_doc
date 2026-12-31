import Page from '../../page'
import {notFound} from 'next/navigation'
export default async function Section({params}){
 const {section,id}=await params
 if(!['documents','initiatives','participation','method'].includes(section)||
    (id&&(!['documents','initiatives'].includes(section)||id.length!==1)))notFound()
 return <Page/>
}
