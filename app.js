'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
async function rpc(fn,args={}){
  const r=await fetch(`${CFG.url}/rest/v1/rpc/${fn}`,{method:'POST',headers:{apikey:CFG.key,Authorization:'Bearer '+CFG.key,'Content-Type':'application/json'},body:JSON.stringify(args)});
  const j=await r.json().catch(()=>({})); if(!r.ok) throw new Error(j.message||'Error de conexión'); return j;}
const S={sess:LS.get('sess'),view:'carta',sub:'tablero',data:null,lobby:null,pick:null,draft:LS.get('draft')||{},admin:null,err:''};
const NAMES=['','Equipo 1','Equipo 2','Equipo 3'];
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3200);}
async function act(fn,args){try{const r=await rpc(fn,{p_player:S.sess.player,p_token:S.sess.token,...args});await refresh(true);return r;}catch(e){toast(e.message);if(/Sesión inválida/.test(e.message)){LS.set('sess',null);S.sess=null;render();}}}
async function refresh(force){
  if(!S.sess){try{S.lobby=await rpc('lobby');}catch(e){S.err=e.message;}return render();}
  try{const d=await rpc('me',{p_player:S.sess.player,p_token:S.sess.token});const s=JSON.stringify(d);
    if(force||s!==S._last){S._last=s;S.data=d;S.skew=Date.parse(d.now)-Date.now();render();}
  }catch(e){if(/Sesión inválida/.test(e.message)){LS.set('sess',null);S.sess=null;render();}else{S.err=e.message;}}}
const typing=()=>['TEXTAREA','INPUT','SELECT'].includes(document.activeElement?.tagName);
setInterval(()=>{if(!typing()&&!document.hidden&&!location.hash.startsWith('#admin'))refresh();},4000);
window.addEventListener('hashchange',render);
// ---------- vistas ----------
function welcome(){return `<div style="text-align:center;padding-top:30px"><div class="seal" style="margin:0 auto 14px;width:84px;height:84px;font-size:2.2rem">N</div>
<div class="mono small">EXPEDIENTE CONFIDENCIAL · N.º 24-12</div><h1 style="font-size:2.3rem">El último testamento de Norberto</h1>
<p>Norberto dejó una última travesura para sus ocho nietos.<br>Antes de leer su testamento, tendrán que resolver el misterio.</p>
<p class="small">Uno de ustedes es el culpable. Los demás tendrán que descubrirlo.</p>
<button class="btn" onclick="S.pick=-1;render()">Abrir el expediente</button></div>`;}
function pickName(){const L=S.lobby;if(!L)return `<p class="mono small">Cargando expediente… ${esc(S.err)}</p>`;
  return `<h2>¿Quién sos?</h2><p class="small">Elegí tu nombre. Es tu identidad en el caso.</p><div class="grid">${L.players.map(p=>`<button class="who ${p.entered?'done':''}" onclick="S.pick=${p.id};render()"><b>${esc(p.name)}</b><span class="small">${p.entered?'ya ingresó':'pendiente'}</span></button>`).join('')}</div>
<p class="small">Ingresaron ${L.players.filter(p=>p.entered).length} de 8.</p>`;}
function pinView(){const p=S.lobby.players.find(x=>x.id===S.pick);
  return `<h2>${esc(p.name)}</h2><div class="card"><p>${p.entered?'Ingresá tu PIN de 4 números para abrir tu expediente.':'Es tu primera vez. Inventá un PIN de 4 números: lo vas a necesitar cada vez que vuelvas a entrar. <b>No se lo digas a nadie.</b>'}</p>
<input id="pin" inputmode="numeric" maxlength="4" pattern="[0-9]*" placeholder="••••" style="text-align:center;font-size:1.6rem;letter-spacing:.5em"><button class="btn" onclick="doLogin(${p.id})">${p.entered?'Entrar':'Crear mi PIN y entrar'}</button>
<button class="btn ghost" onclick="S.pick=-1;render()">← Volver</button></div>`;}
async function doLogin(id){const pin=$('#pin').value;try{const r=await rpc('login',{p_player:id,p_pin:pin});S.sess={player:id,token:r.token};LS.set('sess',S.sess);S.pick=null;S.view='carta';await refresh(true);}catch(e){toast(e.message);}}
function letterView(){const d=S.data,L=d.letter,opened=LS.get('open'+d.me.id);
  if(!opened)return `<h2>Tenés correspondencia</h2><p class="small">Un sobre cerrado, a tu nombre.</p><div class="env" onclick="LS.set('open${d.me.id}',1);render()"><div class="seal">N</div><div class="hand" style="font-size:1.6rem;margin-top:10px">Para ${esc(d.me.real)}</div><div class="mono small" style="color:#5b4630">Tocá para abrir</div></div>`;
  const mates=d.members.filter(m=>m.id!==d.me.id).map(m=>esc(m.name)).join(' y ');
  return `<div class="paper"><span class="stamp">${L.culprit?'CULPABLE':'CONFIDENCIAL'}</span><div class="mono small">CARTA PERSONAL DE NORBERTO</div><h2>${esc(d.me.name)} — «${esc(L.code)}»</h2>
<p class="hand" style="font-size:1.45rem;line-height:1.2">${esc(L.intro)}</p><h3>Tu secreto</h3><p>${esc(L.letter||L.secret)}</p><h3>Tu papel</h3><p>${esc(L.rules)}</p>
<p class="mono small" style="border-top:1px dashed #8a7650;padding-top:8px">Este es tu secreto. No lo compartas todavía. Guardalo bien porque el 24 de diciembre vas a necesitarlo para resolver el misterio del testamento de Norberto.</p></div>
<div class="card"><span class="tag">${NAMES[d.team]}</span> junto a ${mates}.<br><span class="small">Ya ingresaron ${d.entered.length} de 8 primos.</span></div>
${d.round<1?'<p class="mono small" style="text-align:center">La investigación se abre en Nochebuena. Volvé a entrar con el mismo enlace.</p>':''}`;}
function cluesView(){const d=S.data;return `<h2>Mis pistas privadas</h2><p class="small">Sólo vos las ves. Elegí qué compartir, y cuándo.</p>${d.items.map(it=>`<div class="paper"><span class="stamp" style="font-size:.65rem">${esc(it.kind)}</span><h3>${esc(it.title)}</h3><p>${esc(it.body)}</p>${d.round>=1?`<button class="btn sm" ${it.shared?'disabled':''} onclick="act('share_item',{p_item:'${it.id}'})">${it.shared?'Compartida con el equipo':'Compartir con mi equipo'}</button>
<select id="to${it.id}" style="width:auto"><option value="">Entregar a otro equipo…</option>${[1,2,3].filter(t=>t!==d.team).map(t=>`<option value="${t}">${NAMES[t]}</option>`).join('')}</select><button class="btn sm ghost" onclick="giveTo('${it.id}')">Entregar</button>`:'<span class="small">Podrás compartirla cuando empiece la partida.</span>'}</div>`).join('')}`;}
function giveTo(id){const v=$('#to'+id).value;if(v)act('share_item',{p_item:id,p_to:+v}).then(()=>toast('Pista entregada'));}
const ST=['libre','dudoso','sospechoso','descartado'];
function itemCard(it,extra=''){return `<div class="paper"><span class="stamp" style="font-size:.65rem">${esc(it.kind||'documento')}</span><h3>${esc(it.title)}</h3><p>${esc(it.body)}</p>${extra}</div>`;}
function teamView(){const d=S.data;if(d.round<1)return `<h2>${NAMES[d.team]}</h2><div class="card"><p>Integrantes: ${d.members.map(m=>`${esc(m.name)} ${m.entered?'✓':'…'}`).join(' · ')}</p><p class="small">El espacio del equipo se abre cuando empiece la investigación.</p></div>`;
  const tabs=[['tablero','Sospechosos'],['notas','Hipótesis'],['biblio','Biblioteca'],['trueque','Intercambio']];
  let b='';
  if(S.sub==='tablero'){const sm=Object.fromEntries(d.suspects.map(s=>[s.player,s.status]));
    b=d.roster.map(p=>`<div class="card"><b>${esc(p.name)}</b> <span class="small">«${esc(p.code)}»</span><div class="row" style="margin-top:6px">${ST.map(s=>`<button class="st ${(sm[p.id]||'libre')===s?'on '+s:''}" onclick="act('set_suspect',{p_target:${p.id},p_status:'${s}'})">${s}</button>`).join('')}</div></div>`).join('');}
  if(S.sub==='notas'){const k=[['hipotesis','Hipótesis'],['contradiccion','Contradicciones'],['nota','Notas']];
    b=`<div class="card"><select id="nk">${k.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('')}</select><textarea id="nt" rows="3" maxlength="600" placeholder="Anotá algo para tu equipo…" oninput="S.draft.nt=this.value;LS.set('draft',S.draft)">${esc(S.draft.nt||'')}</textarea><button class="btn" onclick="addNote()">Guardar en el expediente</button></div>`+
      k.map(x=>`<h3>${x[1]}</h3>`+(d.notes.filter(n=>n.kind===x[0]).map(n=>`<div class="card">${esc(n.txt)}<div class="small">— ${esc(d.roster.find(p=>p.id===n.author)?.real||'')} <a href="#" onclick="act('del_note',{p_id:${n.id}});return false">borrar</a></div></div>`).join('')||'<p class="small">Nada todavía.</p>')).join('');}
  if(S.sub==='biblio'){b=`<h3>Documentos del equipo</h3>`+(d.docs.map(x=>itemCard({...x,kind:'documento oficial'},`<button class="btn sm ghost" onclick="pickGive('${d.team}-${x.round}-${x.id}')">Entregar a otro equipo</button>`)).join('')||'<p class="small">Aún no hay documentos.</p>')+`<h3>Pistas compartidas</h3>`+(d.library.map(x=>itemCard(x,`<div class="small">Origen: ${esc(x.source)}</div>`)).join('')||'<p class="small">Nadie compartió nada todavía.</p>');}
  if(S.sub==='trueque'){const inc=d.requests.filter(r=>r.to===d.team),out=d.requests.filter(r=>r.from===d.team);
    b=d.round<2?'<p class="small">El intercambio se abre en la Ronda 2.</p>':`<div class="card"><h3>Pedir información</h3><select id="rt">${[1,2,3].filter(t=>t!==d.team).map(t=>`<option value="${t}">${NAMES[t]}</option>`).join('')}</select><textarea id="rx" rows="2" maxlength="400" placeholder="Ej: ¿Tienen algo sobre lo que pasó en el taller?"></textarea><button class="btn" onclick="act('request_info',{p_to:+$('#rt').value,p_txt:$('#rx').value})">Enviar solicitud</button><p class="small">Para entregar una pista concreta, usá «Entregar a otro equipo» en tus pistas o en la biblioteca.</p></div>
<h3>Solicitudes recibidas</h3>${inc.map(r=>`<div class="card"><span class="tag">${NAMES[r.from]}</span> ${esc(r.txt)}${r.reply?`<div class="small">Respondiste: ${esc(r.reply)}</div>`:`<input id="rp${r.id}" placeholder="Tu respuesta"><button class="btn sm" onclick="act('reply_request',{p_id:${r.id},p_reply:$('#rp${r.id}').value})">Responder</button>`}</div>`).join('')||'<p class="small">Ninguna.</p>'}
<h3>Solicitudes enviadas</h3>${out.map(r=>`<div class="card"><span class="tag">a ${NAMES[r.to]}</span> ${esc(r.txt)}<div class="small">${r.reply?'Respuesta: '+esc(r.reply):'Sin respuesta aún.'}</div></div>`).join('')||'<p class="small">Ninguna.</p>'}`;}
  return `<h2>${NAMES[d.team]}</h2><div class="tabs">${tabs.map(t=>`<button class="${S.sub===t[0]?'on':''}" onclick="S.sub='${t[0]}';render()">${t[1]}</button>`).join('')}</div>${b}`;}
function addNote(){const t=$('#nt').value.trim();if(!t)return;act('add_note',{p_kind:$('#nk').value,p_subject:null,p_txt:t});S.draft.nt='';LS.set('draft',S.draft);}
function pickGive(id){const t=prompt('¿A qué equipo se la entregás? (1, 2 o 3)');if([1,2,3].includes(+t)&&+t!==S.data.team)act('share_item',{p_item:id,p_to:+t}).then(()=>toast('Pista entregada'));}
function caseView(){const d=S.data;if(d.round<1)return `<h2>Expediente</h2><div class="card"><p class="mono small">ACCESO RESTRINGIDO. El caso se abre en Nochebuena.</p></div>`;
  const P=d.public||{};return `<h2>Expediente del caso</h2>${Object.keys(P).sort().map(k=>`<div class="paper"><span class="stamp">RONDA ${k}</span><h3>${esc(P[k].title)}</h3><p>${esc(P[k].body)}</p></div>`).join('')}
<h3>Sospechosos</h3>${d.roster.map(p=>`<div class="card"><b>${esc(p.name)}</b> <span class="small">«${esc(p.code)}»</span></div>`).join('')}${timer()}`;}
function timer(){const d=S.data;if(!d.round_starts)return '';const now=Date.now()+(S.skew||0);const nx=d.round_starts.map(x=>Date.parse(x)).find(t=>t>now);
  return `<div class="card"><span class="pill">Ronda ${Math.min(d.round,4)} de 4</span> ${nx?`<span class="small">siguiente ronda en ${Math.max(0,Math.ceil((nx-now)/60000))} min</span>`:''}</div>`;}
function accuseView(){const d=S.data;if(d.revealed)return finalView();
  if(d.round<4)return `<h2>Acusación</h2><div class="card"><p>La acusación se abre en la Ronda 4. Mientras, investiguen, intercambien y desconfíen.</p></div>${timer()}`;
  const a=d.accus||{},sealed=a.sealed,sigs=a.sigs||[],all=[...d.items,...d.docs.map(x=>({id:d.team+'-'+x.round+'-'+x.id,title:x.title})),...d.library.map(x=>({id:x.ref,title:x.title}))];
  return `<h2>Acusación del ${NAMES[d.team]}</h2><div class="paper"><span class="stamp">${sealed?'SELLADA':'BORRADOR'}</span>
<label class="small">¿Quién fue?</label><select id="ac" ${sealed?'disabled':''}>${d.roster.map(p=>`<option value="${p.id}" ${a.accused===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
<label class="small">¿Qué ocurrió realmente?</label><textarea id="aw" rows="3" ${sealed?'disabled':''}>${esc(a.what||'')}</textarea>
<label class="small">¿Cuál fue el motivo?</label><textarea id="am" rows="2" ${sealed?'disabled':''}>${esc(a.motive||'')}</textarea>
<label class="small">¿Cómo sucedieron los hechos?</label><textarea id="ah" rows="3" ${sealed?'disabled':''}>${esc(a.how||'')}</textarea>
<label class="small">¿Qué pistas lo demuestran?</label>${all.map(c=>`<label style="display:block"><input type="checkbox" class="cl" style="width:auto" value="${esc(c.id)}" ${(a.clues||[]).includes(c.id)?'checked':''} ${sealed?'disabled':''}> ${esc(c.title)}</label>`).join('')}
${sealed?'':`<button class="btn" onclick="saveAcc()">Guardar borrador (reinicia las firmas)</button><button class="btn ghost" onclick="act('sign_accus',{}).then(()=>toast('Firmaste'))">Firmar acusación (${sigs.length}/2)</button>`}</div>
<p class="small">Se sella con 2 firmas del equipo. Firmas: ${sigs.map(s=>esc(d.roster.find(p=>p.id===s)?.real)).join(', ')||'ninguna'}. Equipos sellados: ${d.accus_all.filter(x=>x.sealed).length}/3.</p>${timer()}`;}
function saveAcc(){act('save_accus',{p_accused:+$('#ac').value,p_what:$('#aw').value,p_motive:$('#am').value,p_how:$('#ah').value,p_clues:[...document.querySelectorAll('.cl:checked')].map(x=>x.value)}).then(()=>toast('Borrador guardado'));}
function finalView(){const d=S.data,f=d.final,name=f.culprit,me=d.letter.culprit;
  return `<div class="paper"><span class="stamp">CASO CERRADO</span><div class="mono small">LA VERDAD</div><h1 style="color:var(--wine)">El culpable: ${esc(name)}</h1>
<p>${esc(f.truth)}</p><h3>Motivo</h3><p>${esc(f.motive)}</p><h3>Cómo lo hizo</h3><p>${esc(f.how)}</p><h3>Cómo encajaban las pistas</h3><ul>${f.fit.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
<div class="card"><h2>${d.investigators_win?'Ganan los investigadores':'Gana el culpable'}</h2>${[1,2,3].map(t=>{const r=d.final.results.find(x=>x.team===t);return `<p><span class="tag ${r&&r.correct?'ok':'red'}">${NAMES[t]}</span> ${r&&r.sealed?(r.correct?'acusó bien':'acusó a otro'):'no selló su acusación'}</p>`}).join('')}
<p class="small">${me?'Vos eras el culpable.':''}</p></div>`;}
// ---------- admin ----------
function adminView(){const a=S.admin;if(!a||!a.code)return `<h2>Administración</h2><div class="card"><input id="ac2" type="password" placeholder="Código de administración"><button class="btn" onclick="adminGo()">Entrar</button></div>`;
  const s=a.st||{};return `<h2>Administración</h2><div class="card"><p>Ingresaron: ${(s.entered||[]).join(', ')||'nadie'}<br>Faltan: ${(s.missing||[]).join(', ')||'nadie'}</p><p>Ronda actual: <b>${s.round}</b> · Acusaciones selladas: ${s.sealed}/3 · Sorteo hecho: ${s.drawn?'sí':'no'}</p></div>
<button class="btn" onclick="adm('admin_start')">▶ Iniciar la partida (Nochebuena)</button><button class="btn ghost" onclick="adm('admin_next')">⏭ Pasar a la siguiente ronda ya</button><button class="btn ghost" onclick="adm('admin_reveal')">🔓 Revelar la verdad ahora</button>
<div class="card"><select id="rp">${['Abril','Paz','Lautaro','Sol','Victoria','Agustín','Ámbar','Emilia'].map((n,i)=>`<option value="${i}">${n}</option>`).join('')}</select><button class="btn ghost" onclick="adm('admin_reset_pin',{p:+$('#rp').value})">Olvidó su PIN (reiniciar)</button></div>
<button class="btn ghost" onclick="if(confirm('¿Reiniciar la partida? Se borran notas y acusaciones (se mantienen cartas y PIN).'))adm('admin_reset',{hard:false})">Reiniciar partida (mantiene cartas)</button>
<button class="btn ghost" onclick="if(confirm('¿REINICIO TOTAL? Nuevo sorteo de culpable y equipos, y se borran los PIN.'))adm('admin_reset',{hard:true})">Reinicio total (nuevo sorteo)</button><button class="btn" onclick="adm('admin_status')">Actualizar</button>`;}
async function adminGo(){S.admin={code:$('#ac2').value};await adm('admin_status');}
async function adm(fn,extra={}){try{const r=await rpc(fn,{code:S.admin.code,...extra});if(fn==='admin_status')S.admin.st=r;else{toast('Listo');S.admin.st=await rpc('admin_status',{code:S.admin.code});}}catch(e){toast(e.message);if(/incorrecto/.test(e.message))S.admin=null;}render();}
// ---------- render ----------
function render(){const app=$('#app'),nav=$('#nav');
  if(location.hash.startsWith('#admin')){nav.innerHTML='';app.innerHTML=adminView();return;}
  if(!S.sess){nav.innerHTML='';app.innerHTML=S.pick===null?welcome():S.pick===-1?pickName():pinView();if(S.pick===null&&!S.lobby)refresh();else if(S.pick===-1&&!S.lobby)refresh();return;}
  if(!S.data){app.innerHTML='<p class="mono small">Abriendo expediente…</p>';refresh(true);return;}
  const d=S.data,v=S.view,vw={carta:letterView,pistas:cluesView,equipo:teamView,caso:caseView,acusar:accuseView}[v]();
  app.innerHTML=(d.round>0&&v!=='caso'&&v!=='acusar'?'':'')+vw+`<p class="small" style="text-align:center;margin-top:24px">${esc(d.me.real)} · ${NAMES[d.team]} · <a href="#" onclick="LS.set('sess',null);S.sess=null;S.data=null;S.pick=null;render();return false">salir</a></p>`;
  nav.innerHTML=`<nav><div>${[['carta','✉','Carta'],['pistas','🔍','Pistas'],['equipo','👥','Equipo'],['caso','📁','Caso'],['acusar',d.revealed?'⚖':'⚖',d.revealed?'Verdad':'Acusar']].map(t=>`<button class="${v===t[0]?'on':''}" onclick="S.view='${t[0]}';render();scrollTo(0,0)"><i>${t[1]}</i>${t[2]}</button>`).join('')}</div></nav>`;}
render();if(location.hash.startsWith('#admin')===false)refresh();
