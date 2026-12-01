/* Student and teacher data access is enforced by PostgreSQL RLS, not page visibility. */
(function(){
'use strict';
const script=document.currentScript;
const root=new URL('../../',script.src);
const classes=Object.freeze({'chinese1':'Chinese 1','chinese2':'Chinese 2 / 2H','chinese3h':'Chinese 3H','chinese4h':'Chinese 4H','ap':'AP Chinese'});
const config=window.CLL_CONFIG||{};
const configured=Boolean(/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.supabaseUrl)&&config.publishableKey);
const client=configured&&window.supabase?window.supabase.createClient(config.supabaseUrl,config.publishableKey,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
const $=id=>document.getElementById(id);
function url(path){return new URL(path,root).href}
function message(text,error=false){const box=$('message');if(box){box.textContent=text;box.hidden=!text;box.classList.toggle('error',error)}}
function check(error){if(error)throw error}
async function user(){if(!client)throw Error('Student accounts are not activated yet. Please use your current class link.');const {data,error}=await client.auth.getUser();check(error);return data.user}
async function rows(table,select='*'){
 const result=[];const orders={profiles:['id'],teacher_classes:['teacher_id','class_id'],enrollments:['student_id','class_id'],activities:['id'],work:['student_id','activity_id']};
 for(let offset=0;;offset+=500){let query=client.from(table).select(select);for(const key of orders[table]||['id'])query=query.order(key);const {data,error}=await query.range(offset,offset+499);check(error);result.push(...(data||[]));if(!data||data.length<500)return result}
}
async function rpc(name,args){const {data,error}=await client.rpc(name,args);check(error);return data}
function element(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
async function signout(){if(!client)return;const {error}=await client.auth.signOut({scope:'local'});check(error);location.assign(url('accounts/login.html'))}
async function requireUser(){if(!client)throw Error('Student accounts are not activated yet.');let u;try{u=await user()}catch(e){if(e.status===401||e.status===403){location.replace(url('accounts/login.html'));return null}throw e}if(!u){location.replace(url('accounts/login.html'));return null}return u}
async function enroll(classId){return rpc('request_enrollment',{p_class_id:classId})}
async function loginPage(){
 let classId=document.body.dataset.class||new URLSearchParams(location.search).get('class')||'chinese1';if(!classes[classId])classId='chinese1';
 const teacher=new URLSearchParams(location.search).get('role')==='teacher';
 $('classTitle').textContent=teacher?'Teacher login':classes[classId];
 $('signupTab').hidden=teacher;
 let mode='login';
 const setMode=m=>{mode=m;$('nameField').hidden=m!=='signup';$('displayName').required=m==='signup';$('confirmField').hidden=m==='login'||m==='forgot';$('confirmPassword').required=m==='signup'||m==='reset';$('passwordField').hidden=m==='forgot';$('password').required=m!=='forgot';$('emailField').hidden=m==='reset';$('email').required=m!=='reset';$('password').autocomplete=m==='signup'||m==='reset'?'new-password':'current-password';$('submit').textContent=({login:'Log in',signup:'Create account',forgot:'Send reset link',reset:'Save new password'})[m];$('loginTab').setAttribute('aria-pressed',m==='login');$('signupTab').setAttribute('aria-pressed',m==='signup');message('')};
 $('loginTab').onclick=()=>setMode('login');$('signupTab').onclick=()=>setMode('signup');$('forgot').onclick=()=>setMode('forgot');
 if(!client){message('Student accounts are being prepared. Sign-up and login will open after the teacher activates the account service.');$('submit').disabled=true;return}
 client.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY')setMode('reset')});
 $('authForm').onsubmit=async e=>{e.preventDefault();$('submit').disabled=true;message('');try{
  const email=$('email').value.trim();const password=$('password').value;
  if((mode==='signup'||mode==='reset')&&password!==$('confirmPassword').value)throw Error('Your passwords do not match.');
  if(mode==='forgot'){const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:url('accounts/login.html?class='+classId)});check(error);message('If this email has an account, a password reset link will be sent.');return}
  if(mode==='reset'){const {error}=await client.auth.updateUser({password});check(error);await client.auth.signOut({scope:'local'});setMode('login');message('Password updated. Please log in.');return}
  if(mode==='signup'){const {data,error}=await client.auth.signUp({email,password,options:{data:{display_name:$('displayName').value.trim()},emailRedirectTo:url('accounts/login.html?class='+classId)}});check(error);if(!data.session){message('Check your email to confirm your account, then return here to log in.');$('password').value='';$('confirmPassword').value='';return}}
  else{const {error}=await client.auth.signInWithPassword({email,password});check(error)}
  if(!teacher)await enroll(classId);
  location.assign(url(teacher?'teacher/index.html':'accounts/dashboard.html?class='+classId));
 }catch(err){message(err.message||'Unable to sign in. Please try again.',true)}finally{$('submit').disabled=false}};
}
async function studentPage(){const u=await requireUser();if(!u)return;const profiles=await rows('profiles');const profile=profiles.find(p=>p.id===u.id);$('studentHeading').textContent='Welcome, '+(profile?.display_name||'student');$('logout').onclick=()=>signout().catch(e=>message(e.message,true));
 const enrollments=await rows('enrollments');const activities=await rows('activities');const work=await rows('work');const list=$('classList');list.replaceChildren();
 for(const [id,name] of Object.entries(classes)){const enrollment=enrollments.find(x=>x.class_id===id);const card=element('section');card.className='card';card.append(element('h2',name));
  if(!enrollment){const button=element('button','Join this class');button.onclick=async()=>{button.disabled=true;try{await enroll(id);location.reload()}catch(e){message(e.message,true);button.disabled=false}};card.append(button)}
  else if(!enrollment.approved){card.append(element('p','Waiting for teacher approval. Your account is ready; class activities will unlock after approval.'))}
  else{const available=activities.filter(a=>a.class_id===id);if(!available.length)card.append(element('p','You are enrolled. Your teacher will add activities here.'));
   for(const activity of available){const saved=work.find(w=>w.activity_id===activity.id);card.append(element('h3',activity.title));const count=saved?.completed||0;card.append(element('p',`${count} / ${activity.total} responses entered`));const bar=element('progress');bar.value=count;bar.max=activity.total;bar.setAttribute('aria-label',activity.title+' response progress');card.append(bar);const link=element('a',saved?'Continue activity':'Start activity');link.href=url(activity.path);link.className='button';card.append(link);if(saved)card.append(element('p','Last saved: '+new Date(saved.updated_at).toLocaleString()))}}
  list.append(card)}
}
async function teacherPage(){const u=await requireUser();if(!u)return;$('logout').onclick=()=>signout().catch(e=>message(e.message,true));const permissions=await rows('teacher_classes');if(!permissions.length){message('This account has no teacher access. Teacher permissions must be assigned by the site administrator.',true);return}
 const allowed=permissions.map(p=>p.class_id);const select=$('classFilter');for(const id of allowed){const o=element('option',classes[id]);o.value=id;select.append(o)}
 async function refresh(){message('');$('refresh').disabled=true;try{const [profiles,enrollments,activities,work]=await Promise.all(['profiles','enrollments','activities','work'].map(t=>rows(t)));const selected=select.value;const filtered=enrollments.filter(e=>allowed.includes(e.class_id)&&(!selected||e.class_id===selected));$('studentCount').textContent=filtered.filter(e=>e.approved).length;$('pendingCount').textContent=filtered.filter(e=>!e.approved).length;const body=$('progressRows');body.replaceChildren();
 for(const enrollment of filtered){const profile=profiles.find(p=>p.id===enrollment.student_id);const tr=element('tr');tr.append(element('td',profile?.display_name||'Student'),element('td',classes[enrollment.class_id]));const progressCell=element('td');const detailCell=element('td');
 if(!enrollment.approved){progressCell.textContent='Awaiting approval';const approve=element('button','Approve student');approve.onclick=async()=>{approve.disabled=true;try{await rpc('approve_enrollment',{p_student_id:enrollment.student_id,p_class_id:enrollment.class_id});await refresh()}catch(e){message(e.message,true);approve.disabled=false}};detailCell.append(approve)}
 else{const available=activities.filter(a=>a.class_id===enrollment.class_id);if(!available.length)progressCell.textContent='No activities assigned';for(const a of available){const w=work.find(x=>x.student_id===enrollment.student_id&&x.activity_id===a.id);progressCell.append(element('p',`${a.title}: ${w?.completed||0} / ${a.total}`));const details=element('details');details.append(element('summary',a.title+' — view answers'));if(w){details.append(element('p','Last saved: '+new Date(w.updated_at).toLocaleString()));w.answers.forEach((answer,i)=>{const p=element('p',`${i+1}. ${answer||'(no response)'}`);p.className='answer-text';details.append(p)})}else details.append(element('p','Not started'));detailCell.append(details)}}tr.append(progressCell,detailCell);body.append(tr)}if(!filtered.length){const tr=element('tr'),td=element('td','No students in this view yet.');td.colSpan=4;tr.append(td);body.append(tr)}}catch(e){message(e.message,true)}finally{$('refresh').disabled=false}}
 select.onchange=refresh;$('refresh').onclick=refresh;await refresh();
}
// Used by activities. Credentials and all student answers stay out of the public repository.
window.CLL={classes,client,configured,user,requireUser,url,check,rpc,rows};
window.addEventListener('DOMContentLoaded',()=>{const page=document.body.dataset.accountPage;const fn={login:loginPage,student:studentPage,teacher:teacherPage}[page];if(fn)fn().catch(e=>message(e.message,true))});
})();
