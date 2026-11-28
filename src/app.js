"use strict";
/* ================= Pont Rust (Tauri) ================= */
const TAURI=window.__TAURI__;
const invoke=(c,a,o)=>TAURI?TAURI.core.invoke(c,a,o):Promise.reject(new Error('Kadr doit être lancé comme application'));
const mediaURL=p=>p.startsWith('data:')?p:(/Windows/.test(navigator.userAgent)?'http://media.localhost/':'media://localhost/')+encodeURIComponent(p);
const askYN=(msg,title='Kadr')=>TAURI?TAURI.dialog.ask(msg,{title,kind:'warning',okLabel:'Oui',cancelLabel:'Annuler'}):Promise.resolve(confirm(msg));
const safeName=s=>(s||'montage').replace(/[\\/:*?"<>|]/g,'_').trim()||'montage';
hydrateIcons();

/* ================= Médias ================= */
const MEDIA_EXT={video:['mp4','webm','mov','mkv','m4v','ogv','avi','wmv','flv','mts','m2ts','3gp','mpg','mpeg','ts','vob'],audio:['mp3','wav','ogg','m4a','aac','flac','opus','wma','aiff','aif','amr'],image:['png','jpg','jpeg','gif','webp','bmp','avif','svg','jfif']};
const ALL_EXT=Object.values(MEDIA_EXT).flat();
const baseName=p=>p.split(/[\\/]/).pop();
function guessType(p){const e=(p.split('.').pop()||'').toLowerCase();for(const k in MEDIA_EXT)if(MEDIA_EXT[k].includes(e))return k;return null}
async function importPaths(paths){const out=[];
 for(const p of paths){if(!guessType(p)){toast('Format non supporté : '+baseName(p),'err');continue}
  if(Object.values(S.media).some(m=>m.path===p)){toast('Déjà importé : '+baseName(p));continue}
  const m={id:uid(),name:baseName(p),type:guessType(p),path:p,duration:0,w:0,h:0,thumb:'',peaks:null,status:'prep',pct:0};S.media[m.id]=m;out.push(m)}
 renderMedia();scheduleSave();await Promise.all(out.map(prepMedia));scheduleSave();return out}
const prepQueue=[];let prepRunning=0;
const HEVC_OK=(()=>{const v=document.createElement('video');return !!v.canPlayType('video/mp4; codecs="hvc1.1.6.L153.B0"')&&!!v.canPlayType('video/mp4; codecs="hvc1.2.4.L153.B0"')})();
function prepMedia(m){return new Promise(res=>{prepQueue.push([m,res]);pumpPrep()})}
function pumpPrep(){while(prepRunning<2&&prepQueue.length){const [m,res]=prepQueue.shift();prepRunning++;runPrep(m).finally(()=>{prepRunning--;res();pumpPrep()})}}
async function runPrep(m){m.status='prep';m.pct=0;renderMedia();
 try{if(m.asset){m.src=m.asset;await loadMeta(m)}else if(m.data)await loadMeta(m);
  else{const info=await invoke('prepare_media',{path:m.path,hevc:HEVC_OK});
   m.type=info.kind;m.proxy=info.src;m.src=mediaURL(info.src);m.hasAudio=info.has_audio;m.duration=info.kind==='image'?5:info.duration;m.fps=info.fps||0;m.mode=info.mode;if(info.width){m.w=info.width;m.h=info.height}
   if(info.peaks&&info.peaks.length)m.peaks={data:info.peaks,pps:60};else if(!info.has_audio)m.peaks=null;await loadMeta(m);
   if(m.type==='video')invoke('filmstrip',{path:m.proxy,duration:m.duration}).then(st=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{m.strip={img:im,n:st.count};renderTimeline()};im.src=mediaURL(st.src)}).catch(()=>{})}
  m.status='ok';m.missing=false;
  for(const c of S.clips)if(c.media===m.id){const el=els.get(c.id);if(el){el.pause();el.remove();els.delete(c.id)}}
 }catch(e){console.warn(e);m.status='err';m.missing=true;m.err=String(e&&e.message||e)}
 renderMedia();renderTimeline();S.dirty=true}
function loadMeta(m){return new Promise((res,rej)=>{const url=m.data||m.src;
 if(m.type==='image'){const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{m.w=im.naturalWidth;m.h=im.naturalHeight;m.img=im;
   const [c,x]=mk();c.height=72;c.width=Math.max(20,Math.round(72*m.w/m.h));x.drawImage(im,0,0,c.width,c.height);m.thumb=c.toDataURL('image/jpeg',.75);res()};
  im.onerror=()=>rej(new Error('Image illisible'));im.src=url;return}
 if(m.type==='audio'){res();return}
 const el=document.createElement('video');el.crossOrigin='anonymous';el.preload='auto';el.muted=true;el.playsInline=true;
 el.onloadeddata=()=>{m.w=el.videoWidth;m.h=el.videoHeight;el.currentTime=Math.min(1,(m.duration||el.duration||1)*.2)};
 let done=false;const draw=()=>{if(done)return;done=true;const [c,x]=mk();c.height=72;c.width=Math.max(20,Math.round(72*m.w/m.h))||128;
  try{x.drawImage(el,0,0,c.width,c.height);m.thumb=c.toDataURL('image/jpeg',.75)}catch(e){}el.removeAttribute('src');el.load();res()};
 el.onseeked=()=>{if(el.requestVideoFrameCallback)el.requestVideoFrameCallback(()=>draw());setTimeout(draw,500)};
 el.onerror=()=>rej(new Error('Vidéo illisible'));el.src=url})}
async function makeBg(fill){const [a,b]=RATIOS[S.fmt];const q=1080;let W,H;if(a>=b){H=q;W=Math.round(q*a/b)}else{W=q;H=Math.round(q*b/a)}
 const [c,x]=mk();c.width=W;c.height=H;const grad=fill.startsWith('linear');
 if(grad){const cols=fill.match(/#[0-9a-f]{6}/gi);const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,cols[0]);g.addColorStop(1,cols[1]);x.fillStyle=g}else x.fillStyle=fill;
 x.fillRect(0,0,W,H);const m={id:uid(),name:grad?'Dégradé':'Fond uni',type:'image',data:grad?c.toDataURL('image/jpeg',.93):c.toDataURL('image/png'),duration:5,status:'prep'};
 S.media[m.id]=m;await runPrep(m);addMedia(m)}

/* ================= Clips & pistes ================= */
const compat=(c,tr)=>(c.type==='audio')===(tr.type==='a');
function free(tr,s,e,ign){return !S.clips.some(c=>c.track===tr.id&&c!==ign&&c.start<e-1e-4&&c.start+c.dur>s+1e-4)}
function addTrack(type,pos){const t={id:uid(),type};if(type==='a')S.tracks.push(t);else if(pos==='top')S.tracks.unshift(t);else{const i=S.tracks.findIndex(x=>x.type==='a');S.tracks.splice(i<0?S.tracks.length:i,0,t)}return t}
function findTrack(type,s,e,prefer){const l=S.tracks.filter(t=>t.type===type);const o=prefer==='bottom'?[...l].reverse():l;for(const t of o)if(free(t,s,e))return t;return addTrack(type,prefer==='bottom'?'bottom':'top')}
function mainTrack(){const v=S.tracks.filter(t=>t.type==='v');return v.length?v[v.length-1]:addTrack('v','bottom')}
function baseP(type){return type==='text'?{...VD,...TD}:type==='shape'?{...VD,...SD}:type==='fx'?{fx:'shake',fxAmt:70}:type==='audio'?{...AD}:{...VD}}
function newClip(type,o){return {id:uid(),type,track:o.track,media:o.media||null,start:o.start,dur:o.dur,in:o.in||0,p:Object.assign(baseP(type),o.p||{})}}
function fixClip(c){c.p=Object.assign(baseP(c.type),c.p||{});return c}
/* ================= Sélection multiple ================= */
S.msel=new Set();
function selClips(){const out=[];for(const id of S.msel){const c=clipById(id);if(c)out.push(c)}const p=clipById(S.sel);if(p&&!out.includes(p))out.push(p);return out}
function isSel(id){return id===S.sel||S.msel.has(id)}
function paintSel(){const n=selClips().length;$$('.clip').forEach(el=>{const id=el.dataset.id;el.classList.toggle('sel',isSel(id));el.classList.toggle('psel',n>1&&id===S.sel)});selBar();S.dirty=true}
function setSel(ids,primary){S.msel=new Set(ids);const p=primary&&S.msel.has(primary)?primary:(ids[ids.length-1]||null);if(S.sel!==p){S.sel=p;buildInspector();updFilterAct()}paintSel()}
function toggleSel(id){const ids=selClips().map(c=>c.id);const i=ids.indexOf(id);if(i>=0){ids.splice(i,1);setSel(ids,S.sel===id?ids[ids.length-1]:S.sel)}else{ids.push(id);setSel(ids,id)}}
function rangeSel(id){const a=clipById(S.sel),b=clipById(id);if(!a||a===b){setSel([id],id);return}const ti=c=>S.tracks.findIndex(t=>t.id===c.track);
 const t0=Math.min(a.start,b.start),t1=Math.max(a.start+a.dur,b.start+b.dur),r0=Math.min(ti(a),ti(b)),r1=Math.max(ti(a),ti(b));
 const ids=new Set(selClips().map(c=>c.id));for(const c of S.clips){const r=ti(c);if(r>=r0&&r<=r1&&c.start<t1-1e-4&&c.start+c.dur>t0+1e-4)ids.add(c.id)}setSel([...ids],id)}
function selectAll(){setSel(S.clips.map(c=>c.id),S.sel||(S.clips[0]&&S.clips[0].id))}
function selBar(){let bar=$('#mselBar');const n=selClips().length;
 if(n<2){if(bar)bar.remove();return}
 if(!bar){bar=document.createElement('div');bar.id='mselBar';$('#insp').prepend(bar)}else if(bar.parentNode!==$('#insp'))$('#insp').prepend(bar);
 bar.innerHTML=`<div class="msi">${ic('layers',15)}</div><div class="mst"><b>${n} sélectionnés</b><span>Glisse pour tout déplacer</span></div>
  <div class="msb"><button data-ms="dup" title="Dupliquer (Ctrl+D)">${ic('copy',14)}</button><button data-ms="del" class="danger" title="Supprimer (Suppr)">${ic('trash',14)}</button><button data-ms="none" title="Tout désélectionner (Échap)">${ic('x',14)}</button></div>`}
$('#insp').addEventListener('click',e=>{const b=e.target.closest('[data-ms]');if(!b)return;e.stopPropagation();const a=b.dataset.ms;if(a==='dup')doDup();else if(a==='del')doDelete();else select(null)},true);
function freeGrp(c,set){return !S.clips.some(x=>x.track===c.track&&!set.has(x)&&x.start<c.start+c.dur-1e-4&&x.start+x.dur>c.start+1e-4)}
function laneDown(e){const add=e.ctrlKey||e.metaKey||e.shiftKey;const x0=e.clientX,y0=e.clientY;let box=null;const base=add?selClips().map(c=>c.id):[];
 const mv=ev=>{if(!box){if(Math.abs(ev.clientX-x0)<5&&Math.abs(ev.clientY-y0)<5)return;box=document.createElement('div');box.className='marq';document.body.appendChild(box)}
  const l=Math.min(x0,ev.clientX),t=Math.min(y0,ev.clientY),r=Math.max(x0,ev.clientX),b=Math.max(y0,ev.clientY);Object.assign(box.style,{left:l+'px',top:t+'px',width:(r-l)+'px',height:(b-t)+'px'});
  const ids=new Set(base);$$('#rows .clip').forEach(el=>{const q=el.getBoundingClientRect();if(q.left<r&&q.right>l&&q.top<b&&q.bottom>t)ids.add(el.dataset.id)});setSel([...ids],S.sel)};
 const up=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);if(box)box.remove();else{if(!add)select(null);seek(xToTime(ev.clientX))}};
 addEventListener('pointermove',mv);addEventListener('pointerup',up)}
let marq=null;
function canvasMarq(e,P,add){const base=add?selClips().map(c=>c.id):[];let on=false;OC.setPointerCapture(e.pointerId);
 const mv=ev=>{const Q=cpt(ev);if(!on&&Math.hypot(Q.x-P.x,Q.y-P.y)<6*P.k)return;on=true;marq={x0:Math.min(P.x,Q.x),y0:Math.min(P.y,Q.y),x1:Math.max(P.x,Q.x),y1:Math.max(P.y,Q.y)};
  const ids=new Set(base),t=S.time;for(const c of S.clips){const b=S.bounds[c.id];if(!b||c.type==='fx'||c.type==='audio'||t<c.start||t>=c.start+c.dur)continue;const tr=trackOf(c);if(tr&&tr.hidden)continue;
   const w=Math.abs(b.w),h=Math.abs(b.h),cs=Math.abs(Math.cos(b.r)),sn=Math.abs(Math.sin(b.r)),hw=(w*cs+h*sn)/2,hh=(w*sn+h*cs)/2;
   // les grands éléments (vidéo plein cadre) ne sont pris que si leur centre est dans le cadre
   const big=w*h>.8*S.W*S.H;const inC=b.cx>marq.x0&&b.cx<marq.x1&&b.cy>marq.y0&&b.cy<marq.y1;
   if(big?inC:(b.cx-hw<marq.x1&&b.cx+hw>marq.x0&&b.cy-hh<marq.y1&&b.cy+hh>marq.y0))ids.add(c.id)}
  setSel([...ids],S.sel)};
 const up=()=>{OC.removeEventListener('pointermove',mv);OC.removeEventListener('pointerup',up);marq=null;S.dirty=true;if(!on&&!add)select(null)};
 OC.addEventListener('pointermove',mv);OC.addEventListener('pointerup',up)}
function placeNew(c){S.clips.push(c);select(c.id);renderTimeline();commit();S.dirty=true}
function addMedia(m,at){if(!m)return;if(m.status==='prep')return toast('Média en cours de préparation…');if(m.status!=='ok')return toast('Ce média est introuvable — clique dessus pour le relier','err');let c;
 if(m.type==='audio'){const s=at?at.time:S.time;const tr=at&&at.track&&at.track.type==='a'&&free(at.track,s,s+m.duration)?at.track:findTrack('a',s,s+m.duration,'top');c=newClip('audio',{track:tr.id,media:m.id,start:s,dur:m.duration})}
 else{const dur=m.type==='image'?5:m.duration;let tr,s;
  if(at&&at.track&&at.track.type==='v'){tr=at.track;s=at.time;if(!free(tr,s,s+dur))tr=findTrack('v',s,s+dur,'top')}
  else{tr=mainTrack();s=S.clips.filter(x=>x.track===tr.id).reduce((a,x)=>Math.max(a,x.start+x.dur),0)}
  c=newClip(m.type,{track:tr.id,media:m.id,start:s,dur})}
 placeNew(c)}
function addText(preset){const sel=clipById(S.sel);
 if(preset&&sel&&sel.type==='text'){const keep={text:sel.p.text,x:sel.p.x,y:sel.p.y};Object.assign(sel.p,TD,{animIn:'none',animOut:'none',loop:'none',rot:0},preset,keep);if(preset.y!==undefined)sel.p.y=preset.y;S.dirty=true;buildInspector();renderTimeline();commit();return}
 const s=S.time,d=3;const tr=findTrack('v',s,s+d,'top');placeNew(newClip('text',{track:tr.id,start:s,dur:d,p:preset||{}}))}
function addFx(k){const isT=TRANS.has(k);const d=isT?1:3;const s=isT?Math.max(0,S.time-.5):S.time;const tr=findTrack('v',s,s+d,'top');
 placeNew(newClip('fx',{track:tr.id,start:s,dur:d,p:{fx:k,fxAmt:isT?100:70}}));toast((isT?'Transition':'Effet')+' ajouté : '+FXN[k],'ok')}
async function addSticker3D(f){let m=Object.values(S.media).find(x=>x.asset===f);
 if(!m){m={id:uid(),name:'Sticker',type:'image',asset:f,duration:5,status:'prep'};S.media[m.id]=m;await runPrep(m)}
 const s=S.time,d=3;const tr=findTrack('v',s,s+d,'top');placeNew(newClip('image',{track:tr.id,media:m.id,start:s,dur:d,p:{scale:.3,animIn:'pop',animInDur:.35,loop:'float',loopSpeed:.8}}))}
function addSticker(e){const s=S.time,d=3;const tr=findTrack('v',s,s+d,'top');placeNew(newClip('text',{track:tr.id,start:s,dur:d,p:{text:e,font:'Segoe UI Emoji',weight:400,size:220,animIn:'pop',animInDur:.35}}))}
function shapeGeom(k){const g={...SHAPE_PRESETS[k]};if(k==='progress')g.w=Math.round(S.W/U());return g}
function addShape(k){const prog=k==='progress';const s=prog?0:S.time,d=prog?Math.max(3,total()):3;const tr=findTrack('v',s,s+d,'top');
 placeNew(newClip('shape',{track:tr.id,start:s,dur:d,p:{shape:k,...shapeGeom(k),animIn:prog?'none':'pop',animInDur:.4}}))}
function splitAt(c,t){if(t<=c.start+.04||t>=c.start+c.dur-.04)return null;const b=JSON.parse(JSON.stringify(c));b.id=uid();const d=t-c.start;b.start=t;b.dur=c.dur-d;
 if(isMediaT(c))b.in=c.in+d*c.p.speed;c.dur=d;if('animOut' in c.p){c.p.animOut='none';b.p.animIn='none'}if('fadeOut' in c.p){c.p.fadeOut=0;b.p.fadeIn=0}S.clips.push(b);return b}
function doSplit(){const c=clipById(S.sel);let n=0;if(c){if(splitAt(c,S.time))n++}else{for(const x of [...S.clips])if(splitAt(x,S.time))n++}
 if(n){renderTimeline();commit();S.dirty=true}else toast('Place la tête de lecture sur un clip pour le diviser')}
function killEl(id){const el=els.get(id);if(el){el.pause();el.removeAttribute('src');el.load();el.remove();els.delete(id)}}
function doDelete(noCommit){const cs=selClips();if(!cs.length)return;const set=new Set(cs);S.clips=S.clips.filter(x=>!set.has(x));for(const c of cs)killEl(c.id);select(null);renderTimeline();if(!noCommit)commit();S.dirty=true;if(cs.length>1)toast(cs.length+' éléments supprimés','ok')}
function rippleDelete(){const c=clipById(S.sel);if(!c)return;select(c.id);const end=c.start+c.dur,d=c.dur,tr=c.track;doDelete(true);for(const o of S.clips)if(o.track===tr&&o.start>=end-1e-4)o.start=Math.max(0,o.start-d);renderTimeline();commit();toast('Clip supprimé et espace comblé','ok')}
function doDup(){const cs=selClips();if(cs.length>1){const t0=Math.min(...cs.map(c=>c.start)),t1=Math.max(...cs.map(c=>c.start+c.dur));const ids=[];
  for(const c of cs){const b=JSON.parse(JSON.stringify(c));b.id=uid();b.start=c.start+(t1-t0);const tr=trackOf(c);if(!free(tr,b.start,b.start+b.dur))b.track=findTrack(tr.type,b.start,b.start+b.dur,'top').id;S.clips.push(b);ids.push(b.id)}
  renderTimeline();commit();setSel(ids,ids[0]);toast(ids.length+' éléments dupliqués','ok');return}
 const c=clipById(S.sel);if(!c)return;const b=JSON.parse(JSON.stringify(c));b.id=uid();b.start=c.start+c.dur;const tr=trackOf(c);
 if(!free(tr,b.start,b.start+b.dur))b.track=findTrack(tr.type,b.start,b.start+b.dur,'top').id;placeNew(b)}
async function freezeFrame(){const c=clipById(S.sel);if(!c||c.type!=='video')return toast('Sélectionne une vidéo');const t=S.time;if(t<c.start||t>=c.start+c.dur)return toast('Place la tête de lecture sur la vidéo');
 const el=getEl(c);if(!el||el.readyState<2)return;const [cv,x]=mk();cv.width=el.videoWidth;cv.height=el.videoHeight;x.drawImage(el,0,0);
 const m={id:uid(),name:'Arrêt sur image',type:'image',data:cv.toDataURL('image/jpeg',.92),duration:2,status:'prep'};S.media[m.id]=m;await runPrep(m);
 const D=2;splitAt(c,t);for(const o of S.clips)if(o.track===c.track&&o.start>=t-1e-4)o.start+=D;
 const f=newClip('image',{track:c.track,media:m.id,start:t,dur:D});for(const k of [...Object.keys(ADJ),'x','y','scale','rot','fit','filterName','flipH','flipV','bgBlur','mask','maskRadius','border','borderColor','cropL','cropR','cropT','cropB'])f.p[k]=c.p[k];
 placeNew(f);toast('Arrêt sur image de 2 s ajouté','ok')}
function detachAudio(c){const m=S.media[c.media];if(!m||!m.hasAudio)return toast('Cette vidéo n’a pas de son');
 const tr=findTrack('a',c.start,c.start+c.dur,'top');const a=newClip('audio',{track:tr.id,media:m.id,start:c.start,dur:c.dur,in:c.in,p:{volume:c.p.volume||100,fadeIn:c.p.fadeIn||0,fadeOut:c.p.fadeOut||0,speed:c.p.speed||1}});
 c.p.volume=0;placeNew(a);toast('Audio détaché sur une piste audio','ok')}
async function reverseClip(c){const m=S.media[c.media];if(!m||!m.proxy)return;if(m.duration>180)return toast('Inversion limitée aux vidéos de 3 min','err');
 busyShow('Inversion de la vidéo…');busyProg(.3,'Patiente quelques secondes');
 try{const p=await invoke('reverse_media',{path:m.proxy,hasAudio:!!m.hasAudio});let r=Object.values(S.media).find(x=>x.path===p);
  if(!r){r={id:uid(),name:m.name+' (inversée)',type:'video',path:p,duration:0,status:'prep'};S.media[r.id]=r;await prepMedia(r)}
  const sp=c.p.speed||1;killEl(c.id);c.in=Math.max(0,r.duration-(c.in+c.dur*sp));c.media=r.id;renderTimeline();buildInspector();commit();S.dirty=true;toast('Vidéo inversée','ok')}
 catch(e){toast('Erreur : '+e,'err')}finally{busyHide()}}
let CLIPBOARD=null;
function copySettings(){const c=clipById(S.sel);if(!c)return;CLIPBOARD={type:c.type,p:JSON.parse(JSON.stringify(c.p))};toast('Réglages copiés','ok')}
function pasteSettings(){const all=selClips();if(all.length>1&&CLIPBOARD){const sel=S.sel;let n=0;for(const x of all){S.sel=x.id;if(pasteSettings.one(x))n++}S.sel=sel;buildInspector();renderTimeline();commit();S.dirty=true;return toast('Réglages collés sur '+n+' élément(s)','ok')}const c=clipById(S.sel);if(!c||!CLIPBOARD)return;const vis=t=>t==='video'||t==='image';if(!(CLIPBOARD.type===c.type||(vis(CLIPBOARD.type)&&vis(c.type))))return toast('Réglages incompatibles avec ce clip','err');
 const keep=c.type==='text'?['text']:c.type==='shape'?[]:['speed','volume'];for(const k in CLIPBOARD.p)if(!keep.includes(k))c.p[k]=CLIPBOARD.p[k];buildInspector();renderTimeline();commit();S.dirty=true;toast('Réglages collés','ok')}
pasteSettings.one=c=>{const vis=t=>t==='video'||t==='image';if(!(CLIPBOARD.type===c.type||(vis(CLIPBOARD.type)&&vis(c.type))))return false;const keep=c.type==='text'?['text']:c.type==='shape'?[]:['speed','volume'];for(const k in CLIPBOARD.p)if(!keep.includes(k))c.p[k]=CLIPBOARD.p[k];return true};

/* ================= Historique ================= */
const HI={stack:[],i:-1};
const snap=()=>JSON.stringify({t:S.tracks,c:S.clips});
function commit(){const s=snap();if(HI.stack[HI.i]===s)return;HI.stack=HI.stack.slice(0,HI.i+1);HI.stack.push(s);if(HI.stack.length>150)HI.stack.shift();HI.i=HI.stack.length-1;scheduleSave()}
function restore(s){const o=JSON.parse(s);S.tracks=o.t;S.clips=o.c;if(!clipById(S.sel))S.sel=null;renderTimeline();buildInspector();S.dirty=true;scheduleSave()}
function undo(){if(HI.i>0){HI.i--;restore(HI.stack[HI.i])}}
function redo(){if(HI.i<HI.stack.length-1){HI.i++;restore(HI.stack[HI.i])}}

/* ================= Lecture ================= */
function play(){if(S.playing)return;if(S.time>=total()-.02)S.time=0;S.playing=true;S.t0=S.time;S.n0=performance.now();updPlay()}
function pause(){S.playing=false;for(const el of els.values())el.pause();S.dirty=true;updPlay()}
function toggle(){S.playing?pause():play()}
function seek(t){S.time=clamp(t,0,Math.max(0,total()));if(S.playing){S.t0=S.time;S.n0=performance.now()}S.dirty=true}
function updPlay(){$('#playbtn').innerHTML=ic(S.playing?'pause':'play',18)}
let lastTick=0;
function loop(now){tick(now);requestAnimationFrame(loop)}
setInterval(()=>{if(performance.now()-lastTick>100)tick(performance.now())},30);
const FPSM={n:0,t:0};
function tick(now){lastTick=performance.now();if(EXP.on)return;if(S.playing){FPSM.n++;if(now-FPSM.t>500){$('#fpsLbl').textContent=Math.round(FPSM.n*1000/(now-FPSM.t))+' i/s';FPSM.n=0;FPSM.t=now}}else if(FPSM.n){FPSM.n=0;$('#fpsLbl').textContent='';FPSM.t=now}if(S.playing){S.time=S.t0+(now-S.n0)/1000;const T=total();if(S.time>=T){S.time=T;pause()}S.dirty=true}
 if(S.dirty){S.dirty=false;sync();render();updPlayhead()}}

/* ================= Timeline ================= */
const CLIP_IC={video:'video',image:'image',text:'type',shape:'shapes',fx:'sparkles',audio:'music'};
function trackLabel(tr){const v=S.tracks.filter(t=>t.type==='v'),a=S.tracks.filter(t=>t.type==='a');return tr.type==='v'?'Vidéo '+(v.length-v.indexOf(tr)):'Audio '+(a.indexOf(tr)+1)}
const trH=tr=>tr.h||(tr.type==='a'?50:64);
function clipHTML(c){const m=S.media[c.media];const z=S.zoom;let st=`left:${c.start*z}px;width:${Math.max(6,c.dur*z)}px;`,lbl='',extra='',cls=c.type;const b=[];
 if(c.type==='video'||c.type==='image'){extra+=`<canvas class="fs" data-id="${c.id}"></canvas>`;lbl=esc(m?m.name:'Média manquant');
  if(m&&m.missing)b.push(`<span class="badge err">${ic('alert',10)}introuvable</span>`);
  if(c.type==='video'&&m&&m.peaks&&c.p.volume>0){cls+=' hasw';extra+=`<div class="wband"><canvas class="wf wfv" data-id="${c.id}"></canvas></div>`}
  if(c.p.trk&&c.p.trk.pts)b.push(`<span class="badge">${ic('target',10)}</span>`);
  if(c.p.speed!==1)b.push(`<span class="badge">${c.p.speed}×</span>`);if(c.p.fx!=='none')b.push(`<span class="badge">${ic('sparkles',10)}</span>`);
  if(c.p.filterName&&c.p.filterName!=='Aucun')b.push(`<span class="badge">${ic('filter',10)}</span>`);if(c.p.chroma)b.push(`<span class="badge">${ic('keyColor',10)}</span>`);if(c.type==='video'&&c.p.volume===0)b.push(`<span class="badge">${ic('mute',10)}</span>`)}
 else if(c.type==='text'){lbl=esc(c.p.text.split('\n')[0]||' ');if(c.p.trk&&c.p.trk.pts)b.push(`<span class="badge">${ic('target',10)}</span>`)}
 else if(c.type==='shape'){lbl=esc((SHAPES.find(s=>s[0]===c.p.shape)||['','Forme'])[1]);if(c.p.trk&&c.p.trk.pts)b.push(`<span class="badge">${ic('target',10)}</span>`)}
 else if(c.type==='fx'){lbl=esc(FXN[c.p.fx]||c.p.fx);if(TRANS.has(c.p.fx))cls+=' tr'}
 else if(c.type==='audio'){extra+=`<canvas class="wf" data-id="${c.id}"></canvas>`;lbl=esc(m?m.name:'');if(c.p.speed!==1)b.push(`<span class="badge">${c.p.speed}×</span>`)}
 const icn=c.type==='fx'&&TRANS.has(c.p.fx)?'transition':CLIP_IC[c.type];
 return `<div class="clip ${cls}${isSel(c.id)?' sel'+(c.id===S.sel&&S.msel.size>1?' psel':''):''}" data-id="${c.id}" style="${st}"><div class="hl"></div>${extra}<span class="lbl">${ic(icn,12)}<span class="ln">${lbl}</span><span class="ld">${fmtS(c.dur)}</span></span>${b.length?`<div class="badges">${b.join('')}</div>`:''}<div class="hr"></div></div>`}
function drawStrip(cv){const c=clipById(cv.dataset.id);if(!c)return;const m=S.media[c.media];const el=cv.parentElement;const w=Math.min(8000,Math.max(6,Math.round(c.dur*S.zoom))),h=Math.max(10,el.clientHeight-(el.classList.contains('hasw')?16:0));
 cv.width=w;cv.height=h;cv.style.width=w+'px';cv.style.height=h+'px';const x=cv.getContext('2d');x.fillStyle=c.type==='video'?'#1d344f':'#1a4743';x.fillRect(0,0,w,h);if(!m)return;
 const tw=Math.max(20,Math.round(h*16/9));
 if(c.type==='video'&&m.strip){const {img,n}=m.strip;for(let px=0;px<w;px+=tw){const s=c.in+((px+tw/2)/S.zoom)*c.p.speed;const i=clamp(Math.floor(s/Math.max(.01,m.duration)*n),0,n-1);x.drawImage(img,i*160,0,160,90,px,0,tw,h)}}
 else{const im=c.type==='image'?m.img:null;const src=im||(m.thumb?(()=>{const i=new Image();i.src=m.thumb;return i})():null);if(src&&src.complete!==false&&(src.naturalWidth||src.width)){const iw=src.naturalWidth||src.width,ih=src.naturalHeight||src.height;const sc=Math.max(tw/iw,h/ih);for(let px=0;px<w;px+=tw){x.save();x.beginPath();x.rect(px,0,tw,h);x.clip();x.drawImage(src,px+(tw-iw*sc)/2,(h-ih*sc)/2,iw*sc,ih*sc);x.restore()}}}
 x.fillStyle='rgba(0,0,0,.35)';for(let px=tw;px<w;px+=tw)x.fillRect(px,0,1,h)}
function renderTimeline(){const z=S.zoom,T=total(),sc=$('#tlscroll');const len=Math.max(T+20,(sc.clientWidth-HEAD)/z+1);
 $('#tlinner').style.width=(HEAD+len*z)+'px';
 const step=[.1,.25,.5,1,2,5,10,15,30,60,120,300,600].find(s=>s*z>=80)||1200;let h='';
 for(let t=0;t<=len;t+=step){h+=`<div class="tick" style="left:${t*z}px">${fmtS(t)}</div>`;for(let k=1;k<5;k++)h+=`<div class="tick mn" style="left:${(t+k*step/5)*z}px"></div>`}
 $('#rticks').innerHTML=h+(S.markers||[]).map((m,i)=>`<div class="mk" data-mk="${i}" style="left:${m*z}px" title="Marqueur ${fmt(m)} — clic droit pour supprimer"></div>`).join('')+'<div id="phmark"></div>';
 const em=$('#tlEmpty');if(em)em.style.display=S.clips.length?'none':'flex';
 let r='';for(const tr of S.tracks){const cs=S.clips.filter(c=>c.track===tr.id).map(clipHTML).join('');
  r+=`<div class="trow ${tr.type}" data-track="${tr.id}" style="height:${trH(tr)}px"><div class="trs" data-trs="${tr.id}" title="Glisser pour redimensionner la piste"></div><div class="thead"><span class="tn">${ic(tr.type==='v'?'layers':'music',14)}${trackLabel(tr)}</span>${tr.type==='v'?`<button data-tact="hide" class="${tr.hidden?'off':''}" title="Masquer / afficher">${ic(tr.hidden?'eyeOff':'eye',14)}</button>`:''}<button data-tact="mute" class="${tr.muted?'off':''}" title="Couper le son">${ic(tr.muted?'mute':'volume',14)}</button><button data-tact="del" title="Supprimer la piste">${ic('x',14)}</button></div><div class="lane">${cs}</div></div>`}
 $('#rows').innerHTML=r;$$('canvas.fs').forEach(drawStrip);$$('canvas.wf').forEach(drawWave);updPlayhead()}
function drawWave(cv){const c=clipById(cv.dataset.id);if(!c)return;const m=S.media[c.media];const w=Math.min(8000,Math.max(6,Math.round(c.dur*S.zoom))),h=Math.max(10,Math.round(cv.clientHeight||30));cv.width=w;cv.height=h;cv.style.width=w+'px';
 const x=cv.getContext('2d');x.fillStyle=c.type==='audio'?'#7ef0d2':'#bcd7ff';if(!m||!m.peaks){x.fillRect(0,h/2,w,1);return}const {data,pps}=m.peaks;
 for(let i=0;i<w;i+=2){const s=c.in+(i/S.zoom)*c.p.speed;const v=data[Math.floor(s*pps)]||0;const k=Math.min(h,v*h*1.4*(c.p.volume/100)*fadeK(c,i/S.zoom));x.fillRect(i,h-Math.max(1,k),1.5,Math.max(1,k))}}
function updPlayhead(){const x=S.time*S.zoom;$('#playhead').style.left=(HEAD+x)+'px';const pm=$('#phmark');if(pm)pm.style.left=x+'px';
 $('#tdisp').innerHTML=`<b>${fmt(S.time)}</b><span>/ ${fmt(total())}</span>`;
 if(S.playing){const sc=$('#tlscroll');const px=HEAD+x;if(px>sc.scrollLeft+sc.clientWidth-40||px<sc.scrollLeft+HEAD)sc.scrollLeft=px-HEAD-60}}
const xToTime=cx=>{const r=$('#tlinner').getBoundingClientRect();return Math.max(0,(cx-r.left-HEAD)/S.zoom)};
function trackAtY(y){for(const r of $$('.trow')){const b=r.getBoundingClientRect();if(y>=b.top&&y<b.bottom)return S.tracks.find(t=>t.id===r.dataset.track)}return null}
S.snapPx=14;let snapAt=null;
function snapT(v,c,offs){snapAt=null;if(!S.snap)return v;const thr=S.snapPx/S.zoom;const pts=[0,S.time,...(S.markers||[])];for(const x of S.clips)if(x!==c){pts.push(x.start,x.start+x.dur)}
 let best=null,bd=thr,bp=null;for(const o of offs)for(const p of pts){const d=Math.abs(v+o-p);if(d<bd){bd=d;best=p-o;bp=p}}if(best!==null)snapAt=bp;return best===null?v:best}
function showSnap(){const l=$('#snapline');if(snapAt===null){l.style.display='none';return}l.style.display='block';l.style.left=(HEAD+snapAt*S.zoom)+'px'}
function resolveOverlap(c,o){const tr=trackOf(c);if(free(tr,c.start,c.start+c.dur,c))return true;
 const cands=[];for(const x of S.clips)if(x!==c&&x.track===c.track){cands.push(x.start+x.dur,x.start-c.dur)}
 let best=null,bd=Infinity;for(const s of cands){if(s<0)continue;if(!free(tr,s,s+c.dur,c))continue;const d=Math.abs(s-c.start);if(d<bd){bd=d;best=s}}
 if(best!==null&&bd<=Math.max(2,c.dur*1.5)){c.start=best;return true}Object.assign(c,o);return false}
function scrub(e){seek(xToTime(e.clientX));const mv=ev=>seek(xToTime(ev.clientX));const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)}
$('#ruler').addEventListener('pointerdown',e=>{if(e.target.closest('.corner'))return;const mk=e.target.closest('[data-mk]');if(mk&&e.button===0){seek(S.markers[+mk.dataset.mk]);return}if(e.button!==0)return;scrub(e)});
$('#ruler').addEventListener('contextmenu',e=>{const mk=e.target.closest('[data-mk]');if(!mk)return;S.markers.splice(+mk.dataset.mk,1);renderTimeline();scheduleSave()});
function addMarker(t){S.markers=S.markers||[];if(S.markers.some(m=>Math.abs(m-t)<.05))return;S.markers.push(+t.toFixed(3));S.markers.sort((a,b)=>a-b);renderTimeline();scheduleSave()}
function detectBeats(c){const m=S.media[c.media];if(!m||!m.peaks)return toast('Forme d’onde indisponible pour ce son','err');const {data,pps}=m.peaks;
 const i0=Math.floor(c.in*pps),i1=Math.min(data.length,Math.floor((c.in+c.dur*c.p.speed)*pps));const fl=[];for(let i=i0+1;i<i1;i++)fl.push(Math.max(0,data[i]-data[i-1]));
 const win=Math.round(pps*.6),out=[];let last=-1;for(let i=0;i<fl.length;i++){let s=0,n=0;for(let k=Math.max(0,i-win);k<Math.min(fl.length,i+win);k++){s+=fl[k];n++}const thr=s/n*1.8+.02;
  if(fl[i]>thr&&fl[i]>=(fl[i-1]||0)&&fl[i]>=(fl[i+1]||0)){const t=(i+1)/pps;if(last<0||t-last>.28){out.push(c.start+t/c.p.speed);last=t}}}
 S.markers=S.markers||[];let n=0;for(const t of out)if(!S.markers.some(x=>Math.abs(x-t)<.05)){S.markers.push(+t.toFixed(3));n++}S.markers.sort((a,b)=>a-b);renderTimeline();scheduleSave();toast(n+' temps forts marqués','ok')}
$('#rows').addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('.thead'))return;const ce=e.target.closest('.clip');
 if(!ce){if(e.target.closest('.lane'))laneDown(e);return}
 const c=clipById(ce.dataset.id);if(!c)return;
 if(e.ctrlKey||e.metaKey){toggleSel(c.id);return}
 if(e.shiftKey){rangeSel(c.id);return}
 const grp=isSel(c.id)&&selClips().length>1;if(!grp)select(c.id);else if(S.sel!==c.id){S.sel=c.id;buildInspector();paintSel()}
 const go=grp?selClips().map(x=>({c:x,start:x.start,track:x.track})):null;const m=S.media[c.media];
 const mode=e.target.classList.contains('hl')?'l':e.target.classList.contains('hr')?'r':'m';
 const t0=xToTime(e.clientX),o={start:c.start,dur:c.dur,in:c.in,track:c.track};let moved=false;
 const mv=ev=>{if(!moved&&Math.abs(ev.clientX-e.clientX)<4&&Math.abs(ev.clientY-e.clientY)<4)return;moved=true;const d=xToTime(ev.clientX)-t0;const sp=c.p.speed||1;
  if(mode==='m'&&go){let dd=Math.max(0,snapT(Math.max(0,o.start+d),c,[0,c.dur]))-o.start;const mn=Math.min(...go.map(g=>g.start));if(mn+dd<0)dd=-mn;
   const tr=trackAtY(ev.clientY);const ix=id=>S.tracks.findIndex(t=>t.id===id);const di=tr?S.tracks.indexOf(tr)-ix(o.track):0;
   const ok=go.every(g=>{const t=S.tracks[ix(g.track)+di];return t&&compat(g.c,t)});for(const g of go){g.c.start=g.start+dd;g.c.track=ok?S.tracks[ix(g.track)+di].id:g.track}}
  else if(mode==='m'){c.start=Math.max(0,snapT(Math.max(0,o.start+d),c,[0,c.dur]));const tr=trackAtY(ev.clientY);if(tr&&compat(c,tr))c.track=tr.id}
  else if(mode==='l'){const minS=isMediaT(c)?o.start-o.in/sp:0;let ns=snapT(o.start+d,c,[0]);ns=clamp(ns,Math.max(0,minS),o.start+o.dur-.1);c.start=ns;c.dur=o.dur-(ns-o.start);if(isMediaT(c))c.in=Math.max(0,o.in+(ns-o.start)*sp)}
  else{const maxE=isMediaT(c)&&m?o.start+(m.duration-o.in)/sp:Infinity;let ne=snapT(o.start+o.dur+d,c,[0]);ne=clamp(ne,o.start+.1,maxE);c.dur=ne-o.start}
  renderTimeline();showSnap();S.dirty=true;const it=$('#itime');if(it)it.textContent=timeTxt(c)};
 const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);snapAt=null;showSnap();
  if(!moved&&go){select(c.id);return}
  if(moved&&mode==='m'&&go){const set=new Set(go.map(g=>g.c));if(!go.every(g=>freeGrp(g.c,set))){for(const g of go){g.c.start=g.start;g.c.track=g.track}toast('Pas de place ici pour tout le groupe','err')}renderTimeline();paintSel();commit();buildInspector();S.dirty=true;return}
  if(moved){if(mode==='m'){if(!resolveOverlap(c,o))toast('Pas de place ici sur cette piste','err')}else if(!free(trackOf(c),c.start,c.start+c.dur,c)){Object.assign(c,o);toast('Emplacement déjà occupé','err')}
   renderTimeline();commit();buildInspector();S.dirty=true}};
 addEventListener('pointermove',mv);addEventListener('pointerup',up)});
$('#rows').addEventListener('pointerdown',e=>{const h=e.target.closest('[data-trs]');if(!h)return;e.stopPropagation();e.preventDefault();
 const tr=S.tracks.find(t=>t.id===h.dataset.trs);const h0=trH(tr),y0=e.clientY;
 const mv=ev=>{tr.h=Math.round(clamp(h0+ev.clientY-y0,34,200));const row=$(`.trow[data-track="${tr.id}"]`);if(row)row.style.height=tr.h+'px'};
 const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);renderTimeline();commit()};addEventListener('pointermove',mv);addEventListener('pointerup',up)},true);
$('#rows').addEventListener('click',e=>{const b=e.target.closest('[data-tact]');if(!b)return;const tr=S.tracks.find(t=>t.id===b.closest('.trow').dataset.track);const a=b.dataset.tact;
 if(a==='hide')tr.hidden=!tr.hidden;if(a==='mute')tr.muted=!tr.muted;
 if(a==='del'){if(S.clips.some(c=>c.track===tr.id))return toast('Vide la piste avant de la supprimer','err');S.tracks=S.tracks.filter(t=>t!==tr)}
 renderTimeline();commit();S.dirty=true});
$('#rows').addEventListener('dblclick',e=>{const ce=e.target.closest('.clip');if(ce){const c=clipById(ce.dataset.id);if(c&&c.type==='text')focusText()}});
function setTrackH(h){for(const tr of S.tracks)tr.h=Math.round(clamp(h*(tr.type==='a'?.8:1),34,220));renderTimeline();const s=$('#trkH');if(s){s.value=h;rangeFill(s)}}
$('#trkH').oninput=e=>setTrackH(+e.target.value);
$('#tlscroll').addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;
 if(e.shiftKey||e.target.closest('.thead')||e.target.closest('.corner')){e.preventDefault();const cur=trH(S.tracks.find(t=>t.type==='v')||{type:'v'});setTrackH(cur*(e.deltaY<0?1.12:1/1.12));clearTimeout(setTrackH._t);setTrackH._t=setTimeout(commit,500);return}
 e.preventDefault();const t=xToTime(e.clientX);const sc=$('#tlscroll');const off=e.clientX-sc.getBoundingClientRect().left;
 setZoom(S.zoom*(e.deltaY<0?1.15:1/1.15));sc.scrollLeft=HEAD+t*S.zoom-off},{passive:false});
function setZoom(z){S.zoom=clamp(z,8,400);const zi=$('#zoom');zi.value=S.zoom;rangeFill(zi);renderTimeline()}
function rangeFill(i){const a=+i.min||0,b=+i.max||100;i.style.setProperty('--pct',((+i.value-a)/(b-a)*100)+'%')}

/* ================= Aperçu principal ================= */
let guides=null;
function cpt(e){const r=OC.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*S.W,y:(e.clientY-r.top)/r.height*S.H,k:S.W/r.width}}
function hit(b,x,y){const dx=x-b.cx,dy=y-b.cy,c=Math.cos(-b.r),s=Math.sin(-b.r);const lx=dx*c-dy*s,ly=dx*s+dy*c;return Math.abs(lx)<=Math.abs(b.w)/2&&Math.abs(ly)<=Math.abs(b.h)/2}
function corner(b,fx,fy){const lx=fx*Math.abs(b.w)/2,ly=fy*Math.abs(b.h)/2,c=Math.cos(b.r),s=Math.sin(b.r);return {x:b.cx+lx*c-ly*s,y:b.cy+lx*s+ly*c}}
function handles(b,k){const br=corner(b,1,1),tp=corner(b,0,-1);return {br,rot:{x:tp.x+Math.sin(b.r)*30*k,y:tp.y-Math.cos(b.r)*30*k},tp}}
function pickAt(x,y){const t=S.time;for(const tr of S.tracks){if(tr.type!=='v'||tr.hidden)continue;const cs=S.clips.filter(c=>c.track===tr.id&&c.type!=='fx'&&t>=c.start&&t<c.start+c.dur).sort((a,b)=>b.start-a.start);
 for(const c of cs){const b=S.bounds[c.id];if(b&&hit(b,x,y))return c}}return null}
function drawOverlay(){const W=S.W,H=S.H;OX.clearRect(0,0,W,H);const k=S.W/(OC.clientWidth||W);
 if(S.grid){OX.save();OX.strokeStyle='rgba(255,255,255,.35)';OX.lineWidth=1*k;OX.beginPath();for(const f of [1/3,2/3]){OX.moveTo(W*f,0);OX.lineTo(W*f,H);OX.moveTo(0,H*f);OX.lineTo(W,H*f)}OX.stroke();OX.restore()}
 if(S.safe){OX.save();OX.lineWidth=1.5*k;OX.setLineDash([6*k,5*k]);
  if(H>W){OX.fillStyle='rgba(240,80,110,.16)';OX.strokeStyle='rgba(240,80,110,.7)';const zones=[[0,0,W,H*.09],[W*.84,H*.38,W*.16,H*.47],[0,H*.81,W,H*.19]];for(const z of zones){OX.fillRect(...z);OX.strokeRect(...z)}
   OX.fillStyle='rgba(255,255,255,.75)';OX.font=`${12*k}px Inter,sans-serif`;OX.fillText('Interface de l’app',8*k,H*.81+18*k)}
  else{OX.strokeStyle='rgba(46,230,197,.6)';OX.strokeRect(W*.05,H*.05,W*.9,H*.9);OX.strokeStyle='rgba(255,255,255,.35)';OX.strokeRect(W*.1,H*.1,W*.8,H*.8)}OX.restore()}
 if(guides){OX.save();OX.strokeStyle='#ff3cac';OX.lineWidth=1.5*k;OX.setLineDash([6*k,5*k]);if(guides.x){OX.beginPath();OX.moveTo(W/2,0);OX.lineTo(W/2,H);OX.stroke()}if(guides.y){OX.beginPath();OX.moveTo(0,H/2);OX.lineTo(W,H/2);OX.stroke()}OX.restore()}
 if(marq){OX.save();OX.fillStyle='rgba(46,230,197,.12)';OX.strokeStyle='#2ee6c5';OX.lineWidth=1.2*k;OX.setLineDash([6*k,4*k]);OX.fillRect(marq.x0,marq.y0,marq.x1-marq.x0,marq.y1-marq.y0);OX.strokeRect(marq.x0,marq.y0,marq.x1-marq.x0,marq.y1-marq.y0);OX.restore()}
 if(!EXP.on)for(const s2 of selClips()){if(s2.id===S.sel)continue;const b=S.bounds[s2.id];if(!b||S.time<s2.start||S.time>=s2.start+s2.dur)continue;OX.save();OX.translate(b.cx,b.cy);OX.rotate(b.r);OX.strokeStyle='rgba(46,230,197,.9)';OX.setLineDash([7*k,4*k]);OX.lineWidth=1.6*k;OX.strokeRect(-Math.abs(b.w)/2,-Math.abs(b.h)/2,Math.abs(b.w),Math.abs(b.h));OX.restore()}
 const c=clipById(S.sel);if(!c||!S.bounds[c.id]||EXP.on)return;drawTrackPath(c,k);const b=S.bounds[c.id];const h=handles(b,k);
 OX.save();OX.translate(b.cx,b.cy);OX.rotate(b.r);OX.strokeStyle='#2ee6c5';OX.lineWidth=1.6*k;OX.strokeRect(-Math.abs(b.w)/2,-Math.abs(b.h)/2,Math.abs(b.w),Math.abs(b.h));OX.restore();
 OX.save();OX.strokeStyle='#2ee6c5';OX.lineWidth=1.5*k;OX.beginPath();OX.moveTo(h.tp.x,h.tp.y);OX.lineTo(h.rot.x,h.rot.y);OX.stroke();
 for(const p of [h.br,h.rot]){OX.fillStyle='#fff';OX.beginPath();OX.arc(p.x,p.y,7*k,0,PI*2);OX.fill();OX.lineWidth=2*k;OX.strokeStyle='#2ee6c5';OX.stroke()}OX.restore()}
OC.addEventListener('pointerdown',e=>{if(e.button!==0)return;const P=cpt(e);let c=clipById(S.sel),mode=null;
 if(c&&S.bounds[c.id]){const h=handles(S.bounds[c.id],P.k);if(Math.hypot(P.x-h.br.x,P.y-h.br.y)<14*P.k)mode='scale';else if(Math.hypot(P.x-h.rot.x,P.y-h.rot.y)<14*P.k)mode='rot'}
 if(!mode){const hc=pickAt(P.x,P.y);const mod=e.ctrlKey||e.metaKey||e.shiftKey;if(!hc){canvasMarq(e,P,mod);return}
  if(mod){toggleSel(hc.id);return}c=hc;const g=isSel(c.id)&&selClips().length>1;if(!g){if(S.sel!==c.id)select(c.id)}else if(S.sel!==c.id){S.sel=c.id;buildInspector();paintSel()}mode='move'}
 const go=mode==='move'&&selClips().length>1?selClips().filter(x=>x!==c&&x.p&&x.type!=='audio'&&x.type!=='fx').map(x=>({c:x,x:x.p.x,y:x.p.y})):null;
 const b=S.bounds[c.id],p=c.p,o={x:p.x,y:p.y,scale:p.scale,rot:p.rot};const d0=Math.max(1,Math.hypot(P.x-b.cx,P.y-b.cy));let moved=false;
 OC.setPointerCapture(e.pointerId);
 const mv=ev=>{const Q=cpt(ev);moved=true;
  if(mode==='move'){let nx=o.x+(Q.x-P.x)/S.W,ny=o.y+(Q.y-P.y)/S.H;guides={};if(Math.abs(nx-.5)<8*Q.k/S.W){nx=.5;guides.x=1}if(Math.abs(ny-.5)<8*Q.k/S.H){ny=.5;guides.y=1}p.x=nx;p.y=ny;if(go)for(const g of go){g.c.p.x=g.x+(nx-o.x);g.c.p.y=g.y+(ny-o.y)}}
  else if(mode==='scale')p.scale=clamp(o.scale*Math.hypot(Q.x-b.cx,Q.y-b.cy)/d0,.02,20);
  else{let a=Math.atan2(Q.y-b.cy,Q.x-b.cx)*180/PI+90;if(a>180)a-=360;for(const s of [-180,-135,-90,-45,0,45,90,135,180])if(Math.abs(a-s)<4)a=s;p.rot=Math.round(a)}
  S.dirty=true;updInspVals()};
 const up=()=>{OC.removeEventListener('pointermove',mv);OC.removeEventListener('pointerup',up);guides=null;S.dirty=true;if(moved)commit();else if(go)select(c.id)};
 OC.addEventListener('pointermove',mv);OC.addEventListener('pointerup',up)});
OC.addEventListener('pointermove',e=>{if(e.buttons)return;const P=cpt(e);const c=clipById(S.sel);let cur='default';
 if(c&&S.bounds[c.id]){const h=handles(S.bounds[c.id],P.k);if(Math.hypot(P.x-h.br.x,P.y-h.br.y)<14*P.k)cur='nwse-resize';else if(Math.hypot(P.x-h.rot.x,P.y-h.rot.y)<14*P.k)cur='grab'}
 if(cur==='default'&&pickAt(P.x,P.y))cur='move';OC.style.cursor=cur});
OC.addEventListener('dblclick',()=>{const c=clipById(S.sel);if(c&&c.type==='text')focusText()});
OC.addEventListener('wheel',e=>{const c=clipById(S.sel);if(!c||c.type==='audio'||c.type==='fx')return;e.preventDefault();c.p.scale=clamp(c.p.scale*(e.deltaY<0?1.05:1/1.05),.02,20);S.dirty=true;updInspVals();clearTimeout(OC._t);OC._t=setTimeout(commit,400)},{passive:false});
function fitPreview(){const v=$('#view');if(!v)return;const aw=v.clientWidth-32,ah=v.clientHeight-32;const s=Math.max(.05,Math.min(aw/S.W,ah/S.H));
 const wr=$('#cvwrap');wr.style.width=Math.floor(S.W*s)+'px';wr.style.height=Math.floor(S.H*s)+'px';$('#fmtLbl').textContent=S.fmt+' · '+S.W+'×'+S.H;S.dirty=true}

/* ================= Aperçu au survol ================= */
const PVC=$('#pvc'),PVX=PVC.getContext('2d');
const PV={on:false,spec:null,t0:0,snap:null,raf:0,w:320,h:180};
function hasVisualAt(t){return S.clips.some(c=>c.type!=='audio'&&c.type!=='fx'&&t>=c.start&&t<c.start+c.dur)}
function pvSize(){const r=S.W/S.H;return r>=1?[320,Math.round(320/r)]:[Math.round(300*r),300]}
function pvShow(anchor,spec,title,desc){const [w,h]=pvSize();PV.w=w;PV.h=h;if(PVC.width!==w||PVC.height!==h){PVC.width=w;PVC.height=h}
 PV.spec=spec;PV.t0=performance.now();PV.snap=null;
 if(spec.kind!=='clip'&&hasVisualAt(S.time)){const [c,x]=mk();c.width=w;c.height=h;const sel=S.sel;S.sel=null;render();S.sel=sel;x.drawImage(MC,0,0,w,h);PV.snap=c;S.dirty=true}
 $('#pvt').textContent=title||'';$('#pvd').textContent=desc||'';$('#pvd').style.display=desc?'block':'none';
 const el=$('#pv'),r=anchor.getBoundingClientRect(),ph=h+(desc?62:44),pw=w+14;
 const inInsp=!!anchor.closest('#insp');let x=inInsp?$('#insp').getBoundingClientRect().left-pw-10:$('#panel').getBoundingClientRect().right+10;
 let y=clamp(r.top+r.height/2-ph/2,8,innerHeight-ph-8);el.style.left=x+'px';el.style.top=y+'px';el.classList.add('show');
 if(!PV.on){PV.on=true;PV.raf=requestAnimationFrame(pvTick)}}
function pvHide(){PV.on=false;$('#pv').classList.remove('show');cancelAnimationFrame(PV.raf)}
function pvTick(now){if(!PV.on)return;try{pvDraw((now-PV.t0)/1000)}catch(e){console.warn(e)}PV.raf=requestAnimationFrame(pvTick)}
const fakeText=p=>({id:'pv-text',type:'text',start:0,dur:3,p:{...VD,...TD,...p}});
const fakeShape=k=>({id:'pv-shape',type:'shape',start:0,dur:3,p:{...VD,...SD,shape:k,...shapeGeom(k),animIn:k==='progress'?'none':'pop',animInDur:.45}});
function clearCtx(ctx,W,H){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';ctx.clearRect(0,0,W,H);ctx.restore()}
function adjustCanvas(ctx,cv,W,H,p){TX.clearRect(0,0,W,H);TX.drawImage(cv,0,0);clearCtx(ctx,W,H);ctx.save();ctx.filter=filterStr(p);ctx.drawImage(TC,0,0);ctx.filter='none';adjOverlays(ctx,p,0,0,W,H,TC,0,0,W,H);ctx.restore();if(p.ai||p.sharp)enhance(ctx,ctx.canvas,p)}
function pvDraw(t){const W=PV.w,H=PV.h,ctx=PVX,sp=PV.spec;withSize(W,H,()=>{clearCtx(ctx,W,H);
 const base=v=>{if(PV.snap)ctx.drawImage(PV.snap,0,0,W,H);else drawDemo(ctx,W,H,t,v||0)};
 switch(sp.kind){
  case 'fx':{const tr=TRANS.has(sp.k);const dur=tr?1.2:3,cyc=tr?2.1:3;const lt=Math.min(t%cyc,dur-.001);base(tr&&lt>dur/2?1:0);applyFx(ctx,PVC,sp.k,tr?1:.75,t,lt,dur,false);break}
  case 'text':base(0);drawText(ctx,fakeText(sp.p),Math.min(t%3.6,2.999));break;
  case 'shape':base(0);drawShape(ctx,fakeShape(sp.k),t%3);break;
  case 'sticker':{base(0);const im=sp.img;if(im.complete&&im.naturalWidth){const k=Math.min(t/.35,1),sc=Math.max(0,E.back(k))*.5*Math.min(W,H)/im.naturalWidth;const fy=Math.sin(t*2)*6;ctx.drawImage(im,W/2-im.naturalWidth*sc/2,H/2-im.naturalHeight*sc/2+fy,im.naturalWidth*sc,im.naturalHeight*sc)}break}
  case 'filter':base(0);adjustCanvas(ctx,PVC,W,H,{...ADJ,...FILTERS[sp.name]});break;
  case 'clip':{const c=sp.clip;const f=JSON.parse(JSON.stringify(c));f.id=c.id;const k=sp.key;
   if(k==='filterName')Object.assign(f.p,ADJ,FILTERS[sp.val]||{});else if(k==='shape'){f.p.shape=sp.val;Object.assign(f.p,shapeGeom(sp.val),{x:.5,y:.5})}else f.p[k]=sp.val;
   let lt;if(k==='animIn'){f.p.animOut='none';const d=(f.p.animInDur||.5)+.9;lt=Math.min(t%d,f.dur-.001)}
   else if(k==='animOut'){f.p.animIn='none';const d=(f.p.animOutDur||.5)+.9;lt=Math.min(Math.max(0,f.dur-d)+(t%d),f.dur-.001)}
   else{f.p.animIn='none';f.p.animOut='none';lt=t%Math.max(1,Math.min(f.dur,4))}
   if(c.type==='fx'){base(TRANS.has(sp.val)&&lt>f.dur/2?1:0);applyFx(ctx,PVC,f.p.fx,f.p.fxAmt/100,t,lt,f.dur,false);break}
   if(c.type==='video'||c.type==='image'){ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)}else{drawDemo(ctx,W,H,t,0);ctx.fillStyle='rgba(0,0,0,.3)';ctx.fillRect(0,0,W,H)}
   drawClip(ctx,f,lt);if(f.p.fx&&f.p.fx!=='none')applyFx(ctx,PVC,f.p.fx,f.p.fxAmt/100,t,lt,f.dur,false);break}
 }})}
document.addEventListener('pointerover',e=>{const a=e.target.closest('[data-pv]');if(!a){if(PV.on&&!e.target.closest('#pv'))pvHide();return}if(PV.anchor===a&&PV.on)return;PV.anchor=a;
 const d=a.dataset,c=clipById(S.sel);
 if(d.pv==='fx')pvShow(a,{kind:'fx',k:d.k},FXN[d.k],FXD[d.k]);
 else if(d.pv==='tp'){const [n,p]=TP[+d.k];pvShow(a,{kind:'text',p},n,'Clique pour ajouter'+(c&&c.type==='text'?' / appliquer au texte sélectionné':''))}
 else if(d.pv==='st3'){const im=new Image();im.src=d.k;pvShow(a,{kind:'sticker',img:im},'Sticker 3D','Clique pour ajouter · combine avec le suivi d’objet')}
 else if(d.pv==='st')pvShow(a,{kind:'text',p:{text:d.k,font:'Segoe UI Emoji',weight:400,size:300,animIn:'pop',animInDur:.35}},'Sticker','Clique pour ajouter · combine avec le suivi d’objet');
 else if(d.pv==='sh')pvShow(a,{kind:'shape',k:d.k},(SHAPES.find(s=>s[0]===d.k)||[])[1],'Clique pour ajouter');
 else if(d.pv==='fl'){if(c&&(c.type==='video'||c.type==='image'))pvShow(a,{kind:'clip',clip:c,key:'filterName',val:d.k},d.k,'Aperçu sur ton clip');else pvShow(a,{kind:'filter',name:d.k},d.k,'Sélectionne une vidéo ou une image pour l’appliquer')}
 else if(d.pv==='pick'&&c){const raw=d.v;const val=isNaN(+raw)||raw===''?raw:+raw;pvShow(a,{kind:'clip',clip:c,key:d.k,val},a.textContent,'')}});
addEventListener('pointerdown',()=>{if(PV.on)pvHide();PV.anchor=null},true);
addEventListener('blur',()=>pvHide());

/* ================= Vignettes animées ================= */
const THUMBS=new Map();const thumbQ=[];let thumbBusy=false;const [THC,THX]=mk();const [SPC,SPX]=mk();
const NF=16;
(()=>{const [c,x]=mk();c.width=480;c.height=270;drawDemo(x,480,270,1.2,0);DEMO_IMG=new Image();DEMO_IMG.src=c.toDataURL('image/jpeg',.9)})();
const fakeVis=p=>({id:'pv-vis',type:'image',media:'__demo',start:0,dur:3,p:{...VD,scale:.62,...p}});
const fakeSample=p=>({id:'pv-smp',type:'text',start:0,dur:3,p:{...VD,...TD,text:'Aa',font:'Montserrat',weight:900,size:560,stroke:12,strokeColor:'#7c3aed',...p}});
function bgDark(ctx,W,H){const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'#1f2433');g.addColorStop(1,'#0d0f15');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
function fxHash(k){let h=0;for(const ch of k)h=(h*31+ch.charCodeAt(0))>>>0;return h}
function thumbSpec(key){const [kind,...r]=key.split(':');const k=r.join(':');
 switch(kind){
  case 'fx':{const tr=TRANS.has(k),hv=fxHash(k),v=tr?0:hv%2,t0=1.3+(hv%7)*.4;
   return {W:192,H:108,n:NF,d:tr?1.5:2.4,draw:(ctx,cv,i,W,H)=>{const dur=tr?1.2:3;const lt=tr?i/(NF-1)*dur*.999:i/NF*dur;drawDemo(ctx,W,H,t0+lt,tr?(lt>dur/2?1:0):v);applyFx(ctx,cv,k,tr?1:.8,t0+lt,lt,dur,false)}}}
  case 'tp':{const pr=TP[+k][1];return {W:192,H:108,n:NF,d:2.4,draw:(ctx,cv,i,W,H)=>{bgDark(ctx,W,H);
   const f=fakeText({...pr,text:pr.loop==='karaoke'?'Ka ra oké':'Titre',y:.5,rot:pr.rot||0,size:Math.min(430,Math.max(300,(pr.size||90)*3)),extrude:(pr.extrude||0)*2,stroke:(pr.stroke||0)*1.6,stroke2:(pr.stroke2||0)*1.6,bgPad:(pr.bgPad??22)*1.5,animOut:'none'});
   drawText(ctx,f,Math.min(i/(NF-1)*2.6,2.99))}}}
  case 'st':return {W:96,H:96,n:1,draw:(ctx,cv,i,W,H)=>{ctx.fillStyle='#181b22';ctx.fillRect(0,0,W,H);ctx.font=`${W*.62}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(k,W/2,H/2+W*.04)}};
  case 'sh':return {W:120,H:120,n:NF,d:1.6,draw:(ctx,cv,i,W,H)=>{ctx.fillStyle='#14161c';ctx.fillRect(0,0,W,H);if(k==='blurBox'||k==='pixelBox')drawDemo(ctx,W,H,1.2,1);
   const f=fakeShape(k);const sc=Math.min(760/Math.max(f.p.w,1),760/Math.max(f.p.h,1),1.6);f.p.w*=sc;f.p.h*=sc;if(k==='progress'){f.p.y=.5;f.p.h=60}drawShape(ctx,f,k==='progress'?i/(NF-1)*2.99:Math.min(i/(NF-1)*1.2,1.2))}};
  case 'fl':return {W:192,H:108,n:1,draw:(ctx,cv,i,W,H)=>{drawDemo(ctx,W,H,1.3,0);adjustCanvas(ctx,cv,W,H,{...ADJ,...FILTERS[k]})}};
  case 'an':{const [dir,a,tt]=k.split(':');return {W:128,H:72,n:NF,d:1.5,needImg:tt==='vis',draw:(ctx,cv,i,W,H)=>{bgDark(ctx,W,H);
   const p=dir==='in'?{animIn:a,animInDur:.8}:{animOut:a,animOutDur:.8};const f=tt==='vis'?fakeVis(p):fakeSample(p);const q=i/(NF-1)*1.2;drawClip(ctx,f,dir==='in'?q:Math.min(1.8+q,2.999))}}}
  case 'lp':{const [a,tt]=k.split(':');return {W:128,H:72,n:NF,d:2,needImg:tt==='vis',draw:(ctx,cv,i,W,H)=>{bgDark(ctx,W,H);const f=tt==='vis'?fakeVis({loop:a}):fakeSample({loop:a});drawClip(ctx,f,.2+i/NF*2)}}}
  case 'mo':return {W:128,H:72,n:NF,d:2,needImg:true,draw:(ctx,cv,i,W,H)=>{bgDark(ctx,W,H);drawClip(ctx,fakeVis({motion:k,motionAmt:100,scale:1,fit:'cover'}),i/(NF-1)*2.99)}};
  case 'mk':return {W:128,H:72,n:1,needImg:true,draw:(ctx,cv,i,W,H)=>{bgDark(ctx,W,H);drawClip(ctx,fakeVis({mask:k,maskRadius:120,scale:.85}),1)}};
 }return null}
function makeThumbFor(key){const sp=thumbSpec(key);if(!sp)return null;const {W,H,n}=sp;if(THC.width!==W||THC.height!==H){THC.width=W;THC.height=H}SPC.width=W*n;SPC.height=H;
 withSize(W,H,()=>{for(let i=0;i<n;i++){clearCtx(THX,W,H);THX.save();sp.draw(THX,THC,i,W,H);THX.restore();SPX.drawImage(THC,i*W,0)}});
 return {url:SPC.toDataURL('image/jpeg',.82),n,d:sp.d||1.6}}
function applyThumb(el,th){if(!th.url)return;el.style.backgroundImage=`url(${th.url})`;if(th.n>1){el.classList.add('anim');el.style.backgroundSize=`${th.n*100}% 100%`;el.style.animationDuration=th.d+'s';el.style.animationTimingFunction=`steps(${th.n},jump-none)`}}
function queueThumbs(root){root.querySelectorAll('[data-th]').forEach(el=>{const k=el.dataset.th;if(THUMBS.has(k))applyThumb(el,THUMBS.get(k));else thumbQ.push(el)});pumpThumbs()}
function pumpThumbs(){if(thumbBusy)return;thumbBusy=true;const step=()=>{const t0=performance.now();
 while(thumbQ.length&&performance.now()-t0<14){const el=thumbQ.shift();const k=el.dataset.th;
  if(!THUMBS.has(k)){const sp=thumbSpec(k);if(sp&&sp.needImg&&!(DEMO_IMG&&DEMO_IMG.complete&&DEMO_IMG.naturalWidth)){thumbQ.push(el);break}
   try{const th=makeThumbFor(k);THUMBS.set(k,th||{url:'',n:1})}catch(e){console.warn(k,e);THUMBS.set(k,{url:'',n:1})}}
  if(el.isConnected)applyThumb(el,THUMBS.get(k))}
 if(thumbQ.length)setTimeout(step,16);else thumbBusy=false};step()}
let fontT=0;function onFontLoaded(){clearTimeout(fontT);fontT=setTimeout(()=>{for(const k of [...THUMBS.keys()])if(k.startsWith('tp:'))THUMBS.delete(k);queueThumbs($('#tgrid'))},400)}

/* ================= Inspecteur ================= */
const Rg=(k,l,a,b,s,u)=>({k,l,t:'range',a,b,s,u});const Cl=(k,l)=>({k,l,t:'color'});const Ck=(k,l)=>({k,l,t:'check'});const Sl=(k,l,o)=>({k,l,t:'select',o});
const Pk=(k,o,cls,th)=>({k,t:'pick',o,cls,th});const Sg=(k,l,o)=>({k,l,t:'seg',o});const Nb=(k,l)=>({k,l,t:'number'});const Tx=(k,l)=>({k,l,t:'textarea'});
const TRANSFORM=[Rg('x','Position X',0,1,.001),Rg('y','Position Y',0,1,.001),Rg('scale','Taille',.05,5,.01,'×'),Rg('rot','Rotation',-180,180,1,'°'),Rg('opacity','Opacité',0,1,.01),Ck('flipH','Miroir horizontal'),Ck('flipV','Miroir vertical'),Sl('blend','Mode de fusion',BLENDS)];
const FX_OPTS=()=>[['none','Aucun'],...FX.filter(([c])=>c!=='Transitions').flatMap(([,l])=>l.map(([k,n])=>[k,n]))];
const ANIM_SECS=(an,lo,tt)=>[{h:'Entrée',f:[Pk('animIn',an,'',v=>`an:in:${v}:${tt}`),Rg('animInDur','Durée',.1,4,.05,'s')]},{h:'Sortie',f:[Pk('animOut',an,'',v=>`an:out:${v}:${tt}`),Rg('animOutDur','Durée',.1,4,.05,'s')]},{h:'En boucle',f:[Pk('loop',lo,'',v=>`lp:${v}:${tt}`),Rg('loopSpeed','Vitesse',.2,4,.05,'×')]}];
const FX_SEC={h:'Effet sur ce clip',f:[Pk('fx',FX_OPTS(),'',v=>'fx:'+v),Rg('fxAmt','Intensité',0,100,1,'%')]};
const TRACK_SEC={h:'Suivi d’objet',f:[Rg('trkSize','Taille de la zone suivie',2,20,.5,'%'),Sg('trkFps','Précision',[[10,'Rapide'],[15,'Normale'],[30,'Précise']])],extra:c=>{const t=c.p.trk;
 return t&&t.pts&&t.pts.length?`<div class="trkok">${ic('target',16)}<div><b>Suivi actif</b><span>${t.pts.length} positions · ${fmtS(t.pts[0].t+c.start)} → ${fmtS(t.pts[t.pts.length-1].t+c.start)}</span></div></div><div class="row2"><button class="btn" data-act="track">${ic('reset',14)}Refaire</button><button class="btn danger" data-act="untrack">${ic('x',14)}Retirer</button></div>`
 :`<p class="hint">Place la tête de lecture au début, clique sur le bouton puis sur l’objet à suivre dans l’aperçu. Kadr analyse la vidéo et l’élément suit automatiquement l’objet (parfait pour un emoji ou un floutage).</p><button class="btn pri wide" data-act="track">${ic('target',15)}Choisir l’objet à suivre</button>`}};
const DUR_SEC={h:'Durée',f:[Nb('_dur','Durée (secondes)')]};
const SPEED_SEC={h:'Vitesse',f:[Sg('speed','',[[.25,'0,25×'],[.5,'0,5×'],[1,'1×'],[1.5,'1,5×'],[2,'2×'],[4,'4×']]),Rg('speed','Vitesse précise',.25,4,.05,'×')]};
function schema(c){
 if(c.type==='text')return {Texte:[{h:'Contenu',f:[Tx('text','')]},{h:'Police',f:[Sl('font','Police',FONTS.map(f=>[f,f])),Rg('size','Taille',8,400,1),Sl('weight','Graisse',[[300,'Fine'],[400,'Normale'],[700,'Grasse'],[800,'Extra grasse'],[900,'Ultra grasse']]),Ck('italic','Italique'),Ck('upper','Tout en majuscules'),Sg('align','Alignement',[['left','Gauche'],['center','Centre'],['right','Droite']]),Rg('spacing','Espacement',-10,60,1),Rg('lineH','Interligne',.7,2.5,.05),Rg('curve','Courbure',-100,100,1)]}],
  Style:[{h:'Couleur',f:[Cl('color','Couleur'),Ck('grad','Dégradé'),Cl('color2','Couleur de fin'),Ck('grad3','Ajouter une couleur centrale'),Cl('color3','Couleur centrale'),Sg('gradDir','Direction',[['v','Vertical'],['h','Horizontal'],['d','Diagonal']])]},
   {h:'Contour',f:[Rg('stroke','Épaisseur',0,30,.5),Cl('strokeColor','Couleur'),Rg('stroke2','Contour extérieur',0,30,.5),Cl('stroke2Color','Couleur extérieure')]},
   {h:'Ombre & lueur',f:[Rg('shadow','Flou / lueur',0,80,1),Cl('shadowColor','Couleur'),Rg('shadowX','Décalage X',-40,40,1),Rg('shadowY','Décalage Y',-40,40,1)]},
   {h:'Relief 3D',f:[Rg('extrude','Profondeur',0,40,1),Cl('extrudeColor','Couleur du relief')]},
   {h:'Fond',f:[Ck('bg','Afficher un fond'),Cl('bgColor','Couleur'),Rg('bgAlpha','Opacité',0,100,1,'%'),Rg('bgPad','Marge',0,80,1),Rg('bgRadius','Arrondi',0,80,1)]},
   {h:'Karaoké',f:[Cl('hlColor','Couleur des mots lus')],note:'Choisis la boucle « Karaoké » dans l’onglet Animation.'}],
  Animation:ANIM_SECS(TANIMS,LOOPS,'text'),Position:[{h:'Position & taille',f:TRANSFORM},DUR_SEC],Effets:[FX_SEC],Suivi:[TRACK_SEC]};
 if(c.type==='shape')return {Forme:[{h:'Type',f:[Pk('shape',SHAPES,'',v=>'sh:'+v)]},{h:'Censure',f:[Rg('censor','Intensité du floutage',0,100,1,'%')]},{h:'Taille',f:[Rg('w','Largeur',10,2400,1),Rg('h','Hauteur',4,2400,1),Rg('radius','Arrondi',0,300,1)]},
   {h:'Remplissage',f:[Cl('fill','Couleur'),Rg('fillAlpha','Opacité',0,100,1,'%'),Ck('fillGrad','Dégradé'),Cl('fill2','Couleur 2')]},{h:'Contour & ombre',f:[Rg('strokeW','Contour',0,40,.5),Cl('strokeColor','Couleur du contour'),Rg('dropShadow','Ombre portée',0,80,1)]}],
  Animation:ANIM_SECS(ANIMS,VLOOPS,'vis'),Position:[{h:'Position & taille',f:TRANSFORM},DUR_SEC],Effets:[FX_SEC],Suivi:[TRACK_SEC]};
 if(c.type==='video'||c.type==='image'){const base=[{h:'Position & taille',f:[...TRANSFORM,Sg('fit','Remplissage',[['contain','Adapter'],['cover','Remplir'],['stretch','Étirer']]),Ck('bgBlur','Fond flou derrière')]}];
  if(c.type==='video')base.push(SPEED_SEC,{h:'Son',f:[Rg('volume','Volume',0,200,1,'%'),Rg('fadeIn','Fondu d’entrée',0,5,.1,'s'),Rg('fadeOut','Fondu de sortie',0,5,.1,'s'),Ck('denoise','Réduire le bruit de fond'),Ck('voice','Voix plus claire')],note:'Réduction de bruit et voix claire sont appliquées à l’export.'});else base.push(DUR_SEC);
  return {Base:base,
   Réglages:[{h:'Filtre',f:[Pk('filterName',Object.keys(FILTERS).map(k=>[k,k]),'',v=>'fl:'+v)]},{h:'Rendu neuronal (style DLSS 5)',f:[Rg('n5','Intensité',0,100,1,'%'),Rg('n5pass','Nombre de passes',1,8,1,'×'),Rg('n5struct','Structure (détails, micro-ombres)',0,100,1,'%'),Rg('n5tone','Lumière et ton',0,100,1,'%')]},{h:'Amélioration',f:[Rg('ai','Netteté IA',0,100,1,'%')]},{h:'Lumière',f:[Rg('bright','Luminosité',0,200,1),Rg('contrast','Contraste',0,200,1),Rg('fade','Délavé',0,100,1),Rg('sharp','Netteté',0,100,1),Rg('vignette','Vignette',0,100,1)]},
    {h:'Couleur',f:[Rg('sat','Saturation',0,300,1),Rg('temp','Température',-100,100,1),Rg('tint','Teinte vert ↔ rose',-100,100,1),Rg('hue','Rotation de teinte',-180,180,1,'°')]},
    {h:'Style',f:[Rg('blur','Flou',0,20,.1),Rg('gray','Noir & blanc',0,100,1,'%'),Rg('sepia','Sépia',0,100,1,'%'),Rg('invert','Négatif',0,100,1,'%')],extra:`<div class="savef"><input id="cfName" placeholder="Nom de ton filtre…" maxlength="28"><button class="btn" data-act="saveFilter">${ic('save',14)}Enregistrer</button></div><button class="btn wide" data-act="resetAdj">${ic('reset',14)}Réinitialiser les réglages</button>`}],
   Animation:[...ANIM_SECS(ANIMS,VLOOPS,'vis'),{h:'Mouvement automatique',f:[Pk('motion',MOTIONS,'',v=>'mo:'+v),Rg('motionAmt','Amplitude',0,100,1,'%')]}],
   Effets:[FX_SEC],
   Suivi:[TRACK_SEC],
   Forme:[{h:'Masque',f:[Pk('mask',MASKS,'',v=>'mk:'+v),Rg('maskRadius','Arrondi des coins',0,300,1)]},{h:'Bordure & ombre',f:[Rg('border','Bordure',0,40,.5),Cl('borderColor','Couleur de bordure'),Rg('dropShadow','Ombre portée',0,80,1)]},
    {h:'Recadrage',f:[Rg('cropL','Gauche',0,45,.5,'%'),Rg('cropR','Droite',0,45,.5,'%'),Rg('cropT','Haut',0,45,.5,'%'),Rg('cropB','Bas',0,45,.5,'%')]},
    {h:'Fond vert (incrustation)',f:[Ck('chroma','Retirer une couleur'),Cl('chromaColor','Couleur à retirer'),Rg('chromaSim','Tolérance',0,100,1),Rg('chromaSmooth','Adoucissement',0,100,1)],extra:`<div class="swatches">${['#00ff00','#00b140','#0047bb','#0000ff','#ffffff','#000000'].map(x=>`<button data-chroma="${x}" style="background:${x}" title="${x}"></button>`).join('')}</div>`}]}}
 if(c.type==='audio')return {Son:[{h:'Volume',f:[Rg('volume','Volume',0,200,1,'%'),Rg('fadeIn','Fondu d’entrée',0,10,.1,'s'),Rg('fadeOut','Fondu de sortie',0,10,.1,'s')]},{h:'Nettoyage',f:[Ck('denoise','Réduire le bruit de fond'),Ck('voice','Voix plus claire')],note:'Appliqués à l’export.'},{h:'Rythme',f:[],extra:`<p class="hint">Place des marqueurs sur les temps forts de la musique : tes clips s’y aimantent pour un montage dans le rythme.</p><button class="btn wide" data-act="beats">${ic('audio',14)}Marquer les temps forts</button>`},SPEED_SEC]};
 if(c.type==='fx'){const tr=TRANS.has(c.p.fx);return {Effet:[{h:tr?'Transition':'Effet',f:[Pk('fx',FX.filter(([cat])=>(cat==='Transitions')===tr).flatMap(([,l])=>l.map(([k,n])=>[k,n])),'',v=>'fx:'+v)]},{h:'Réglages',f:[Rg('fxAmt','Intensité',0,100,1,'%')]},DUR_SEC]}}
 return {}}
function valOf(c,k){return k==='_dur'?+c.dur.toFixed(2):c.p[k]}
function fmtV(f,v){if(typeof v!=='number')return v;const k=f.k;if(['x','y','opacity'].includes(k))return v.toFixed(2);if(f.u==='×')return v.toFixed(2)+'×';return (Math.round(v*100)/100)+(f.u||'')}
function fieldHTML(f,c){const k=f.k,v=valOf(c,k);
 switch(f.t){
  case 'range':return `<div class="f"><label data-reset="${k}" title="Double-clic : valeur par défaut">${f.l}<b id="v_${k}">${fmtV(f,v)}</b></label><input type="range" data-k="${k}" min="${f.a}" max="${f.b}" step="${f.s}" value="${v}"></div>`;
  case 'color':return `<div class="fcol"><span>${f.l}</span><input type="color" data-k="${k}" value="${v}"></div>`;
  case 'check':return `<label class="chk"><span>${f.l}</span><input type="checkbox" data-k="${k}" ${v?'checked':''}></label>`;
  case 'select':return `<div class="f"><label>${f.l}</label><select data-k="${k}">${f.o.map(o=>`<option value="${o[0]}" ${String(o[0])===String(v)?'selected':''}>${o[1]}</option>`).join('')}</select></div>`;
  case 'textarea':return `<div class="f"><textarea data-k="${k}" rows="3" spellcheck="false">${esc(v)}</textarea></div>`;
  case 'number':return `<div class="f"><label>${f.l}</label><input type="number" data-k="${k}" min="0.1" step="0.1" value="${v}"></div>`;
  case 'seg':return `<div class="f">${f.l?`<label>${f.l}</label>`:''}<div class="seg">${f.o.map(o=>`<button data-seg="${k}" data-v="${o[0]}" class="${String(o[0])===String(v)?'on':''}">${o[1]}</button>`).join('')}</div></div>`;
  case 'pick':if(f.th)return `<div class="picks tiles">${f.o.map(o=>{const none=o[0]==='none';return `<button data-pick="${k}" data-pv="pick" data-k="${k}" data-v="${esc(o[0])}" class="pt ${String(o[0])===String(v)?'on':''}"><span class="th"${none?'':` data-th="${esc(f.th(o[0]))}"`}>${none?ic('x',16):''}</span><span class="pl">${o[1]}</span></button>`}).join('')}</div>`;
   return `<div class="picks ${f.cls||''}">${f.o.map(o=>`<button data-pick="${k}" data-pv="pick" data-k="${k}" data-v="${o[0]}" class="${String(o[0])===String(v)?'on':''}">${o[1]}</button>`).join('')}</div>`}return ''}
const timeTxt=c=>`${fmt(c.start)} → ${fmt(c.start+c.dur)} · ${c.dur.toFixed(2)} s`;
const TCOL={video:'var(--c-video)',image:'var(--c-image)',text:'var(--c-text)',shape:'var(--c-shape)',fx:'var(--c-fx)',audio:'var(--c-audio)'};
S.itab={};
function buildInspector(){const box=$('#insp');const c=clipById(S.sel);pvHide();setTimeout(selBar);
 if(!c){box.innerHTML=`<div class="empty"><div class="eic">${ic('wand',24)}</div><b>Rien de sélectionné</b><p>Clique sur un clip dans la timeline ou sur un élément dans l’aperçu pour le modifier.</p><p>Dans l’aperçu : glisse pour déplacer, poignée du coin pour redimensionner, poignée du haut pour tourner, molette pour zoomer.</p></div>`;return}
 const m=S.media[c.media];const names={text:'Texte',shape:'Élément',fx:TRANS.has(c.p.fx)?'Transition':'Effet',audio:m?m.name:'Audio',video:m?m.name:'Vidéo',image:m?m.name:'Image'};
 const sch=schema(c);const tabs=Object.keys(sch);let tab=S.itab[c.type];if(!tabs.includes(tab))tab=tabs[0];
 const isTr=c.type==='fx'&&TRANS.has(c.p.fx);const tl={video:'Vidéo',image:'Image',text:'Texte',shape:'Élément',fx:isTr?'Transition':'Effet',audio:'Audio'}[c.type];
 const chips=[`<span class="chip2">${tl}</span>`,`<span class="chip2">${ic('clock',11)}${c.dur.toFixed(2)} s</span>`];
 if(m&&m.w)chips.push(`<span class="chip2">${m.w}×${m.h}</span>`);if(c.p.speed&&c.p.speed!==1)chips.push(`<span class="chip2">${c.p.speed}×</span>`);if(c.p.trk&&c.p.trk.pts)chips.push(`<span class="chip2 ac">${ic('target',11)}suivi</span>`);
 const thumb=m&&m.thumb?`style="background-image:url(${m.thumb})"`:`style="background:${isTr?'var(--c-tr)':TCOL[c.type]}"`;
 let h=`<div class="ihead" id="ihead"><div class="icard"><div class="ithumb" ${thumb}>${m&&m.thumb?'':ic(isTr?'transition':CLIP_IC[c.type],20)}</div><div class="iinfo"><div class="ititle">${esc(c.type==='text'?(c.p.text.split('\n')[0]||'Texte'):names[c.type])}</div><div class="imeta">${chips.join('')}</div></div></div><div class="isub" id="itime">${timeTxt(c)}</div>
  <div class="ibtns"><button class="btn" data-act="split" title="Diviser (S)">${ic('split',14)}Diviser</button><button class="btn" data-act="dup" title="Dupliquer (Ctrl+D)">${ic('copy',14)}Dupliquer</button><button class="btn danger" data-act="del" title="Supprimer">${ic('trash',14)}</button></div></div>`;
 if(tabs.length>1)h+=`<div class="itabs">${tabs.map(t=>`<button class="itab ${t===tab?'on':''}" data-itab="${t}">${t}</button>`).join('')}</div>`;
 for(const s of sch[tab])h+=`<div class="sec"><h5>${s.h}</h5>${typeof s.extra==='function'?s.extra(c):''}${s.f.map(f=>fieldHTML(f,c)).join('')}${s.note?`<p class="hint">${s.note}</p>`:''}${typeof s.extra==='string'?s.extra:''}</div>`;
 box.innerHTML=h;box.querySelectorAll('input[type=range]').forEach(rangeFill);queueThumbs(box);
 const ih=$('#ihead');if(ih)box.style.setProperty('--ihead',ih.offsetHeight+'px')}
function focusText(){const c=clipById(S.sel);if(!c||c.type!=='text')return;S.itab.text='Texte';buildInspector();const ta=$('#insp textarea');if(ta){ta.focus();ta.select()}}
function updInspVals(){const c=clipById(S.sel);if(!c)return;for(const k of ['x','y','scale','rot']){const i=$(`#insp input[data-k="${k}"]`);if(i){i.value=c.p[k];rangeFill(i);const b=$('#v_'+k);if(b)b.textContent=fmtV({k,u:k==='scale'?'×':k==='rot'?'°':''},c.p[k])}}}
function setProp(c,k,v){const m=S.media[c.media];
 if(k==='_dur'){if(!(v>0))return;let d=Math.max(.1,v);if(isMediaT(c)&&m)d=Math.min(d,(m.duration-c.in)/c.p.speed);c.dur=d;renderTimeline();return}
 if(k==='speed'){const old=c.p.speed||1;c.p.speed=v;let nd=c.dur*old/v;if(m&&isMediaT(c))nd=Math.min(nd,(m.duration-c.in)/v);c.dur=Math.max(.1,nd);renderTimeline();const it=$('#itime');if(it)it.textContent=timeTxt(c);return}
 if(k==='filterName'){Object.assign(c.p,ADJ,FILTERS[v]||{});c.p.filterName=v;renderTimeline();return}
 if(k==='shape'){c.p.shape=v;Object.assign(c.p,shapeGeom(v));if(v==='progress'){c.p.x=.5}renderTimeline();return}
 c.p[k]=v;if(['text','fx','volume','fadeIn','fadeOut','chroma'].includes(k))renderTimeline()}
$('#insp').addEventListener('input',e=>{const el=e.target,k=el.dataset.k;if(!k)return;const c=clipById(S.sel);if(!c)return;
 let v=el.type==='checkbox'?el.checked:(el.type==='range'||el.type==='number')?parseFloat(el.value):el.value;if(k==='weight')v=+v;
 setProp(c,k,v);if(el.type==='range'){rangeFill(el);const b=$('#v_'+k);if(b){const f=Object.values(schema(c)).flat().flatMap(s=>s.f).find(x=>x.k===k&&x.t==='range');b.textContent=fmtV(f||{k},v)}}
 if(k==='speed'||k==='fx'){/* rafraîchir les boutons liés */$$(`#insp [data-seg="speed"]`).forEach(b=>b.classList.toggle('on',+b.dataset.v===c.p.speed))}
 S.dirty=true});
$('#insp').addEventListener('change',e=>{if(e.target.dataset.k)commit()});
$('#insp').addEventListener('dblclick',e=>{const l=e.target.closest('[data-reset]');if(!l)return;const c=clipById(S.sel);const k=l.dataset.reset;const d=c.type==='audio'?AD[k]:DEF[k];if(d===undefined)return;setProp(c,k,d);buildInspector();commit();S.dirty=true});
$('#insp').addEventListener('click',e=>{const c=clipById(S.sel);if(!c)return;
 const t=e.target.closest('[data-itab]');if(t){S.itab[c.type]=t.dataset.itab;buildInspector();$('#insp').scrollTop=0;return}
 const pk=e.target.closest('[data-pick]');if(pk){const k=pk.dataset.pick,raw=pk.dataset.v;const v=isNaN(+raw)||raw===''?raw:+raw;setProp(c,k,v);buildInspector();commit();S.dirty=true;return}
 const sg=e.target.closest('[data-seg]');if(sg){const k=sg.dataset.seg,raw=sg.dataset.v;const v=isNaN(+raw)?raw:+raw;setProp(c,k,v);buildInspector();commit();S.dirty=true;return}
 const ch=e.target.closest('[data-chroma]');if(ch){c.p.chromaColor=ch.dataset.chroma;c.p.chroma=true;buildInspector();renderTimeline();commit();S.dirty=true;return}
 const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='split')doSplit();if(a==='dup')doDup();if(a==='del')doDelete();
 if(a==='track')startTrackPick(c);if(a==='beats')detectBeats(c);if(a==='untrack'){delete c.p.trk;buildInspector();renderTimeline();commit();S.dirty=true}
 if(a==='saveFilter'){const n=($('#cfName').value||'').trim();if(!n)return toast('Donne un nom à ton filtre');const v={};for(const k in ADJ)if(c.p[k]!==ADJ[k])v[k]=c.p[k];FILTERS[n]=v;CUSTOMF[n]=v;saveCustomF();c.p.filterName=n;renderFilters();buildInspector();toast('Filtre « '+n+' » enregistré','ok');return}
 if(a==='resetAdj'){Object.assign(c.p,ADJ);c.p.filterName='Aucun';buildInspector();renderTimeline();commit();S.dirty=true}});
function select(id){S.sel=id;S.msel=new Set(id?[id]:[]);buildInspector();paintSel();updFilterAct();S.dirty=true}

/* ================= Suivi d'objet ================= */
S.pick=null;const TRK={cancel:false};
function busyShow(l){$('#busyLbl').textContent=l;$('#busyBar').style.width='0%';$('#busyEta').textContent='';$('#busy').classList.add('show')}
function busyProg(p,txt){$('#busyBar').style.width=(clamp(p)*100).toFixed(1)+'%';if(txt!==undefined)$('#busyEta').textContent=txt}
function busyHide(){$('#busy').classList.remove('show')}
$('#busyStop').onclick=()=>{TRK.cancel=true};
function findTrackVideo(c){const t=S.time;const ci=S.tracks.findIndex(tr=>tr.id===c.track);const ti=v=>S.tracks.findIndex(x=>x.id===v.track);
 const cands=S.clips.filter(v=>v!==c&&v.type==='video'&&t>=v.start&&t<v.start+v.dur&&!(trackOf(v)||{}).hidden).sort((a,b)=>ti(a)-ti(b));
 return cands.find(v=>ti(v)>ci)||cands[0]||null}
function startTrackPick(c){pause();if(S.time<c.start||S.time>=c.start+c.dur){seek(c.start+.01)}
 if(!findTrackVideo(c))return toast('Il faut une vidéo sous cet élément à la position de la tête de lecture','err');
 S.pick={id:c.id};$('#pickHint').classList.add('show');OC.style.cursor='crosshair';S.dirty=true}
function endPick(){S.pick=null;$('#pickHint').classList.remove('show');OC.style.cursor='default'}
OC.addEventListener('pointerdown',e=>{if(!S.pick)return;e.stopImmediatePropagation();e.preventDefault();const c=clipById(S.pick.id);endPick();if(!c)return;const P=cpt(e);runTracking(c,P.x,P.y)},true);
async function runTracking(c,px,py){const vc=findTrackVideo(c);if(!vc)return toast('Aucune vidéo à suivre ici','err');
 render();const bv=S.bounds[vc.id];if(!bv)return toast('La vidéo n’est pas visible à cet instant','err');
 const m=S.media[vc.media],vp=vc.p;const bw=Math.abs(bv.w),bh=Math.abs(bv.h),bx=bv.cx-bw/2,by=bv.cy-bh/2;
 const cl=(vp.cropL||0)/100,cr=(vp.cropR||0)/100,ct=(vp.cropT||0)/100,cb=(vp.cropB||0)/100;
 let nx=(px-bx)/bw,ny=(py-by)/bh;if(nx<0||nx>1||ny<0||ny>1)return toast('Clique à l’intérieur de la vidéo','err');
 if(vp.flipH)nx=1-nx;if(vp.flipV)ny=1-ny;
 const AW=480,AH=Math.max(8,Math.round(480*(m.h||9)/(m.w||16)));
 const fx0=(cl+nx*(1-cl-cr))*AW,fy0=(ct+ny*(1-ct-cb))*AH;
 const back=(ax,ay)=>{let ux=(ax/AW-cl)/(1-cl-cr),uy=(ay/AH-ct)/(1-ct-cb);if(vp.flipH)ux=1-ux;if(vp.flipV)uy=1-uy;return [(bx+ux*bw)/S.W,(by+uy*bh)/S.H]};
 const hs=Math.max(5,Math.round(AW*(c.p.trkSize||6)/100/2)),R=Math.max(10,Math.round(hs*1.4)),dt=1/(c.p.trkFps||15);
 const tStart=Math.max(c.start,vc.start),tEnd=Math.min(c.start+c.dur,vc.start+vc.dur),t0=S.time;
 const total=Math.max(1,Math.ceil((tEnd-t0)/dt)+Math.ceil((t0-tStart)/dt));let done=0;const tBeg=performance.now();
 TRK.cancel=false;busyShow('Suivi de l’objet en cours…');
 const el=document.createElement('video');el.crossOrigin='anonymous';el.muted=true;el.preload='auto';el.src=m.src;
 const cv=document.createElement('canvas');cv.width=AW;cv.height=AH;const cx=cv.getContext('2d',{willReadFrequently:true});
 const gray=()=>{cx.drawImage(el,0,0,AW,AH);const d=cx.getImageData(0,0,AW,AH).data;const g=new Float32Array(AW*AH);for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=d[j]*.299+d[j+1]*.587+d[j+2]*.114;return g};
 const src=t=>clamp(vc.in+(t-vc.start)*vc.p.speed,0,Math.max(0,m.duration-.05));
 const patch=(g,x,y)=>{const n=2*hs+1,T=new Float32Array(n*n);let k=0,mean=0;const X=Math.round(x),Y=Math.round(y);
  for(let j=-hs;j<=hs;j++)for(let i=-hs;i<=hs;i++){const xx=clamp(X+i,0,AW-1),yy=clamp(Y+j,0,AH-1);T[k]=g[yy*AW+xx];mean+=T[k++]}mean/=k;for(let i=0;i<k;i++)T[i]-=mean;return T};
 const match=(g,T,x,y)=>{let best=Infinity,bxx=Math.round(x),byy=Math.round(y);
  const cost=(X,Y)=>{let mean=0,k=0;for(let j=-hs;j<=hs;j+=2)for(let i=-hs;i<=hs;i+=2){const xx=clamp(X+i,0,AW-1),yy=clamp(Y+j,0,AH-1);mean+=g[yy*AW+xx];k++}mean/=k;
   let s=0;const n=2*hs+1;for(let j=-hs;j<=hs;j++){const yy=clamp(Y+j,0,AH-1),row=yy*AW,tr=(j+hs)*n;for(let i=-hs;i<=hs;i++){const xx=clamp(X+i,0,AW-1);s+=Math.abs(g[row+xx]-mean-T[tr+i+hs])}if(s>=best)return s}return s};
  const X0=Math.round(x),Y0=Math.round(y);for(let dy=-R;dy<=R;dy+=2)for(let dx=-R;dx<=R;dx+=2){const s=cost(X0+dx,Y0+dy);if(s<best){best=s;bxx=X0+dx;byy=Y0+dy}}
  const cx0=bxx,cy0=byy;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(!dx&&!dy)continue;const s=cost(cx0+dx,cy0+dy);if(s<best){best=s;bxx=cx0+dx;byy=cy0+dy}}return [bxx,byy]};
 const pts=[];
 const pass=async dir=>{await seekEl(el,src(t0));let g=gray();let T=patch(g,fx0,fy0),x=fx0,y=fy0,t=t0;
  while(true){t+=dir*dt;if(dir>0?t>tEnd-1e-3:t<tStart+1e-3)break;if(TRK.cancel)throw 'annulé';
   await seekEl(el,src(t));g=gray();[x,y]=match(g,T,x,y);const N=patch(g,x,y);for(let i=0;i<T.length;i++)T[i]=T[i]*.85+N[i]*.15;
   const [ox,oy]=back(x,y);pts.push({t:t-c.start,x:ox,y:oy});done++;const el2=(performance.now()-tBeg)/1000;busyProg(done/total,`${Math.round(done/total*100)} % — encore ~${Math.max(0,Math.round(el2/done*(total-done)))} s`)}};
 try{await new Promise((r,j)=>{el.onloadeddata=r;el.onerror=()=>j('vidéo illisible');setTimeout(r,8000)});
  const [sx,sy]=back(fx0,fy0);pts.push({t:t0-c.start,x:sx,y:sy});await pass(1);await pass(-1);pts.sort((a,b)=>a.t-b.t);
  const sm=pts.map((p,i)=>{let X=0,Y=0,n=0;const w=Math.min(2,i,pts.length-1-i);for(let k=i-w;k<=i+w;k++){X+=pts[k].x;Y+=pts[k].y;n++}return {t:+p.t.toFixed(3),x:+(X/n).toFixed(5),y:+(Y/n).toFixed(5)}});
  c.p.trk={pts:sm,x0:sx,y0:sy};c.p.x=sx;c.p.y=sy;buildInspector();renderTimeline();commit();S.dirty=true;toast('Suivi terminé : '+sm.length+' positions','ok')}
 catch(e){toast(e==='annulé'?'Suivi annulé':'Erreur de suivi : '+e,e==='annulé'?'':'err')}
 finally{busyHide();el.removeAttribute('src');el.load()}}
function drawTrackPath(c,k){const t=c.p.trk;if(!t||!t.pts||t.pts.length<2)return;const W=S.W,H=S.H;const ox=c.p.x-t.x0,oy=c.p.y-t.y0;
 OX.save();OX.strokeStyle='rgba(255,210,60,.85)';OX.lineWidth=1.6*k;OX.setLineDash([5*k,4*k]);OX.beginPath();t.pts.forEach((p,i)=>{const x=(p.x+ox)*W,y=(p.y+oy)*H;i?OX.lineTo(x,y):OX.moveTo(x,y)});OX.stroke();OX.setLineDash([]);
 const lt=S.time-c.start,o=trackOff(t,lt);OX.fillStyle='#ffd23c';OX.beginPath();OX.arc((t.x0+o[0]+ox)*W,(t.y0+o[1]+oy)*H,4.5*k,0,PI*2);OX.fill();OX.restore()}

/* ================= Panneaux ================= */
$$('.tab').forEach(t=>t.onclick=()=>{$$('.tab').forEach(x=>x.classList.toggle('act',x===t));$$('.pane').forEach(p=>p.classList.toggle('act',p.id==='p-'+t.dataset.tab));pvHide();
 const pane=$('#p-'+t.dataset.tab);if(pane)queueThumbs(pane);if(t.dataset.tab==='filters')updFilterAct()});
function renderMedia(){const ms=Object.values(S.media);
 $('#mgrid').innerHTML=ms.map(m=>{const icn=m.type==='video'?'video':m.type==='audio'?'music':'image';
  const st=m.status==='prep'?`<div class="mstate"><b>Préparation…</b><span>${Math.round((m.pct||0)*100)} %</span></div><div class="mprog" style="width:${(m.pct||0)*100}%"></div>`:m.missing?`<div class="mstate">${ic('alert',18)}<b>Introuvable</b><span>Clique pour relier</span></div>`:'';
  return `<div class="mcard${m.missing?' missing':''}" data-mid="${m.id}" title="${esc(m.path||m.name)}"><div class="mthumb${m.type==='audio'?' aud':''}" style="${m.thumb?`background-image:url(${m.thumb})`:''}">${m.thumb?'':ic(icn,24)}</div>${st}${m.type!=='image'&&m.duration?`<span class="mdur">${fmtS(m.duration)}</span>`:''}<div class="mname">${ic(icn,12)}<span>${esc(m.name)}</span></div><button class="mdel" data-del="${m.id}" title="Retirer du projet">${ic('x',12)}</button></div>`}).join('')}
async function removeMedia(id){if(S.clips.some(c=>c.media===id)&&!await askYN('Ce média est utilisé dans la timeline. Le retirer supprimera aussi ses clips. Continuer ?'))return;
 S.clips=S.clips.filter(c=>c.media!==id);delete S.media[id];if(!clipById(S.sel))S.sel=null;renderMedia();renderTimeline();buildInspector();commit();S.dirty=true}
async function relink(m){const p=await TAURI.dialog.open({title:'Relier « '+m.name+' »',multiple:false,filters:[{name:'Médias',extensions:ALL_EXT}]});if(!p)return;m.path=p;m.name=baseName(p);await prepMedia(m);scheduleSave()}
$('#mgrid').addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('[data-del]'))return;const card=e.target.closest('.mcard');if(!card)return;
 const m=S.media[card.dataset.mid];const x0=e.clientX,y0=e.clientY;let drag=false;const g=$('#dragGhost');
 const mv=ev=>{if(!drag&&Math.hypot(ev.clientX-x0,ev.clientY-y0)>6&&m.status==='ok'){drag=true;g.style.display='flex';g.style.backgroundImage=m.thumb?`url(${m.thumb})`:'none';g.innerHTML=m.thumb?'':ic('music',24)}
  if(!drag)return;g.style.left=ev.clientX+8+'px';g.style.top=ev.clientY+8+'px';$$('.trow').forEach(r=>r.classList.remove('drag'));const tr=trackAtY(ev.clientY);if(tr){const r=$(`.trow[data-track="${tr.id}"]`);if(r)r.classList.add('drag')}};
 const up=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);g.style.display='none';$$('.trow').forEach(r=>r.classList.remove('drag'));
  if(!drag){if(m.missing)relink(m);else addMedia(m);return}
  const sc=$('#tlscroll').getBoundingClientRect();if(ev.clientY<sc.top||ev.clientY>sc.bottom||ev.clientX<sc.left)return;
  const tr=trackAtY(ev.clientY);addMedia(m,{track:tr&&((m.type==='audio')===(tr.type==='a'))?tr:null,time:snapT(xToTime(ev.clientX),null,[0])})};
 addEventListener('pointermove',mv);addEventListener('pointerup',up)});
$('#mgrid').addEventListener('click',e=>{const d=e.target.closest('[data-del]');if(d)removeMedia(d.dataset.del)});
async function importDialog(){if(!TAURI)return toast('Lance Kadr comme application pour importer');
 const r=await TAURI.dialog.open({title:'Importer des médias',multiple:true,filters:[{name:'Vidéos, images et sons',extensions:ALL_EXT},{name:'Vidéos',extensions:MEDIA_EXT.video},{name:'Images',extensions:MEDIA_EXT.image},{name:'Audio',extensions:MEDIA_EXT.audio}]});
 if(r)importPaths(Array.isArray(r)?r:[r])}
$('#bImport').onclick=importDialog;$('#drop').onclick=importDialog;
$('#bgs').innerHTML=BGS.map(b=>`<div style="background:${b}" data-bg="${b}" title="Ajouter ce fond"></div>`).join('');
$('#bgs').onclick=e=>{const b=e.target.dataset.bg;if(b)makeBg(b)};
// Texte
let tCat='Tous';
function renderTextPanel(){const q=$('#tSearch').value.trim().toLowerCase();
 $('#tCats').innerHTML=TP_CATS.map(c=>`<button class="chip ${c===tCat?'on':''}" data-cat="${c}">${c}</button>`).join('');
 $('#tgrid').innerHTML=TP.map(([n,,cat],i)=>((tCat==='Tous'||cat===tCat)&&(!q||n.toLowerCase().includes(q)))?`<div class="tile" data-tp="${i}" data-pv="tp" data-k="${i}"><span class="th" data-th="tp:${i}"></span><div class="nm">${n}</div><span class="add">${ic('plus',13)}</span></div>`:'').join('');
 queueThumbs($('#tgrid'))}
$('#tCats').onclick=e=>{const b=e.target.closest('[data-cat]');if(b){tCat=b.dataset.cat;renderTextPanel()}};
$('#tSearch').oninput=renderTextPanel;
$('#tgrid').onclick=e=>{const c=e.target.closest('[data-tp]');if(c)addText({...TP[+c.dataset.tp][1]})};
$('#bAddText').onclick=()=>addText();
$('#subStyle').innerHTML=TP.map(([n],i)=>`<option value="${i}" ${n==='Sous-titre'?'selected':''}>${n}</option>`).join('');
$('#bSubs').onclick=()=>{const lines=$('#subs').value.split('\n').map(s=>s.trim()).filter(Boolean);if(!lines.length)return toast('Écris au moins une ligne');
 const d=Math.max(.3,parseFloat($('#subDur').value)||2);const pre=TP[+$('#subStyle').value][1];const s0=S.time;const tr=findTrack('v',s0,s0+d*lines.length,'top');
 lines.forEach((l,i)=>{S.clips.push(newClip('text',{track:tr.id,start:s0+i*d,dur:d,p:{...pre,y:pre.y??.84,text:l}}))});renderTimeline();commit();S.dirty=true;toast(lines.length+' sous-titres ajoutés','ok')};
// Éléments
const CENS=['blurBox','pixelBox','blackBar'];
$('#stgrid').innerHTML=STICKERS3D.map(x=>`<button data-st3="${x.f}" data-pv="st3" data-k="${x.f}" title="Ajouter ce sticker"><img src="${x.f}" alt="${x.e}" loading="lazy" draggable="false"></button>`).join('');
$('#stgrid').onclick=e=>{const b=e.target.closest('[data-st3]');if(b)addSticker3D(b.dataset.st3)};
$('#cgrid').innerHTML=SHAPES.filter(([k])=>CENS.includes(k)).map(([k,n])=>`<div class="tile" data-shape="${k}" data-pv="sh" data-k="${k}"><span class="th" data-th="sh:${k}"></span><div class="nm">${n}</div></div>`).join('');
$('#cgrid').onclick=e=>{const c=e.target.closest('[data-shape]');if(c)addShape(c.dataset.shape)};
$('#sgrid').innerHTML=SHAPES.filter(([k])=>!CENS.includes(k)).map(([k,n])=>`<div class="tile" data-shape="${k}" data-pv="sh" data-k="${k}"><span class="th" data-th="sh:${k}"></span><div class="nm">${n}</div></div>`).join('');
$('#sgrid').onclick=e=>{const c=e.target.closest('[data-shape]');if(c)addShape(c.dataset.shape)};
// Effets
let fxCat='Tous';
function renderFxPanel(){const q=$('#fxSearch').value.trim().toLowerCase();const cats=FX.filter(([c])=>c!=='Transitions');
 $('#fxCats').innerHTML=['Tous',...cats.map(c=>c[0])].map(c=>`<button class="chip ${c===fxCat?'on':''}" data-cat="${c}">${c}</button>`).join('');
 $('#fxgrid').innerHTML=cats.filter(([c])=>fxCat==='Tous'||c===fxCat).flatMap(([,l])=>l).filter(([k,n,d])=>!q||(n+' '+d).toLowerCase().includes(q))
  .map(([k,n])=>`<div class="tile" data-fx="${k}" data-pv="fx" data-k="${k}"><span class="th" data-th="fx:${k}"></span><div class="nm">${n}</div><span class="add">${ic('plus',13)}</span></div>`).join('');queueThumbs($('#fxgrid'))}
$('#fxCats').onclick=e=>{const b=e.target.closest('[data-cat]');if(b){fxCat=b.dataset.cat;renderFxPanel()}};
$('#fxSearch').oninput=renderFxPanel;
$('#fxgrid').onclick=e=>{const c=e.target.closest('[data-fx]');if(c)addFx(c.dataset.fx)};
$('#trgrid').innerHTML=FX.find(([c])=>c==='Transitions')[1].map(([k,n])=>`<div class="tile" data-fx="${k}" data-pv="fx" data-k="${k}"><span class="th" data-th="fx:${k}"></span><div class="nm">${n}</div><span class="add">${ic('plus',13)}</span></div>`).join('');
$('#trgrid').onclick=e=>{const c=e.target.closest('[data-fx]');if(c)addFx(c.dataset.fx)};
// Filtres
const CUSTOMF=(()=>{try{return JSON.parse(localStorage.getItem('kadr.filters')||'{}')}catch(e){return {}}})();Object.assign(FILTERS,CUSTOMF);
function saveCustomF(){localStorage.setItem('kadr.filters',JSON.stringify(CUSTOMF))}
function renderFilters(){const tile=n=>`<div class="tile" data-f="${esc(n)}" data-pv="fl" data-k="${esc(n)}"><span class="th" data-th="fl:${esc(n)}"></span><div class="nm">${esc(n)}</div>${CUSTOMF[n]?`<button class="tdel" data-fdel="${esc(n)}" title="Supprimer ce filtre">${ic('x',11)}</button>`:''}</div>`;
 const mine=Object.keys(CUSTOMF);$('#fgrid').innerHTML=(mine.length?`<h4 class="gh">Mes filtres</h4>${mine.map(tile).join('')}<h4 class="gh">Présets</h4>`:'')+Object.keys(FILTERS).filter(n=>!CUSTOMF[n]).map(tile).join('');
 for(const n of mine)THUMBS.delete('fl:'+n);queueThumbs($('#fgrid'));updFilterAct()}
renderFilters();
function updFilterAct(){const c=clipById(S.sel);$$('#fgrid .tile').forEach(e=>e.classList.toggle('on',!!c&&c.p.filterName===e.dataset.f))}
$('#fgrid').onclick=e=>{const dl=e.target.closest('[data-fdel]');if(dl){const n=dl.dataset.fdel;delete CUSTOMF[n];delete FILTERS[n];saveCustomF();renderFilters();return}const f=e.target.closest('[data-f]');if(!f)return;const c=clipById(S.sel);if(!c||(c.type!=='video'&&c.type!=='image'))return toast('Sélectionne d’abord une vidéo ou une image');
 setProp(c,'filterName',f.dataset.f);buildInspector();commit();S.dirty=true;updFilterAct();toast('Filtre « '+f.dataset.f+' » appliqué','ok')};
// Projet
const SHP={'16:9':[30,17],'9:16':[14,25],'1:1':[21,21],'4:5':[18,23],'21:9':[32,14],'4:3':[26,20]};
$('#fmts').innerHTML=FORMATS.map(([k,n,d])=>`<button data-fmt="${k}" class="${k===S.fmt?'on':''}"><span class="shape" style="width:${SHP[k][0]}px;height:${SHP[k][1]}px"></span><span><b>${k}</b><small>${n}</small></span></button>`).join('');
$('#fmts').onclick=e=>{const b=e.target.closest('[data-fmt]');if(!b)return;S.fmt=b.dataset.fmt;$$('#fmts button').forEach(x=>x.classList.toggle('on',x===b));applyRes();scheduleSave()};
function applyRes(){setRes(S.lite?Math.round(S.q/4)*2:S.q)}
$('#pLite').onchange=e=>{S.lite=e.target.checked;localStorage.setItem('kadr.lite',S.lite?'1':'');applyRes()};S.lite=!!localStorage.getItem('kadr.lite');$('#pLite').checked=S.lite;
$('#pbg').oninput=e=>{S.bg=e.target.value;S.dirty=true;scheduleSave()};
$('#pq').onchange=e=>{S.q=+e.target.value;localStorage.setItem('kadr.q',S.q);applyRes();scheduleSave()};
$('#bClearCache').onclick=async()=>{if(!await askYN('Vider le cache ? Les médias du projet ouvert seront re-préparés.'))return;dropEls();const n=await invoke('clear_cache');toast(`${(n/1048576).toFixed(0)} Mo libérés`,'ok');for(const m of Object.values(S.media))if(!m.data)prepMedia(m)};
$('#pname').onchange=()=>{if(!$('#pname').value.trim())$('#pname').value='Sans titre';scheduleSave()};

/* ================= Barre d'outils ================= */
$('#bSplit').onclick=doSplit;$('#bDup').onclick=doDup;$('#bDel').onclick=()=>doDelete();$('#bFreeze').onclick=freezeFrame;$('#bUndo').onclick=undo;$('#bRedo').onclick=redo;
$('#bMag').onclick=e=>{S.snap=!S.snap;e.currentTarget.classList.toggle('on',S.snap);$('#snapStr').disabled=!S.snap};
$('#snapStr').oninput=e=>{S.snapPx=+e.target.value;rangeFill(e.target)};rangeFill($('#snapStr'));
$('#bAddV').onclick=()=>{addTrack('v','top');renderTimeline();commit()};$('#bAddA').onclick=()=>{addTrack('a');renderTimeline();commit()};
$('#zoom').oninput=e=>setZoom(+e.target.value);$('#zIn').onclick=()=>setZoom(S.zoom*1.3);$('#zOut').onclick=()=>setZoom(S.zoom/1.3);
$('#bFit').onclick=()=>{setZoom(($('#tlscroll').clientWidth-HEAD-40)/Math.max(5,total()));$('#tlscroll').scrollLeft=0};
$('#playbtn').onclick=toggle;$('#tStart').onclick=()=>seek(0);$('#tEnd').onclick=()=>seek(total());
$('#tPrev').onclick=()=>seek(S.time-1/30);$('#tNext').onclick=()=>seek(S.time+1/30);
$('#tGrid').onclick=e=>{S.grid=!S.grid;e.currentTarget.classList.toggle('on',S.grid);S.dirty=true};
$('#tSafe').onclick=e=>{S.safe=!S.safe;e.currentTarget.classList.toggle('on',S.safe);S.dirty=true};
$('#tFull').onclick=()=>{const w=$('#view');document.fullscreenElement?document.exitFullscreen():w.requestFullscreen()};
document.addEventListener('fullscreenchange',()=>setTimeout(fitPreview,50));
$('#bSnap').onclick=async()=>{const sel=S.sel;S.sel=null;render();
 const p=await TAURI.dialog.save({title:'Enregistrer la capture',defaultPath:safeName($('#pname').value)+'_'+fmt(S.time).replace(/[:.]/g,'-')+'.png',filters:[{name:'Image PNG',extensions:['png']}]});
 S.sel=sel;S.dirty=true;if(!p)return;try{await invoke('write_base64',{path:p,data:MC.toDataURL('image/png').split(',')[1]});toast('Capture enregistrée','ok')}catch(e){toast('Erreur : '+e,'err')}};
$('#resizer').addEventListener('pointerdown',e=>{const h0=$('#tl').offsetHeight,y0=e.clientY;const mv=ev=>{document.documentElement.style.setProperty('--tlh',clamp(h0-(ev.clientY-y0),160,innerHeight-260)+'px');fitPreview()};
 const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);renderTimeline()};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
new ResizeObserver(()=>fitPreview()).observe($('#view'));
addEventListener('resize',()=>renderTimeline());

/* ================= Menu contextuel ================= */
const ctxEl=$('#ctx');
function showMenu(x,y,items){ctxEl.innerHTML=items.map((it,i)=>it==='hr'?'<hr>':`<button data-i="${i}" class="${it[4]||''}">${ic(it[0],15)}<span>${it[1]}</span>${it[2]?`<kbd>${it[2]}</kbd>`:''}</button>`).join('');
 ctxEl.classList.add('show');const r=ctxEl.getBoundingClientRect();ctxEl.style.left=Math.min(x,innerWidth-r.width-6)+'px';ctxEl.style.top=Math.min(y,innerHeight-r.height-6)+'px';
 ctxEl.onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;hideMenu();items[+b.dataset.i][3]()}}
const hideMenu=()=>ctxEl.classList.remove('show');
addEventListener('pointerdown',e=>{if(!e.target.closest('#ctx'))hideMenu()},true);
addEventListener('blur',hideMenu);
addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea'))e.preventDefault()});
function clipMenu(c,x,y){const m=S.media[c.media];const it=[['split','Diviser ici','S',doSplit],['copy','Dupliquer','Ctrl D',doDup]];
 it.push('hr',['copy','Copier les réglages','Ctrl C',copySettings]);if(CLIPBOARD)it.push(['paste','Coller les réglages','Ctrl V',pasteSettings]);
 if(c.type==='video'){it.push('hr',['freeze','Arrêt sur image (2 s)','',freezeFrame],['reset','Lecture inversée','',()=>reverseClip(c)]);if(m&&m.hasAudio)it.push(['music','Détacher l’audio','',()=>detachAudio(c)]);
  it.push([c.p.volume>0?'mute':'volume',c.p.volume>0?'Couper le son':'Remettre le son','',()=>{c.p.volume=c.p.volume>0?0:100;renderTimeline();buildInspector();commit();S.dirty=true}])}
 if(c.type==='video'||c.type==='image')it.push(['reset','Réinitialiser les réglages','',()=>{Object.assign(c.p,ADJ,{filterName:'Aucun',fx:'none',x:.5,y:.5,scale:1,rot:0,opacity:1,flipH:false,flipV:false,mask:'none',border:0,dropShadow:0,chroma:false,cropL:0,cropR:0,cropT:0,cropB:0,motion:'none'});buildInspector();renderTimeline();commit();S.dirty=true}]);
 if(c.type==='text')it.push(['brush','Appliquer ce style à tous les textes','',()=>{let n=0;for(const o of S.clips)if(o.type==='text'&&o!==c){for(const k in c.p)if(!['text','x','y'].includes(k))o.p[k]=c.p[k];n++}commit();S.dirty=true;toast(n+' texte(s) mis à jour','ok')}]);
 it.push('hr',['ripple','Supprimer et combler le vide','',rippleDelete],['trash','Supprimer','Suppr',()=>doDelete(),'danger']);showMenu(x,y,it)}
$('#rows').addEventListener('contextmenu',e=>{const ce=e.target.closest('.clip');if(!ce)return;const c=clipById(ce.dataset.id);if(!c)return;select(c.id);clipMenu(c,e.clientX,e.clientY)});
OC.addEventListener('contextmenu',e=>{const P=cpt(e);const c=pickAt(P.x,P.y);if(!c)return;select(c.id);clipMenu(c,e.clientX,e.clientY)});

/* ================= Projets ================= */
const P={id:null,saveT:null,loading:false};
function makeThumb(){const [c,x]=mk();let w=320,h=Math.round(320*S.H/S.W);if(h>240){h=240;w=Math.round(240*S.W/S.H)}c.width=w;c.height=h;x.drawImage(MC,0,0,w,h);return c.toDataURL('image/jpeg',.7)}
function projData(){return {v:3,id:P.id,name:$('#pname').value,fmt:S.fmt,bg:S.bg,q:S.q,zoom:S.zoom,time:S.time,updated:Date.now(),duration:total(),thumb:makeThumb(),tracks:S.tracks,clips:S.clips,
 media:Object.values(S.media).map(m=>({id:m.id,name:m.name,type:m.type,path:m.path||null,data:m.data||null,asset:m.asset||null,duration:m.duration})),markers:S.markers}}
function setSaveState(t,err){const s=$('#saveState');s.innerHTML=(err?ic('alert',13):t.startsWith('Enregistré')?ic('check',13):'')+t;s.classList.toggle('err',!!err)}
function scheduleSave(){if(!P.id||P.loading)return;setSaveState('Modifications…');clearTimeout(P.saveT);P.saveT=setTimeout(saveNow,600)}
async function saveNow(){if(!P.id||P.loading||!TAURI)return;clearTimeout(P.saveT);
 try{await invoke('save_project',{id:P.id,data:JSON.stringify(projData())});setSaveState('Enregistré');TAURI.window.getCurrentWindow().setTitle($('#pname').value+' — Kadr'+(VER?' v'+VER:'')).catch(()=>{})}
 catch(e){setSaveState('Erreur de sauvegarde',true);console.warn(e)}}
const newId=()=>(Date.now().toString(36)+uid()).replace(/[^a-z0-9]/gi,'');
function resetEditor(){pause();dropEls();S.media={};S.clips=[];S.sel=null;S.msel=new Set();S.time=0;prepQueue.length=0}
function applyProjectUI(){$$('#fmts button').forEach(x=>x.classList.toggle('on',x.dataset.fmt===S.fmt));$('#pbg').value=S.bg;$('#pq').value=String(S.q);
 applyRes();renderMedia();renderTimeline();buildInspector();HI.stack=[snap()];HI.i=0;S.dirty=true}
function newProject(fmtKey){resetEditor();P.id=newId();initTracks();S.fmt=fmtKey;S.bg='#000000';S.q=+(localStorage.getItem('kadr.q')||1440);S.markers=[];setZoom(80);
 const d=new Date();$('#pname').value='Projet du '+d.toLocaleDateString('fr-FR')+' '+d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 applyProjectUI();hideHome();saveNow();setTimeout(fitPreview,30)}
function loadProjectData(d,keepId){P.loading=true;resetEditor();P.id=keepId?d.id:newId();
 for(const m of d.media||[])S.media[m.id]={...m,thumb:'',peaks:null,status:'prep',pct:0};
 S.tracks=d.tracks&&d.tracks.length?d.tracks:(initTracks(),S.tracks);S.clips=(d.clips||[]).map(fixClip);
 S.fmt=RATIOS[d.fmt]?d.fmt:'16:9';S.bg=d.bg||'#000000';S.q=d.q||1080;S.markers=d.markers||[];S.zoom=d.zoom||80;S.time=d.time||0;$('#pname').value=d.name||'Sans titre';setZoom(S.zoom);
 applyProjectUI();hideHome();P.loading=false;setSaveState('Enregistré');setTimeout(fitPreview,30);
 Promise.all(Object.values(S.media).map(prepMedia)).then(()=>{const miss=Object.values(S.media).filter(m=>m.missing).length;if(miss)toast(`${miss} média(s) introuvable(s) : clique dessus pour les relier`,'err');S.dirty=true})}
async function openProject(id){try{loadProjectData(JSON.parse(await invoke('load_project',{id})),true)}catch(e){toast('Impossible d’ouvrir ce projet : '+e,'err')}}
async function openKadrFile(path){try{const d=JSON.parse(await invoke('read_text',{path}));if(!d.clips)throw 'fichier invalide';loadProjectData(d,false);await saveNow();toast('Projet importé','ok')}catch(e){toast('Fichier .kadr invalide : '+e,'err')}}
async function saveCopy(){const p=await TAURI.dialog.save({title:'Enregistrer une copie du projet',defaultPath:safeName($('#pname').value)+'.kadr',filters:[{name:'Projet Kadr',extensions:['kadr']}]});if(!p)return;
 try{await invoke('write_text',{path:p,data:JSON.stringify(projData())});toast('Copie enregistrée','ok')}catch(e){toast('Erreur : '+e,'err')}}
async function openDialogKadr(){const p=await TAURI.dialog.open({title:'Ouvrir un projet Kadr',multiple:false,filters:[{name:'Projet Kadr',extensions:['kadr']}]});if(p)openKadrFile(p)}
if(TAURI){const L=TAURI.event.listen;const drop=$('#drop');
 L('tauri://drag-enter',()=>{drop.classList.add('over');$('#hDrop').classList.add('over')});L('tauri://drag-leave',()=>{drop.classList.remove('over');$('#hDrop').classList.remove('over')});
 L('tauri://drag-drop',async e=>{drop.classList.remove('over');$('#hDrop').classList.remove('over');const ps=(e.payload&&e.payload.paths)||[];
  const proj=ps.find(p=>p.toLowerCase().endsWith('.kadr'));if(proj){openKadrFile(proj);return}
  if($('#home').classList.contains('show')){startFromFiles(ps);return}const ms=await importPaths(ps);
  const pos=e.payload.position;if(pos&&ms.length){const dpr=devicePixelRatio||1;const x=pos.x/dpr,y=pos.y/dpr;const sc=$('#tlscroll').getBoundingClientRect();
   if(y>sc.top&&y<sc.bottom&&x>sc.left+HEAD){let t=snapT(xToTime(x),null,[0]);const tr=trackAtY(y);for(const m of ms){if(m.status!=='ok')continue;addMedia(m,{track:tr&&((m.type==='audio')===(tr.type==='a'))?tr:null,time:t});const c=clipById(S.sel);if(c)t=c.start+c.dur}}}});
 L('media-peaks',e=>{let hit=false;for(const m of Object.values(S.media))if(m.path===e.payload.path&&e.payload.peaks.length){m.peaks={data:e.payload.peaks,pps:60};hit=true}if(hit)renderTimeline()});
 L('media-progress',e=>{const m=Object.values(S.media).find(x=>x.path===e.payload.path&&x.status==='prep');if(!m)return;m.pct=e.payload.pct;
  const card=$(`.mcard[data-mid="${m.id}"]`);if(card){const s=card.querySelector('.mstate span');if(s)s.textContent=Math.round(m.pct*100)+' %';const b=card.querySelector('.mprog');if(b)b.style.width=m.pct*100+'%'}})}

/* ================= Accueil ================= */
const HSH={'16:9':[44,25],'9:16':[22,38],'1:1':[32,32],'4:5':[28,35],'21:9':[48,21],'4:3':[40,30]};
const HCOL={'16:9':'#e5484d','9:16':'#2ee6c5','1:1':'#c13584','4:5':'#f5a524','21:9':'#8b7cf6','4:3':'#3b82f6'};
$('#hnew').innerHTML=FORMATS.map(([k,n,d])=>{const [w,h]=HSH[k];return `<button data-new="${k}" style="--c:${HCOL[k]}"><span class="hshape"><i style="width:${w}px;height:${h}px"></i></span><span class="htx"><b>${n}</b><small>${k} · ${d}</small></span>${ic('chevron',14)}</button>`}).join('');
$('#hnew').onclick=e=>{const b=e.target.closest('[data-new]');if(b)newProject(b.dataset.new)};
$('#hOpen').onclick=openDialogKadr;
function ago(t){const s=(Date.now()-t)/1000;if(s<60)return 'à l’instant';if(s<3600)return 'il y a '+Math.floor(s/60)+' min';if(s<86400)return 'il y a '+Math.floor(s/3600)+' h';if(s<172800)return 'hier';return new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}
let HLIST=[];
function renderHomeGrid(){const q=($('#hSearch').value||'').trim().toLowerCase();const list=HLIST.filter(p=>!q||(p.name||'').toLowerCase().includes(q));
 $('#hCount').textContent=HLIST.length?HLIST.length+' projet'+(HLIST.length>1?'s':''):'';
 $('#hgrid').innerHTML=list.length?list.map(p=>{const [a,b]=RATIOS[p.fmt]||[16,9];return `<div class="pcard" data-pid="${esc(p.id)}"><div class="pthumb"><div class="pimg" style="aspect-ratio:${a}/${b};${p.thumb?`background-image:url(${p.thumb})`:''}">${p.thumb?'':ic('film',26)}</div>
  <span class="pbadge">${esc(p.fmt||'')}</span><span class="pdur">${fmtS(p.duration||0)}</span><span class="popen">${ic('play',16)}Ouvrir</span></div>
  <div class="pinfo"><b>${esc(p.name||'Sans titre')}</b><span>Modifié ${ago(p.updated||0)}</span></div><button class="pmenu" data-pm="${esc(p.id)}" title="Options">${ic('dots',16)}</button></div>`}).join('')
  :HLIST.length?'<div class="hempty">Aucun projet ne correspond à ta recherche.</div>':`<div class="hempty"><div class="hei">${ic('film',26)}</div><b>Ton premier montage t’attend</b><span>Glisse une vidéo dans la zone ci-dessus ou choisis un format pour commencer.</span></div>`}
async function renderHome(){try{HLIST=await invoke('list_projects')}catch(e){HLIST=[];console.warn(e)}renderHomeGrid()}
$('#hSearch').oninput=renderHomeGrid;
$('#hgrid').onclick=e=>{const pm=e.target.closest('[data-pm]');if(pm){e.stopPropagation();const id=pm.dataset.pm;const r=pm.getBoundingClientRect();
  showMenu(r.left,r.bottom+4,[['folder','Ouvrir','',()=>openProject(id)],['copy','Dupliquer','',async()=>{const d=JSON.parse(await invoke('load_project',{id}));d.id=newId();d.name+=' (copie)';d.updated=Date.now();await invoke('save_project',{id:d.id,data:JSON.stringify(d)});renderHome()}],
   ['save','Enregistrer en fichier .kadr','',async()=>{const d=await invoke('load_project',{id});const p=await TAURI.dialog.save({defaultPath:safeName(JSON.parse(d).name)+'.kadr',filters:[{name:'Projet Kadr',extensions:['kadr']}]});if(p){await invoke('write_text',{path:p,data:d});toast('Projet enregistré','ok')}}],
   'hr',['trash','Supprimer','',async()=>{if(await askYN('Supprimer définitivement ce projet ? Tes fichiers vidéo d’origine ne seront pas touchés.')){await invoke('delete_project',{id});renderHome()}},'danger']]);return}
 const c=e.target.closest('[data-pid]');if(c)openProject(c.dataset.pid)};
// Démarrage depuis des fichiers : le format est choisi selon la première vidéo
function bestFmt(w,h){const r=w/h;let best='16:9',bd=9;for(const k in RATIOS){const [a,b]=RATIOS[k];const d=Math.abs(Math.log(a/b/r));if(d<bd){bd=d;best=k}}return best}
async function startFromFiles(paths){const ok=paths.filter(p=>guessType(p));if(!ok.length)return toast('Aucun fichier compatible','err');
 newProject('16:9');const ms=await importPaths(ok);const v=ms.find(m=>m.type==='video'&&m.w&&m.status==='ok')||ms.find(m=>m.type==='image'&&m.w&&m.status==='ok');
 if(v){S.fmt=bestFmt(v.w,v.h);$$('#fmts button').forEach(x=>x.classList.toggle('on',x.dataset.fmt===S.fmt));applyRes()}
 for(const m of [...ms.filter(m=>m.type!=='audio'),...ms.filter(m=>m.type==='audio')])if(m.status==='ok')addMedia(m);
 seek(0);setZoom(($('#tlscroll').clientWidth-HEAD-40)/Math.max(5,total()));scheduleSave();toast('Projet créé en '+S.fmt+' · '+ms.filter(m=>m.status==='ok').length+' média(s)','ok')}
async function homeImport(){const r=await TAURI.dialog.open({title:'Choisir des fichiers',multiple:true,filters:[{name:'Vidéos, images et sons',extensions:ALL_EXT}]});if(r)startFromFiles(Array.isArray(r)?r:[r])}
$('#hImport').onclick=e=>{e.stopPropagation();homeImport()};$('#hDrop').onclick=homeImport;
const ENC_LBL={h264_nvenc:'Accélération NVIDIA',h264_qsv:'Accélération Intel',h264_amf:'Accélération AMD',libx264:'Encodage processeur'};
async function showHome(){pause();pvHide();if(P.id)await saveNow();$('#home').classList.add('show');
 const hr=new Date().getHours();$('#hGreet').textContent=(hr<5||hr>=18?'Bonsoir':'Bonjour')+', prêt à monter ?';renderHome();
 if(TAURI){TAURI.window.getCurrentWindow().setTitle('Kadr'+(VER?' v'+VER:'')).catch(()=>{});const ok=await invoke('check_ffmpeg').catch(()=>false);
  $('#hfoot').innerHTML=ok?'':`<div class="warn">${ic('alert',18)}<span>FFmpeg est introuvable. Installe-le avec la commande <b>winget install Gyan.FFmpeg</b> puis relance Kadr.</span></div>`;
  if(ok&&!showHome.enc)invoke('encoder_info').then(e=>{showHome.enc=e;$('#hgpu').innerHTML=`${ic('wand',13)}${ENC_LBL[e]||e}`}).catch(()=>{})}}
function hideHome(){$('#home').classList.remove('show')}
$('#bHome').onclick=showHome;
$('#bMore').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();showMenu(r.left,r.bottom+4,[
 ['plus','Nouveau projet','',showHome],['folder','Ouvrir un fichier .kadr…','',openDialogKadr],'hr',
 ['download','Importer des médias…','Ctrl I',importDialog],['save','Enregistrer une copie (.kadr)…','',saveCopy],'hr',
 ['camera','Capture de l’image','',()=>$('#bSnap').click()],['film','Exporter la vidéo…','Ctrl E',openExport]])};

/* ================= Export (Rust + FFmpeg) ================= */
const EXP={on:false,codec:'h264',plat:'youtube',fit:'blur',range:'all',fg:1};
const EXT={h264:'mp4',h265:'mp4',vp9:'webm',gif:'gif',mp3:'mp3'};
const PCOL={youtube:'#e5484d',yt4k:'#e5484d',shorts:'#e5484d',tiktok:'#111827',reels:'#c13584',igpost:'#c13584',x:'#1f2937',facebook:'#1877f2',discord:'#5865f2',custom:'#3b4252'};
const QLBL={480:'SD',720:'HD',1080:'Full HD',1440:'2K',2160:'4K'};
const platObj=()=>PLATFORMS.find(p=>p.id===EXP.plat)||PLATFORMS[0];
const projAspect=()=>{const [a,b]=RATIOS[S.fmt];return a/b};
function setSeg(sel,v){$$(sel+' button').forEach(b=>b.classList.toggle('on',b.dataset.v===String(v)))}
function showEx(which){['exForm','exProg','exDone'].forEach(i=>$('#'+i).style.display=i===which?(i==='exForm'?'grid':'block'):'none')}
$('#exPlat').innerHTML=PLATFORMS.map(p=>{const [a,b]=p.fmt?RATIOS[p.fmt]:[1,1];const s=14/Math.max(a,b);
 return `<button data-plat="${p.id}"><span class="pi" style="background:${PCOL[p.id]}">${p.fmt?`<i style="width:${Math.round(a*s)}px;height:${Math.round(b*s)}px"></i>`:ic(p.id==='custom'?'settings':'download',15)}</span><span><b>${p.name}</b><small>${p.desc}</small></span></button>`}).join('');
function resOptions(){const pl=platObj();const ar=pl.fmt?(RATIOS[pl.fmt][0]/RATIOS[pl.fmt][1]):projAspect();const opts=[];
 for(const q of [480,720,1080,1440,2160]){const w=ar>=1?Math.round(q*ar/2)*2:q,h=ar>=1?q:Math.round(q/ar/2)*2;opts.push([w,h,q])}
 const sameFmt=!pl.fmt||pl.fmt===S.fmt;const defQ=pl.id==='discord'?720:sameFmt?S.q:(pl.w?Math.min(pl.w,pl.h):1080);
 $('#exRes').innerHTML=opts.map(([w,h,q])=>`<option value="${w}x${h}" ${q===defQ?'selected':''}>${w}×${h} · ${QLBL[q]}</option>`).join('')}
function targetDims(){return $('#exRes').value.split('x').map(Number)}
function exRange(){const c=clipById(S.sel);if(EXP.range==='sel'&&c)return [c.start,c.start+c.dur];return [0,total()]}
function selectPlat(id){EXP.plat=id;const pl=platObj();$$('#exPlat button').forEach(b=>b.classList.toggle('on',b.dataset.plat===id));
 EXP.codec=pl.codec;setSeg('#exFmts',EXP.codec);const mf=Math.max(0,...Object.values(S.media).map(m=>m.fps||0));$('#exFps').value=mf>=49?'60':String(pl.fps);$('#exSize').value=pl.size||'';$('#exLoud').checked=!!pl.loud;resOptions();exUpdate()}
function composeTo(ctx,tw,th,mode){const sw=S.W,sh=S.H;ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.filter='none';ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,0,tw,th);
 const cont=Math.min(tw/sw,th/sh),cov=Math.max(tw/sw,th/sh);
 if(mode==='cover'){ctx.drawImage(MC,(tw-sw*cov)/2,(th-sh*cov)/2,sw*cov,sh*cov);ctx.restore();return}
 if(mode==='blur'){ctx.filter=`blur(${Math.max(2,Math.round(Math.min(tw,th)/36))}px) brightness(.6)`;ctx.drawImage(MC,(tw-sw*cov*1.1)/2,(th-sh*cov*1.1)/2,sw*cov*1.1,sh*cov*1.1);ctx.filter='none'}
 ctx.drawImage(MC,(tw-sw*cont)/2,(th-sh*cont)/2,sw*cont,sh*cont);ctx.restore()}
function exUpdate(){const pl=platObj(),f=EXP.codec;const [tw,th]=targetDims();const fgk=f==='gif'||f==='mp3'?1:EXP.fg;const fps=+$('#exFps').value*fgk;$('#exFgRow').style.display=f==='gif'||f==='mp3'?'none':'block';const [a,b]=exRange();const dur=Math.max(0,b-a);
 $('#exVideoOpts').style.display=f==='mp3'?'none':'grid';const diff=Math.abs(tw/th-projAspect())>.01&&f!=='mp3';
 $('#exFitRow').style.display=diff?'block':'none';$('#exFitNote').textContent=diff?`— ton projet est en ${S.fmt}`:'';
 const size=+$('#exSize').value||0;const q=$('#exBr').value;
 let mb;if(f==='mp3')mb=dur*320/8/1024;else if(size)mb=size;else{const bpp={low:.045,high:.085,max:.15}[q]*(f==='h265'?.6:f==='vp9'?.7:f==='gif'?2.5:1);mb=(Math.min(tw,f==='gif'?720:tw)*th*Math.min(fps,f==='gif'?20:fps)*bpp*dur)/8/1048576+(f==='gif'?0:dur*.03)}
 $('#exTitle').textContent=pl.name;
 $('#exSum').textContent=f==='mp3'?`Audio MP3 · ${fmtS(dur)} · ≈ ${Math.max(.1,mb).toFixed(1)} Mo`:`${tw}×${th} · ${fps} i/s · ${fmtS(dur)} · ${size?'≤':'≈'} ${Math.max(.1,mb).toFixed(mb<10?1:0)} Mo`;
 $('#exGuide').textContent=f==='gif'?'GIF limité à 720 px et 20 images/s, sans son.':pl.url?'Après l’export, Kadr ouvre la page de publication.':'Rendu image par image : tu peux réduire la fenêtre.';
 $('#exRange [data-v="sel"]').disabled=!clipById(S.sel);
 const cv=$('#exCv');const s=160/Math.max(tw,th);cv.width=Math.max(2,Math.round(tw*s));cv.height=Math.max(2,Math.round(th*s));const sel=S.sel;S.sel=null;render();S.sel=sel;S.dirty=true;
 composeTo(cv.getContext('2d'),cv.width,cv.height,diff?EXP.fit:'contain')}
$('#exPlat').onclick=e=>{const b=e.target.closest('[data-plat]');if(b)selectPlat(b.dataset.plat)};
$('#exFmts').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;EXP.codec=b.dataset.v;setSeg('#exFmts',EXP.codec);exUpdate()};
$('#exFit').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;EXP.fit=b.dataset.v;setSeg('#exFit',EXP.fit);exUpdate()};
$('#exFg').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;EXP.fg=+b.dataset.v;setSeg('#exFg',b.dataset.v);exUpdate()};
$('#exRange').onclick=e=>{const b=e.target.closest('[data-v]');if(!b||b.disabled)return;EXP.range=b.dataset.v;setSeg('#exRange',EXP.range);exUpdate()};
['#exRes','#exFps','#exBr','#exSize'].forEach(s=>$(s).addEventListener('input',exUpdate));
function openExport(){if(total()<=0)return toast('Ajoute des éléments avant d’exporter');if(Object.values(S.media).some(m=>m.status==='prep'))return toast('Attends la fin de la préparation des médias');
 pause();pvHide();if(EXP.range==='sel'&&!clipById(S.sel)){EXP.range='all';setSeg('#exRange','all')}
 const auto=S.fmt==='9:16'?'tiktok':S.fmt==='4:5'?'igpost':S.fmt==='16:9'?'youtube':'custom';selectPlat(EXP.platTouched?EXP.plat:auto);showEx('exForm');$('#mExport').classList.add('show')}
$('#exPlat').addEventListener('click',()=>{EXP.platTouched=true});
$('#bExport').onclick=openExport;
$('#exCancel0').onclick=$('#exClose').onclick=$('#exX').onclick=()=>{if(!EXP.on)$('#mExport').classList.remove('show')};
$('#exStop').onclick=()=>{EXP.cancel=true};
$('#exReveal').onclick=()=>{if(EXP.out)TAURI.opener.revealItemInDir(EXP.out).catch(()=>{})};
$('#exPublish').onclick=()=>{const pl=platObj();if(!pl.url)return;TAURI.opener.openUrl(pl.url).catch(()=>{});if(EXP.out)TAURI.opener.revealItemInDir(EXP.out).catch(()=>{})};
$('#exGo').onclick=startExport;
function seekEl(el,t){return new Promise(r=>{let done=false;const fin=()=>{if(!done){done=true;r()}};
 const go=()=>{el.addEventListener('seeked',fin,{once:true});el.currentTime=t;setTimeout(fin,5000)};if(el.readyState>=1)go();else{el.addEventListener('loadedmetadata',go,{once:true});setTimeout(fin,8000)}})}
async function renderFrameAt(t){S.time=t;const waits=[];
 for(const c of S.clips){if(c.type!=='video')continue;const lt=t-c.start;if(lt<0||lt>=c.dur)continue;const tr=trackOf(c);if(tr&&tr.hidden)continue;
  const el=getEl(c);if(!el)continue;if(!el.paused)el.pause();const m=S.media[c.media];const src=Math.min(c.in+lt*c.p.speed,Math.max(0,m.duration-.04));
  if(Math.abs(el.currentTime-src)>1e-4||el.readyState<2)waits.push(seekEl(el,src))}
 await Promise.all(waits);render()}
const [EC,ECX]=mk();
async function startExport(){const pl=platObj(),codec=EXP.codec,quality=$('#exBr').value;let fps=+$('#exFps').value;if(codec==='gif')fps=Math.min(fps,20);
 let fgk=codec==='gif'||codec==='mp3'?1:EXP.fg;if(fgk>1&&!FG.supported()){fgk=1;toast('Génération d’images indisponible sur cette carte graphique','err')}const ofps=fps*fgk;
 const [r0,r1]=exRange();const T=r1-r0;if(T<=0)return toast('Rien à exporter');
 const base=safeName($('#pname').value)+(EXP.range==='sel'?'_extrait':'')+(pl.id!=='custom'&&pl.id!=='youtube'?'_'+pl.id:'');
 const out=await TAURI.dialog.save({title:'Exporter',defaultPath:base+'.'+EXT[codec],filters:[{name:EXT[codec].toUpperCase(),extensions:[EXT[codec]]}]});if(!out)return;
 pause();select(null);pvHide();
 const audio=[];for(const c of S.clips){if(c.type!=='video'&&c.type!=='audio')continue;const m=S.media[c.media];if(!m||m.status!=='ok'||!m.hasAudio||!m.proxy)continue;
  const tr=trackOf(c);if(tr&&tr.muted)continue;if(!(c.p.volume>0))continue;
  let start=c.start-r0,inp=c.in,dur=c.dur,sp=c.p.speed||1,fi=c.p.fadeIn||0,fo=c.p.fadeOut||0;
  if(start<0){inp+=-start*sp;dur+=start;fi=0;start=0}if(start+dur>T){dur=T-start;fo=0}if(dur<=.02)continue;
  audio.push({path:m.proxy,start,inp,dur,speed:sp,volume:c.p.volume/100,fade_in:fi,fade_out:fo,denoise:!!c.p.denoise,voice:!!c.p.voice})}
 if(codec==='mp3'&&!audio.length)return toast('Il n’y a aucun son à exporter');
 const [tw,th]=targetDims();const same=Math.abs(tw/th-projAspect())<.01;const mode=same?'contain':EXP.fit;
 const size=+$('#exSize').value||0;const bitrate=size&&codec!=='mp3'&&codec!=='gif'?Math.max(200,Math.floor(size*8192*.92/T-(codec==='vp9'?96:128))):null;
 Object.assign(EXP,{on:true,cancel:false,prevQ:S.q,out});showEx('exProg');$('#exBar').style.width='0%';$('#exEta').textContent='';
 const t0=performance.now();
 try{if(codec!=='mp3'){const pa=projAspect();let rw=mode==='cover'?Math.max(tw,th*pa):Math.min(tw,th*pa);let rh=rw/pa;setRes(Math.round(clamp(Math.min(rw,rh),240,2160)/2)*2);EC.width=tw;EC.height=th}
  $('#exLbl').textContent=codec==='mp3'?'Mixage du son…':`Rendu ${tw}×${th} à ${ofps} images/s${fgk>1?` (génération d’images ×${fgk})`:''} pour ${pl.name}…`;
  await invoke('export_start',{opts:{out,width:tw,height:th,fps:ofps,duration:T,codec,quality,audio,bitrate,loudnorm:$('#exLoud').checked}});
  if(codec!=='mp3'){const n=Math.max(1,Math.ceil(T*fps-1e-6));const jq=quality==='max'?.98:quality==='low'?.88:.94;const direct=S.W===tw&&S.H===th;
   const send=async c=>{const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',jq));await invoke('export_frame',new Uint8Array(await blob.arrayBuffer()))};const nOut=Math.max(1,Math.ceil(T*ofps-1e-6));let sent=0;FG.reset();
   for(let i=0;i<n;i++){if(EXP.cancel)throw 'annulé';await renderFrameAt(r0+i/fps);let src=MC;if(!direct){composeTo(ECX,tw,th,mode);src=EC}
    if(fgk>1){FG.push(src);if(i>0)for(let j=1;j<fgk&&sent<nOut;j++){const g=FG.gen(j/fgk);await send(g||src);sent++}}
    if(sent<nOut){await send(src);sent++}
    if(i===n-1)while(sent<nOut){await send(src);sent++}
    if(i%3===0||i===n-1){const p=(i+1)/n,el=(performance.now()-t0)/1000;$('#exBar').style.width=(p*100).toFixed(1)+'%';
     $('#exEta').textContent=`${Math.round(p*100)} % — image ${i+1} sur ${n} — encore environ ${Math.max(0,Math.round(el/p-el))} s`}}}
  $('#exLbl').textContent='Finalisation du fichier…';$('#exBar').style.width='100%';
  const path=await invoke('export_finish');$('#exInfo').textContent=path+` — terminé en ${Math.round((performance.now()-t0)/1000)} s`;
  $('#exPublish').style.display=pl.url?'':'none';$('#exPubLbl').textContent='Publier sur '+pl.name.replace(/ \(.*\)/,'');
  $('#exPubHint').textContent=pl.url?`Le bouton ouvre ${pl.name} dans ton navigateur et le dossier de la vidéo : il te reste à glisser le fichier dans la page.`:'';showEx('exDone')}
 catch(e){await invoke('export_cancel').catch(()=>{});$('#mExport').classList.remove('show');toast(e==='annulé'?'Export annulé':'Erreur d’export : '+e,e==='annulé'?'':'err')}
 finally{EXP.on=false;applyRes();S.dirty=true}}

/* ================= Clavier ================= */
addEventListener('keydown',e=>{const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
 if(k==='f5'||(ctrl&&['r','p','f','g','u'].includes(k)))e.preventDefault();
 if(k==='escape'){hideMenu();pvHide();if(S.pick)endPick()}
 if(EXP.on||$('#home').classList.contains('show'))return;
 if(ctrl&&k==='s'){e.preventDefault();saveNow().then(()=>toast('Projet enregistré','ok'));return}
 if(ctrl&&k==='e'){e.preventDefault();openExport();return}
 if(ctrl&&k==='i'){e.preventDefault();importDialog();return}
 const tg=e.target;if((tg.tagName==='INPUT'&&!['range','checkbox','color'].includes(tg.type))||tg.tagName==='TEXTAREA'||tg.tagName==='SELECT')return;
 if(k===' '){e.preventDefault();toggle()}
 else if(ctrl&&k==='z'){e.preventDefault();e.shiftKey?redo():undo()}
 else if(ctrl&&k==='y'){e.preventDefault();redo()}
 else if(ctrl&&k==='d'){e.preventDefault();doDup()}
 else if(ctrl&&k==='a'){e.preventDefault();selectAll()}
 else if(k==='escape'&&!S.pick&&!PV.on)select(null)
 else if(ctrl&&k==='c'){e.preventDefault();copySettings()}
 else if(ctrl&&k==='v'){e.preventDefault();pasteSettings()}
 else if(k==='delete'||k==='backspace'){e.preventDefault();doDelete()}
 else if(k==='s'&&!ctrl)doSplit();
 else if(k==='t'&&!ctrl)addText();
 else if(k==='arrowleft'){e.preventDefault();seek(S.time-(e.shiftKey?1:1/30))}
 else if(k==='arrowright'){e.preventDefault();seek(S.time+(e.shiftKey?1:1/30))}
 else if(k==='home')seek(0);else if(k==='end')seek(total());
 else if(k==='m'&&!ctrl)addMarker(S.time);
 else if(k==='k'&&!ctrl)pause();
 else if(k==='l'&&!ctrl)play();
 else if(k==='j'&&!ctrl){pause();seek(S.time-1)}
 else if(ctrl&&(k==='+'||k==='='||k==='-')){e.preventDefault();const cur=trH(S.tracks.find(t=>t.type==='v')||{type:'v'});setTrackH(cur*(k==='-'?1/1.15:1.15))}
 else if(k==='escape')select(null)});

/* ================= Démarrage ================= */
S.q=+(localStorage.getItem('kadr.q')||1440);S.markers=[];applyRes();renderMedia();renderTextPanel();renderFxPanel();setZoom(80);buildInspector();HI.stack=[snap()];HI.i=0;updPlay();requestAnimationFrame(loop);
document.fonts&&document.fonts.ready.then(()=>{S.dirty=true;onFontLoaded()});
showHome();
window.Kadr={S,P,importPaths,addMedia,addText,addFx,addShape,seek,play,pause,render,newProject,openProject,saveNow,renderFrameAt,pvShow,THUMBS};

/* ================= Version ================= */
var VER='';
(async()=>{if(!TAURI)return;try{VER=await TAURI.app.getVersion()}catch(e){return}
 $('#hVer').textContent='v'+VER;
 TAURI.window.getCurrentWindow().setTitle(($('#home').classList.contains('show')?'Kadr':$('#pname').value+' — Kadr')+' v'+VER).catch(()=>{});
 const prev=localStorage.getItem('kadr.ver');localStorage.setItem('kadr.ver',VER);
 if(prev!==VER&&(prev||localStorage.getItem('kadr.q')))toast(prev?'Kadr mis à jour : v'+prev+' → v'+VER:'Kadr mis à jour en v'+VER,'ok')})();
