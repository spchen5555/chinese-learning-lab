(() => {
'use strict';
const $ = id => document.getElementById(id);
const token = sessionStorage.getItem('cll:ap:token');
const signedIn = sessionStorage.getItem('cll:ap:course') === 'signed-in';
const response = $('response'), start = $('start'), submit = $('submit'), retry = $('retry'), back = $('back-unit'), feedback = $('feedback'), connection = $('connection');
let active=false, submitting=false, submitted=false, pending=null;
const account = token?.split('.')[0];
const pendingKey='cll:ap:summer-plan:pending:'+account;
function status(message){feedback.textContent=message;}
function count(){$('char-count').textContent=Array.from(response.value).length+' characters';}
function navigationLocked(locked){back.setAttribute('aria-disabled',String(locked));}
function savePending(){try {sessionStorage.setItem(pendingKey,JSON.stringify(pending));}catch{}}
function clearPending(){try{sessionStorage.removeItem(pendingKey);}catch{}}
async function api(route, body={}, keepalive=false){
 const res=await fetch(new URL(route,window.CLL_CONFIG.apiUrl),{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({...body,course:'AP'}),keepalive});
 const result=await res.json();
 if(!res.ok)throw Error(result.error || 'Unable to connect. Try again.');
 return result;
}
function renderLocked(row){
 active=false;submitting=false;submitted=true;pending=null;clearPending();
 response.value=row.response;response.readOnly=true;count();submit.disabled=true;retry.hidden=true;$('before-start').hidden=true;navigationLocked(false);
 status('Submitted — read-only. '+(row.reason==='left-page'?'Submitted when you left the page. ':'')+new Date(row.submitted_at).toLocaleString());
}
function freeze(reason){
 if(!active || pending || submitted)return;
 pending={response:response.value,reason};savePending();active=false;response.readOnly=true;submit.disabled=true;navigationLocked(true);
}
async function send(){
 if(!pending || submitting || submitted)return;
 submitting=true;retry.hidden=true;status('Submitting your response…');
 try{
  const {submission}=await api('/ap-writing-submit',pending,true);
  if(!submission)throw Error('Submission was not confirmed.');
  renderLocked(submission);
 }catch(e){status('Submission not yet confirmed. Your response is locked. '+e.message+' Click Retry submission.');retry.hidden=false;}
 finally{submitting=false;}
}
start.addEventListener('click',()=>{
 if(submitted||pending||active)return;
 active=true;response.readOnly=false;submit.disabled=false;$('before-start').hidden=true;navigationLocked(true);response.focus();status('Writing in progress. Stay on this page until you submit.');
});
response.addEventListener('input',count);
for(const event of ['paste','drop','dragover'])response.addEventListener(event,e=>{e.preventDefault();if(active)status('Please type directly. Pasting and dropping text are disabled.');});
response.addEventListener('beforeinput',e=>{if(/paste|drop|replacement|yank/i.test(e.inputType||'')){e.preventDefault();if(active)status('Please type directly.');}});
response.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='v'||e.shiftKey&&e.key==='Insert')e.preventDefault();});
submit.addEventListener('click',()=>{
 if(!active||!response.value.trim()){status('Type your response before submitting.');return;}
 if(!confirm('Submit your response? You will not be able to edit it afterward.'))return;
 freeze('manual');send();
});
retry.addEventListener('click',send);
back.addEventListener('click',e=>{if(active||pending){e.preventDefault();status('Submit your response before returning to Unit 2.');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){freeze('left-page');send();}else if(!document.hidden&&pending){send();}});
window.addEventListener('pagehide',()=>{if(active){freeze('left-page');send();}});
window.addEventListener('beforeunload',e=>{if(active||pending){e.preventDefault();e.returnValue='';}});
window.addEventListener('online',()=>{if(pending)send();});
async function init(){
 if(!signedIn){location.replace('ap-login.html');return;}
 if(!token){connection.textContent='Please sign out of AP Chinese and sign in again. The writing service must be activated first.';return;}
 try{
  const {submission}=await api('/ap-writing-view');
  connection.hidden=true;$('activity').hidden=false;
  if(submission){renderLocked(submission);return;}
  try{pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null');}catch{}
  if(pending){response.value=pending.response;count();$('before-start').hidden=true;navigationLocked(true);send();}
 }catch(e){connection.textContent='Writing service unavailable: '+e.message+' Return to Unit 2 or sign in again.';}
}
init();
})();