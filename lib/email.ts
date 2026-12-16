export async function emailAlert(to:string,subject:string,text:string){
 if(!process.env.RESEND_API_KEY){console.log('[email stub]',to,subject,text); return {stub:true}}
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'content-type':'application/json'},body:JSON.stringify({from:process.env.ALERT_FROM_EMAIL,to,subject,text})});
 return {stub:false,ok:r.ok};
}
