import {NextResponse} from 'next/server';
// @ts-ignore pure JS core
import {aiConfig} from '@/lib/ai-core.mjs';
export async function GET(){const c=aiConfig();return NextResponse.json({provider:c.provider,model:c.model,configured:c.configured,aiStatus:c.status});}
