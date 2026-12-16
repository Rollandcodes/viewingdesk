import Dashboard from '../Dashboard';
export default async function Page({params}:{params:Promise<{section:string}>}){const {section}=await params; return <Dashboard initial={section}/>}
