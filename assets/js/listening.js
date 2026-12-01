(function(){
const DATA=window.CHINESE1_UNIT2_LISTENING, $=id=>document.getElementById(id);let currentToken=null;let saveTimer=null;
let cloudUser=null, dirty=false, saving=false, retryRequested=false, revision=0;
async function flushSave(){
 if(!cloudUser||saving)return;
 saving=true;
 try{
  while(dirty){const snapshot=answers(),version=revision;
   await window.CLL.rpc('save_work',{p_activity_id:DATA.id,p_answers:snapshot});
   if(version===revision)dirty=false;
  }
  $('saveState').textContent='Saved to your account';$('retrySave').hidden=true;
 }catch(e){dirty=true;$('saveState').textContent='Not saved — '+(e.message||'check your connection');$('retrySave').hidden=false;}
 finally{saving=false;if(retryRequested){retryRequested=false;flushSave()}}
}
function stopSpeaking(){if('speechSynthesis'in window)window.speechSynthesis.cancel();currentToken=null;document.querySelectorAll('.listen .btn').forEach(b=>b.textContent='▶ Listen');}
function getVoice(){const voices=window.speechSynthesis.getVoices();return voices.find(v=>v.lang.toLowerCase()==='zh-cn'&&/natural|xiaoxiao|tingting|huihui|mandarin/i.test(v.name))||voices.find(v=>v.lang.toLowerCase()==='zh-cn')||voices.find(v=>v.lang.toLowerCase().startsWith('zh'))||null}
function speak(i){if(!('speechSynthesis'in window)){alert('Speech playback is not supported in this browser. Please use Chrome, Edge, or Safari.');return;}stopSpeaking();const speed=parseFloat($('speed').value);const text=DATA.items[i];const button=$('play-'+i);button.textContent='■ Stop';$('status').textContent='Playing item '+(i+1)+' slowly…';const parts=text.split(/([，。？！；、])/).filter(Boolean);let idx=0;const token={};currentToken=token;
 function next(){if(currentToken!==token)return;if(idx>=parts.length){button.textContent='▶ Listen';$('status').textContent='';currentToken=null;return;}const p=parts[idx++];if(/^[，。？！；、]$/.test(p)){setTimeout(next,550);return;}const u=new SpeechSynthesisUtterance(p);u.lang='zh-CN';u.rate=speed;u.pitch=1;u.volume=1;const v=getVoice();if(v)u.voice=v;u.onend=next;u.onerror=()=>{if(currentToken===token){button.textContent='▶ Listen';$('status').textContent='Speech unavailable: check the installed Mandarin voice.';currentToken=null;}};window.speechSynthesis.speak(u);} next();}
function answers(){return DATA.items.map((_,i)=>$('answer-'+i)?.value||'')}
function updateProgress(){if(!$('progress'))return;const done=answers().filter(x=>x.trim()).length;$('progress').textContent=`Progress: ${done} / ${DATA.items.length} Completed`}
function save(){if(!cloudUser)return;revision++;dirty=true;updateProgress();$('saveState').textContent='Saving to your account…';flushSave()}
function scheduleSave(){clearTimeout(saveTimer);revision++;dirty=true;updateProgress();$('saveState').textContent='Unsaved changes…';saveTimer=setTimeout(flushSave,600)}
function renderStudent(){const list=$('list');list.innerHTML=DATA.items.map((_,i)=>`<section class="item"><div class="num">${i+1}.</div><div class="listen"><button id="play-${i}" class="btn" type="button" data-play="${i}" aria-label="Listen to item ${i+1}">▶ Listen</button><button class="mini" type="button" data-play="${i}" aria-label="Replay item ${i+1}">↻ Replay</button></div><div class="answer"><label for="answer-${i}">Write the English meaning:</label><textarea id="answer-${i}" rows="1" aria-label="English meaning for item ${i+1}"></textarea></div></section>`).join('');
 document.querySelectorAll('[data-play]').forEach(b=>b.addEventListener('click',()=>speak(+b.dataset.play)));document.querySelectorAll('textarea').forEach(t=>t.addEventListener('input',()=>{t.classList.add('saved');scheduleSave()}));}
function renderTeacher(){const list=$('list');list.innerHTML=DATA.items.map((x,i)=>`<section class="item"><div class="num">${i+1}.</div><div class="listen"><button id="play-${i}" class="btn" type="button" data-play="${i}">▶ Listen</button><button class="mini" type="button" data-play="${i}">↻ Replay</button></div><div class="answer"><div class="chinese script">${x}</div><div class="translation key hidden">${DATA.key[i]}</div></div></section>`).join('');document.querySelectorAll('[data-play]').forEach(b=>b.addEventListener('click',()=>speak(+b.dataset.play)));}
function copyAnswers(){const name=$('studentName').value.trim()||'(name not entered)';const body=[`Chinese Learning Lab`,`Chinese 1 — Unit 2`,`Listening Comprehension`,`Student: ${name}`,`Date: ${new Date().toLocaleDateString()}`,'',...answers().map((a,i)=>`${i+1}. ${a.trim()}`)].join('\n');navigator.clipboard.writeText(body).then(()=>{$('status').textContent='Answers copied to the clipboard.'}).catch(()=>{const ta=document.createElement('textarea');ta.value=body;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();$('status').textContent='Answers copied to the clipboard.'})}
function clearAnswers(){if(!confirm('Clear your answers for this activity? This will also reset the responses visible to your teacher.'))return;DATA.items.forEach((_,i)=>$('answer-'+i).value='');save()}
function printAnswers(){save();window.print()}
function pdfSafe(text){return String(text).replace(/[‘’]/g,"'").replace(/[“”]/g,'\"').replace(/[—–]/g,'-').replace(/[^\x20-\x7E]/g,'?').replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)')}
function wrapText(text,max=78){const words=String(text).trim().split(/\s+/);const lines=[];let line='';for(const w of words){if(!w)continue;const candidate=line?line+' '+w:w;if(candidate.length>max&&line){lines.push(line);line=w}else line=candidate}if(line||!lines.length)lines.push(line);return lines}
function buildSimplePDF(lines){const pageW=612,pageH=792,margin=48,lineH=15,maxLines=44;const pages=[];for(let i=0;i<lines.length;i+=maxLines)pages.push(lines.slice(i,i+maxLines));const objects=[];objects[1]='<< /Type /Catalog /Pages 2 0 R >>';const pageIds=[];let nextId=3;for(let p=0;p<pages.length;p++){pageIds.push(nextId);nextId+=2}const fontId=nextId;objects[2]=`<< /Type /Pages /Kids [${pageIds.map(id=>id+' 0 R').join(' ')}] /Count ${pages.length} >>`;pages.forEach((pageLines,p)=>{const pageId=pageIds[p],contentId=pageId+1;let y=pageH-margin;let stream='BT\n/F1 11 Tf\n';pageLines.forEach((line,idx)=>{if(idx===0)stream+=`1 0 0 1 ${margin} ${y} Tm\n`;else stream+=`0 -${lineH} Td\n`;stream+=`(${pdfSafe(line)}) Tj\n`});stream+='ET';objects[pageId]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`;objects[contentId]=`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`});objects[fontId]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';let pdf='%PDF-1.4\n';const offsets=[0];for(let i=1;i<objects.length;i++){offsets[i]=pdf.length;pdf+=`${i} 0 obj\n${objects[i]}\nendobj\n`}const xref=pdf.length;pdf+=`xref\n0 ${objects.length}\n0000000000 65535 f \n`;for(let i=1;i<objects.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';pdf+=`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;return new Blob([pdf],{type:'application/pdf'})}
function downloadPDF(){save();const name=$('studentName').value.trim()||'(name not entered)';const lines=['Chinese Learning Lab','Chinese 1 - Unit 2 - Listening Comprehension',`Student: ${name}`,`Date: ${new Date().toLocaleDateString()}`,''];answers().forEach((a,i)=>{wrapText(`${i+1}. ${a.trim()}`).forEach(line=>lines.push(line));lines.push('')});const blob=buildSimplePDF(lines);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Chinese1_Unit2_Listening_Answers.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('status').textContent='PDF downloaded.'}
async function initStudent(){
 try{
  $('saveState').textContent='Loading your account…';
  cloudUser=await window.CLL.requireUser();if(!cloudUser)return;
  const [profiles,enrollments]=await Promise.all([window.CLL.rows('profiles'),window.CLL.rows('enrollments')]);
  if(!enrollments.some(e=>e.student_id===cloudUser.id&&e.class_id==='chinese1'&&e.approved)){
   location.replace(window.CLL.url('accounts/dashboard.html?class=chinese1'));return;
  }
  const {data,error}=await window.CLL.client.from('work').select('*').eq('student_id',cloudUser.id).eq('activity_id',DATA.id).maybeSingle();window.CLL.check(error);
  renderStudent();$('studentName').value=profiles.find(p=>p.id===cloudUser.id)?.display_name||'Student';
  DATA.items.forEach((_,i)=>{$('answer-'+i).value=data?.answers?.[i]||''});
  $('saveState').textContent=data?'Saved answers loaded from your account':'Ready — your responses will save to your account';updateProgress();
  $('retrySave').onclick=()=>{if(saving)retryRequested=true;else flushSave()};
  $('logoutBtn').onclick=async()=>{if(dirty||saving){$('status').textContent='Please finish saving before logging out. Use Retry saving if needed.';return}const {error}=await window.CLL.client.auth.signOut({scope:'local'});if(error){$('status').textContent=error.message;return}location.replace(window.CLL.url('accounts/chinese1.html'))};
  window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue=''}});
  window.addEventListener('online',()=>{if(dirty)flushSave()});
  $('copyBtn').addEventListener('click',copyAnswers);$('clearBtn').addEventListener('click',clearAnswers);$('printBtn').addEventListener('click',printAnswers);$('pdfBtn').addEventListener('click',downloadPDF);
 }catch(e){$('saveState').textContent='Account unavailable';$('status').textContent=(e.message||'Unable to load your account.')+' Return to My dashboard to log in.'}
}
function initTeacher(){renderTeacher();$('toggleScript').addEventListener('click',()=>{const currentlyVisible=[...document.querySelectorAll('.script')].some(x=>!x.classList.contains('hidden'));document.querySelectorAll('.script').forEach(x=>x.classList.toggle('hidden',currentlyVisible));$('toggleScript').textContent=currentlyVisible?'Show Chinese Script':'Hide Chinese Script'});$('toggleKey').addEventListener('click',()=>{const currentlyVisible=[...document.querySelectorAll('.key')].some(x=>!x.classList.contains('hidden'));document.querySelectorAll('.key').forEach(x=>x.classList.toggle('hidden',currentlyVisible));$('toggleKey').textContent=currentlyVisible?'Show English Answer Key':'Hide English Answer Key'})}
window.addEventListener('DOMContentLoaded',()=>{if('speechSynthesis'in window)window.speechSynthesis.getVoices();$('stopAudio').addEventListener('click',()=>{stopSpeaking();$('status').textContent=''});if(document.body.classList.contains('student'))initStudent();else initTeacher();});
})();
