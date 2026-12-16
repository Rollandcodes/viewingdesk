import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {buildNotifications,recipientsFor,dedupeNotifications,unreadCount,markRead,markAllRead,archiveNotification,reminderEvents,normalizePreferences,activityFromEvents,externalDelivery,relativeTime} from '../lib/notifications.mjs';
const members=[{user_id:'o1',role:'owner',status:'active'},{user_id:'m1',role:'manager',status:'active'},{user_id:'a1',role:'agent',status:'active'},{user_id:'a2',role:'agent',status:'suspended'}];
test('role-aware recipients: owner/manager agency-wide, agent only assigned, actor excluded, suspended excluded',()=>{
 assert.deepEqual(recipientsFor({members,actorId:'m1',assigneeId:'a1'}).sort(),['a1','o1']);
 assert.deepEqual(recipientsFor({members,actorId:'o1',assigneeId:'a1',agencyWide:false}),['a1']);
 assert.ok(!recipientsFor({members,assigneeId:'a2'}).includes('a2'));
});
test('build + dedupe + preferences',()=>{
 const ev={agencyId:'A',kind:'lead.assigned',category:'assignments',title:'Assigned',assigneeId:'a1',agencyWide:false,dedupeKey:'x:1'};
 const rows=buildNotifications(ev,members,{});assert.equal(rows.length,1);assert.equal(rows[0].user_id,'a1');
 assert.equal(buildNotifications(ev,members,{a1:{assignments:false}}).length,0);
 assert.equal(dedupeNotifications([...rows,...rows]).length,1);
 assert.deepEqual(normalizePreferences({viewings:false,bogus:true}).viewings,false);
});
test('read/unread/archive',()=>{
 let rows=[{id:'1'},{id:'2',read_at:'2026-01-01'}];assert.equal(unreadCount(rows),1);
 rows=markRead(rows,'1');assert.equal(unreadCount(rows),0);
 rows=archiveNotification(markAllRead([{id:'3'}]),'3');assert.equal(unreadCount(rows),0);assert.ok(rows[0].archived_at);
});
test('reminders: unanswered, viewing soon, follow-up overdue/due-soon, dedupe day bucket tz',()=>{
 const now=new Date('2026-12-16T10:00:00Z');
 const data={leads:[{id:'l1',name:'Ana',status:'new',created_at:'2026-12-14T10:00:00Z',assigned_agent_id:'a1'}],
  viewings:[{id:'v1',lead_id:'l1',status:'confirmed',time_utc:'2026-12-16T20:00:00Z',agent_id:'a1'}],
  follow_ups:[{id:'f1',lead_id:'l1',message:'Call',due_utc:'2026-12-16T09:00:00Z',assigned_agent_id:'a1'},
              {id:'f2',lead_id:'l1',message:'Email',due_utc:'2026-12-17T09:00:00Z',assigned_agent_id:'a1'},
              {id:'f3',lead_id:'l1',message:'Done',due_utc:'2026-12-15T09:00:00Z',completed_at:'2026-12-15T10:00:00Z'}]};
 const ev=reminderEvents(data,now,'Asia/Famagusta');
 assert.deepEqual(ev.map(e=>e.kind).sort(),['follow_up.due_soon','follow_up.overdue','lead.unanswered','viewing.reminder']);
 assert.ok(ev.every(e=>e.dedupeKey.includes('2026-12-16')));
 assert.equal(reminderEvents({leads:[{id:'l2',name:'Bo',status:'contacted',created_at:'2026-12-01T00:00:00Z'}]},now).length,0);
});
test('activity timeline actor names + agent visible scope',()=>{
 const ev=[{actor:'m1',action:'leads.updated',entity:'leads',entity_id:'l1',created_at:'2026-12-16T10:00:00Z',detail:{text:'Mia assigned this enquiry to Ana'}},
           {actor:'o1',action:'leads.created',entity:'leads',entity_id:'secret',created_at:'2026-12-16T11:00:00Z',detail:{text:'Other lead'}}];
 const mem=[{user_id:'m1',display_name:'Mia',role:'manager'}];
 assert.equal(activityFromEvents(ev,mem,new Set(['l1'])).length,1);
 assert.match(activityFromEvents(ev,mem)[1].text,/Mia assigned/);
});
test('external delivery honest + relative time',()=>{
 assert.match(externalDelivery({}).label,/not active/);assert.equal(externalDelivery({}).whatsapp,false);
 assert.equal(relativeTime('2026-12-16T09:59:30Z',new Date('2026-12-16T10:00:00Z')),'just now');
});
test('migration 010 recipient RLS, dedupe, prefs, activity, invite accept',()=>{
 const m=fs.readFileSync(new URL('../supabase/migrations/010_notifications.sql',import.meta.url),'utf8');
 for(const s of [/notifications_read/,/user_id=auth\.uid\(\) and is_member\(agency_id\)/,/notifications_dedupe_idx/,
  /notification_preferences/,/activity_events/,/actor_id=auth\.uid\(\)/,/invitation\.accepted/,/Rollback/])assert.match(m,s);
 assert.doesNotMatch(m,/disable row level security/i);
});
test('server wiring: crud/enquiry events, notifications API isolation, UI bell/centre/prefs',()=>{
 const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
 assert.match(read('../app/api/crud/[resource]/route.ts'),/notifyCrud/);
 assert.match(read('../app/api/crud/[resource]/[id]/route.ts'),/notifyCrud/);
 assert.match(read('../app/api/enquiry/route.ts'),/New enquiry received/);
 const api=read('../app/api/notifications/route.ts');
 for(const s of ['generateReminders','mark_all_read','preferences','settings_changed',"eq('user_id',c.user.id)",'Not a member'])assert.ok(api.includes(s),s);
 const ui=read('../app/dashboard/Dashboard.tsx');
 for(const s of ['Notification centre','bell-count','Mark all read','Notification preferences','Activity timeline','relativeTime'])assert.ok(ui.includes(s),s);
 const notify=read('../lib/notify.ts');
 for(const s of ['lead.reassigned','viewing.','follow_up.completed','invitation.sent','member.role_changed'])assert.ok(notify.includes(s),s);
});
