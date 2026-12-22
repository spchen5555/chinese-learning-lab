const form = document.querySelector('#login');
const access = document.querySelector('#unit-access');
if(access && sessionStorage.getItem('cll:4h:course') !== 'signed-in'){
 location.replace('chinese4h-login.html');
} else if(access) {
 access.hidden = false;
 document.querySelector('#signout').addEventListener('click', () => sessionStorage.removeItem('cll:4h:course'));
}
if(form) form.addEventListener('submit', async event => {
 event.preventDefault();
 const button = form.querySelector('button');
 const status = document.querySelector('#status');
 const pin = document.querySelector('#pin');
 const code = document.querySelector('#code').value.trim().toUpperCase();
 button.disabled = true;
 status.textContent = 'Checking your sign-in…';
 try {
  const {supabaseUrl,publishableKey} = window.CLL_CONFIG;
  const response = await fetch(supabaseUrl + '/rest/v1/rpc/chinese4h_check_pin', {
   method: 'POST',
   headers: {apikey: publishableKey, 'Content-Type': 'application/json'},
   body: JSON.stringify({p_code: code, p_pin: pin.value}),
   signal: AbortSignal.timeout(12000)
  });
  if(!response.ok) throw new Error('Service unavailable');
  if(await response.json() !== true){
   status.textContent = 'Sign-in unsuccessful. Check your code and PIN or ask your teacher for help.';
   return;
  }
  sessionStorage.setItem('cll:4h:course','signed-in');
  location.assign('chinese4h.html');
 } catch {
  status.textContent = 'Sign-in is temporarily unavailable. Please try again later.';
 } finally {
  pin.value = '';
  button.disabled = false;
 }
});