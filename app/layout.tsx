import './globals.css'; export const viewport={width:'device-width',initialScale:1,viewportFit:'cover' as const};
export const metadata={title:'ViewingDesk — Every property enquiry deserves a response',description:'Enquiry-to-viewing operating system for property agencies across Cyprus. EN/TR/RU/EL.'};
export default function Root({children}:{children:React.ReactNode}){return <html lang='en'><body>{children}</body></html>}
