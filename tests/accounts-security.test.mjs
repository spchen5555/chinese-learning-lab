import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const s1='10000000-0000-0000-0000-000000000001',s2='10000000-0000-0000-0000-000000000002',teacher='20000000-0000-0000-0000-000000000001';
const db=new PGlite();
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;`);
await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
await db.exec(`insert into auth.users values ('${s1}','{"display_name":"Student One","role":"teacher"}'),('${s2}','{"display_name":"Student Two"}'),('${teacher}','{"display_name":"Teacher"}');insert into public.teacher_classes values ('${teacher}','chinese1');`);
async function as(id,fn){await db.exec(`set role authenticated;set request.jwt.claim.sub='${id}';`);try{return await fn()}finally{await db.exec('reset role;reset request.jwt.claim.sub;')}}
const answers=Array(15).fill('');answers[0]='Fifty-six';answers[2]='   ';
async function save(value=answers){return db.query('select * from public.save_work($1,$2::jsonb)',['chinese1-unit2-listening-01',JSON.stringify(value)])}
test('account permissions and server-owned progress',async()=>{
 await as(s1,async()=>{
  await db.query("select public.request_enrollment('chinese1')");
  assert.equal((await db.query('select * from public.teacher_classes')).rows.length,0,'metadata must not grant teacher permissions');
  await assert.rejects(save(),/approval/);
  await assert.rejects(db.query('update public.enrollments set approved=true'),/permission denied/);
  await assert.rejects(db.query('insert into public.teacher_classes values ($1,$2)',[s1,'chinese1']),/permission denied/);
 });
 await as(s2,async()=>{await db.query("select public.request_enrollment('chinese1')");await db.query("select public.request_enrollment('ap')");await assert.rejects(db.query('select public.approve_enrollment($1,$2)',[s1,'chinese1']),/Teacher access/)});
 await as(teacher,async()=>{
  assert.equal((await db.query('select * from public.enrollments')).rows.length,2,'teacher sees only assigned class enrollments');
  await db.query('select public.approve_enrollment($1,$2)',[s1,'chinese1']);
  await assert.rejects(db.query('select public.approve_enrollment($1,$2)',[s2,'ap']),/Teacher access/);
 });
 await as(s1,async()=>{
  const result=await save();assert.equal(result.rows[0].completed,1);assert.equal(result.rows[0].student_id,s1);
  await assert.rejects(save(['short']),/Wrong number/);
  await assert.rejects(save(Array(15).fill(null)),/Answers must be text/);
  await assert.rejects(save(Array(15).fill('x'.repeat(4001))),/4000/);
  await assert.rejects(db.query('update public.work set completed=15'),/permission denied/);
  assert.equal((await db.query('select * from public.profiles')).rows.length,1);
 });
 await as(s2,async()=>{assert.equal((await db.query('select * from public.work')).rows.length,0);assert.equal((await db.query('select * from public.profiles')).rows.length,1)});
 await as(teacher,async()=>{const w=(await db.query('select * from public.work')).rows;assert.equal(w.length,1);assert.equal(w[0].answers[0],'Fifty-six')});
 await db.exec('set role anon;');try{await assert.rejects(db.query('select * from public.work'),/permission denied/);await assert.rejects(db.query('select public.request_enrollment($1)',['chinese1']),/permission denied/)}finally{await db.exec('reset role;')}
});
