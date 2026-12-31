const config = window.CLL_CONFIG;
const status = document.querySelector('#status');
const access = document.querySelector('#unit-access');
if (access) {
  if (sessionStorage.getItem('cll:ap:course') !== 'signed-in') location.replace('ap-login.html');
  else access.hidden = false;
  document.querySelector('#signout').addEventListener('click', () => {sessionStorage.removeItem('cll:ap:course');sessionStorage.removeItem('cll:ap:token');});
}
const value = id => document.getElementById(id).value;
async function request(route, data, secret) {
  if (!config?.apiUrl) throw Error('The Learning Lab sign-in service has not been activated yet.');
  const headers = {'Content-Type':'application/json'};
  if (secret) headers.Authorization = 'Bearer ' + secret;
  const response = await fetch(new URL(route,config.apiUrl),{
    method:'POST', headers, body:JSON.stringify({...data,course:"AP"}), signal:AbortSignal.timeout(12000)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'The service is temporarily unavailable.');
  return result;
}
function handle(id, action) {
  const form = document.getElementById(id);
  if (form) form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'Working…';
    try { await action(form); }
    catch (error) {status.textContent = error.message;}
    finally {button.disabled = false; for (const field of form.querySelectorAll('input[type=password]')) field.value = '';}
  });
}
const studentCode = id => value(id).trim().toUpperCase();
handle('login', async () => {
  const result = await request('/sign-in',{code:studentCode('code'),pin:value('pin')});
  if (result.token) sessionStorage.setItem('cll:ap:token',result.token);
  else sessionStorage.removeItem('cll:ap:token');
  sessionStorage.setItem('cll:ap:course','signed-in');
  location.assign('ap.html');
});
handle('change-pin', async () => {
  await request('/change-pin',{code:studentCode('resetCode'),pin:value('resetPin'),newPin:value('newPin')});
  status.textContent = 'PIN updated. Use your new PIN to sign in.';
});
let teacherSecret;
function field(parent, label, type) {
  const wrapper = document.createElement('label');
  wrapper.textContent = label;
  const input = document.createElement('input');
  input.type = type;
  wrapper.append(input);
  parent.append(wrapper);
  return input;
}
async function showRoster() {
  const {roster} = await request('/roster',{},teacherSecret);
  const container = document.querySelector('#roster-entries');
  container.replaceChildren();
  const apRows = roster.filter(row => /^AP-(0[1-9]|1[0-9]|20)$/.test(row.code));
  if (apRows.length !== 20) throw Error('The AP roster has not been activated yet. Ask the teacher to deploy the AP roster update.');
  for (const row of apRows) {
    const form = document.createElement('form');
    const heading = document.createElement('h2');
    heading.textContent = row.code;
    const count = document.createElement('p');
    count.textContent = row.sign_in_count + ' sign-ins · ' + (row.last_sign_in ? 'Last sign-in ' + new Date(row.last_sign_in).toLocaleString() : 'No sign-ins yet');
    form.append(heading,count);
    const label = field(form,'Roster label','text');
    label.value = row.label || '';
    label.maxLength = 60;
    const pin = field(form,'New PIN (leave blank to keep current PIN)','password');
    pin.inputMode = 'numeric';
    pin.pattern = '[0-9]{6}';
    pin.maxLength = 6;
    const enabled = field(form,'Enabled','checkbox');
    enabled.checked = Boolean(row.enabled);
    const save = document.createElement('button');
    save.textContent = 'Save ' + row.code;
    const feedback = document.createElement('p');
    feedback.setAttribute('role','status');
    form.append(save,feedback);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      save.disabled = true;
      try {
        await request('/issue',{code:row.code,label:label.value,pin:pin.value,enabled:enabled.checked},teacherSecret);
        feedback.textContent = row.code + ' saved.';
        pin.value = '';
      } catch (error) {feedback.textContent = error.message;}
      finally {save.disabled = false;}
    });
    container.append(form);
  }
  document.querySelector('#roster').hidden = false;
  status.textContent = 'Roster loaded.';
}
handle('teacher-login', async () => {
  teacherSecret = value('teacherSecret');
  try {await showRoster();} catch(error) {teacherSecret = undefined; throw error;}
});
document.querySelector('#refresh-roster')?.addEventListener('click', () => showRoster().catch(error => {status.textContent=error.message;}));