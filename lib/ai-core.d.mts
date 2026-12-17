export const AI_FEATURES:string[]; export const DEFAULT_PLAN_CREDITS:Record<string,number>;
export function aiConfig(env?:any):any; export function validateAiInput(text:any,cfg?:any):any;
export function creditsForTokens(a?:number,b?:number):number; export function estimateCostUsd(a?:number,b?:number,cfg?:any):number;
export function reserveEstimate(a:number,b:number):number; export function parseStructured(t:string):any;
export function createAnthropicProvider(o:{apiKey?:string,model?:string,fetchImpl?:any,timeoutMs?:number}):any;
export function summariseUsage(events?:any[],account?:any):any;

export function createOpenAiProvider(o:any):any;
export function createAiProvider(cfg:any,env?:any):any;
export function resendConfig(env?:any):any;
