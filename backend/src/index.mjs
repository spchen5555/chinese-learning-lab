const origin = 'https://spchen5555.github.io';
const coursePatterns = {'4H': /^4H-(0[1-9]|1[0-9]|20)$/, 'AP': /^AP-(0[1-9]|1[0-9]|20)$/};
const pinPattern = /^[0-9]{6}$/;
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
async function mac(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}
async function equal(secret, a, b) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(a));
  return crypto.subtle.verify('HMAC', key, signature, encoder.encode(b));
}
export default {
  async fetch(request, env) {
    const cors = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin'};
    const reply = (data, status=200) => Response.json(data,{status,headers:{...cors,'Cache-Control':'no-store'}});
    if (request.headers.get('Origin') !== origin) return reply({error:'Origin refused'},403);
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
    if (request.method !== 'POST') return reply({error:'Method unavailable'},405);
    if (!env.TEACHER_SECRET || !env.PIN_SECRET || env.TEACHER_SECRET.length < 32 || env.PIN_SECRET.length < 32) return reply({error:'Service unavailable'},503);
    try {
      const route = new URL(request.url).pathname;
      const raw = await request.text();
      if (raw.length > 2048) return reply({error:'Request too large'},413);
      const body = JSON.parse(raw);
      const {code, pin, newPin, label, enabled} = body;
      const course = body.course === undefined ? '4H' : body.course;
      if (course !== '4H' && course !== 'AP') return reply({error:'Unknown course'},400);
      const codePattern = coursePatterns[course];
      if (route === '/roster' || route === '/issue') {
        const supplied = request.headers.get('Authorization') || '';
        if (!await equal(env.PIN_SECRET,supplied,'Bearer '+env.TEACHER_SECRET)) return reply({error:'Teacher access required'},401);
        if (route === '/roster') {
          const {results} = await env.DB.prepare('SELECT code, label, enabled, last_sign_in, sign_in_count FROM roster WHERE code LIKE ? ORDER BY code').bind(course+'-%').all();
          return reply({roster:results});
        }
        if (typeof code !== 'string' || !codePattern.test(code) || typeof label !== 'string' || label.length > 60 || typeof enabled !== 'boolean' || (pin !== '' && (typeof pin !== 'string' || !pinPattern.test(pin)))) return reply({error:'Check the roster fields'},400);
        const verifier = pin ? await mac(env.PIN_SECRET,code+':'+pin) : null;
        const updated = await env.DB.prepare('UPDATE roster SET label=?, enabled=?, verifier=COALESCE(?,verifier), attempts=CASE WHEN ? IS NULL THEN attempts ELSE 0 END WHERE code=? AND (?=0 OR verifier IS NOT NULL OR ? IS NOT NULL) RETURNING code').bind(label.trim(),Number(enabled),verifier,verifier,code,Number(enabled),verifier).first();
        return updated ? reply({ok:true}) : reply({error:'Assign a PIN before enabling this slot'},400);
      }
      if (route !== '/sign-in' && route !== '/change-pin') return reply({error:'Unknown route'},404);
      if (typeof code !== 'string' || typeof pin !== 'string' || !codePattern.test(code) || !pinPattern.test(pin)) return reply({error:'Check your student code and six-digit PIN'},400);
      if (route === '/change-pin' && (typeof newPin !== 'string' || !pinPattern.test(newPin) || newPin === pin)) return reply({error:'Choose a different six-digit PIN'},400);
      const now = Date.now();
      const entry = await env.DB.prepare('UPDATE roster SET attempts=CASE WHEN attempt_until<=? THEN 1 ELSE attempts+1 END, attempt_until=CASE WHEN attempt_until<=? THEN ? ELSE attempt_until END WHERE code=? AND enabled=1 AND (attempt_until<=? OR attempts<5) RETURNING verifier').bind(now,now,now+900000,code,now).first();
      const candidate = await mac(env.PIN_SECRET,code+':'+pin);
      if (!entry || !await equal(env.PIN_SECRET,candidate,entry.verifier)) return reply({error:'Sign-in unsuccessful. Check your code and PIN, or ask your teacher for help.'},401);
      if (route === '/change-pin') {
        const replacement = await mac(env.PIN_SECRET,code+':'+newPin);
        const changed = await env.DB.prepare('UPDATE roster SET verifier=?, attempts=0 WHERE code=? AND enabled=1 AND verifier=? RETURNING code').bind(replacement,code,candidate).first();
        return changed ? reply({ok:true}) : reply({error:'PIN changed elsewhere. Please try again.'},409);
      }
      const logged = await env.DB.prepare('UPDATE roster SET attempts=0,last_sign_in=?,sign_in_count=sign_in_count+1 WHERE code=? AND enabled=1 AND verifier=? RETURNING code').bind(new Date(now).toISOString(),code,candidate).first();
      return logged ? reply({ok:true}) : reply({error:'Account changed. Please try again.'},409);
    } catch {
      return reply({error:'Request could not be completed. Please try again.'},500);
    }
  }
};