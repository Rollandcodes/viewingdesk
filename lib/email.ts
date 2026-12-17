// Server-only email via Resend. Both env vars are required; otherwise the
// caller falls back to manual delivery (copy invite link). Never log the
// message body — invitation emails contain a single-use token link.
export async function emailAlert(to:string,subject:string,text:string){
 const key=process.env.RESEND_API_KEY||process.env.RESEND_KEY, from=process.env.ALERT_FROM_EMAIL||process.env.RESEND_FROM_EMAIL||'ViewingDesk <onboarding@resend.dev>';
 if(!key||!from) return {stub:true,ok:false,configured:false};
 try{
  const r=await fetch('https://api.resend.com/emails',{method:'POST',
   headers:{Authorization:`Bearer ${key}`,'content-type':'application/json'},
   body:JSON.stringify({from,to,subject,text})});
  // Do not surface provider error bodies to clients/logs (may echo addresses).
  return {stub:false,configured:true,ok:r.ok,status:r.status};
 }catch{
  return {stub:false,configured:true,ok:false,status:0};
 }
}
