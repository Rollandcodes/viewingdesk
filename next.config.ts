import type {NextConfig} from 'next'; const c:NextConfig={async rewrites(){return{beforeFiles:[{source:'/',destination:'/landing.html'}],afterFiles:[],fallback:[]}}}; export default c;
