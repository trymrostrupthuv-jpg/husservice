import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const db=createClient('https://vqayehewmksymnihdgkx.supabase.co','sb_publishable_iZAzR5rWnLUjj3LXbsjWTw_OWmMDB6t');
const $=id=>document.getElementById(id);let me=null,members=[],channel=null,timer=null;const msg=t=>$('message').textContent=t;
function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
for(const [label,value] of [['☕ Kaffe','En kopp kaffe'],['🥤 Drikke',''],['🍔 Mat',''],['📦 Annet','']]){const b=el('button',label);b.className='secondary';b.onclick=()=>{$('item').value=value;$('item').focus()};$('choices').append(b)}
$('location').onchange=()=>{const custom=$('location').value==='Annet sted';$('custom').hidden=!custom;$('custom').required=custom};
$('loginForm').onsubmit=async e=>{e.preventDefault();msg('Logger inn …');const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});$('password').value='';if(error)msg('Innlogging mislyktes: '+error.message);else await start()};
async function start(){const {data:{session}}=await db.auth.getSession();if(!session)return;const {data,error}=await db.from('family_members').select('id,name');if(error){msg(error.message);return}members=data||[];me=members.find(m=>m.id===session.user.id);if(!me){msg('Denne kontoen er ikke registrert i familien.');await db.auth.signOut();return} $('login').hidden=true;$('app').hidden=false;$('greeting').textContent='Hei, '+me.name+'!';$('recipient').replaceChildren();for(const m of members.filter(m=>m.id!==me.id))$('recipient').append(new Option(m.name,m.id));$('recipient').append(new Option('Alle i familien','all'));msg('');await refresh();if(channel)await db.removeChannel(channel);channel=db.channel('orders').on('postgres_changes',{event:'*',schema:'public',table:'orders'},refresh).subscribe();clearInterval(timer);timer=setInterval(refresh,15000)}
$('orderForm').onsubmit=async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;try{const item=$('item').value.trim(),location=($('location').value==='Annet sted'?$('custom').value:$('location').value).trim();if(!item||!location)return;const ids=$('recipient').value==='all'?members.filter(m=>m.id!==me.id).map(m=>m.id):[$('recipient').value];if(!ids.length)return;const {error}=await db.from('orders').insert(ids.map(recipient_id=>({sender_id:me.id,recipient_id,item,location})));if(error)throw error;$('item').value='';msg('Bestilling sendt!');await refresh()}catch(e){msg(e.message)}finally{button.disabled=false}};
async function refresh(){if(!me)return;const {data,error}=await db.from('orders').select('*').order('created_at',{ascending:false}).limit(200);if(error){msg(error.message);return}for(const id of ['active','history'])$(id).replaceChildren();const name=id=>members.find(m=>m.id===id)?.name||'Ukjent';for(const o of data){const done=['Levert','Avslått'].includes(o.status);const a=el('article','');a.append(el('strong',o.item),el('p',`${name(o.sender_id)} → ${name(o.recipient_id)} · ${o.location}`),el('small',o.status+' · '+new Date(o.created_at).toLocaleString('nb-NO')));if(o.recipient_id===me.id&&!done){for(const status of o.status==='Bestilt'?['Godtatt','Avslått']:['Levert']){const b=el('button',status==='Godtatt'?'Godta':status==='Avslått'?'Avslå':'Marker som levert');b.onclick=async()=>{b.disabled=true;const {error}=await db.from('orders').update({status}).eq('id',o.id).eq('status',o.status);if(error)msg(error.message);await refresh();b.disabled=false};a.append(b)}}$(done?'history':'active').append(a)}for(const id of ['active','history'])if(!$(id).children.length)$(id).append(el('small','Ingen bestillinger ennå.'))}
$('logout').onclick=async()=>{clearInterval(timer);if(channel)await db.removeChannel(channel);try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager?.getSubscription();if(sub){await db.from('push_subscriptions').delete().eq('user_id',me.id).eq('endpoint',sub.endpoint);await sub.unsubscribe();}}}catch(e){console.error(e)}await db.auth.signOut();location.reload()};document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.error);start();

const vapidPublicKey='BEDzh1-CRFiqK4Oli8U-JuqhmqiEWb4Cewc1wR67oUDCAFvCNyzP2-a5l4CImqg5QDLO_NyYd2V5VTyeLmzVOB8';
function decodeKey(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))}
$('enablePush').onclick=async()=>{
 const b=$('enablePush'), status=$('pushStatus'); b.disabled=true;
 try {
  if(!me)throw new Error('Logg inn først.');
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))throw new Error('På iPhone: åpne i Safari, legg til på hjemskjermen og åpne appen der. Krever iOS 16.4 eller nyere.');
  if(await Notification.requestPermission()!=='granted')throw new Error('Varslinger er ikke tillatt. Kontroller innstillingene på enheten.');
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(vapidPublicKey)});
  const j=sub.toJSON();
  const row={user_id:me.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth};
  const {data,error}=await db.from('push_subscriptions').select('id').eq('endpoint',row.endpoint).eq('user_id',me.id).maybeSingle();
  if(error)throw error;
  const result=data?await db.from('push_subscriptions').update(row).eq('id',data.id):await db.from('push_subscriptions').insert(row);
  if(result.error)throw result.error;
  status.textContent='Varslinger er aktivert på denne enheten.';
 }catch(e){status.textContent='Kunne ikke aktivere: '+e.message;}finally{b.disabled=false;}
};
