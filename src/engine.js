"use strict";
/* ================= Utilitaires ================= */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const uid=()=>Math.random().toString(36).slice(2,10);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const PI=Math.PI;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=t=>{t=Math.max(0,t||0);const m=Math.floor(t/60),s=t-m*60;return String(m).padStart(2,'0')+':'+s.toFixed(2).padStart(5,'0')};
const fmtS=t=>{t=t||0;const m=Math.floor(t/60),s=Math.round((t-m*60)*100)/100;return m+':'+String(Math.floor(s)).padStart(2,'0')+(s%1?String((s%1).toFixed(2)).slice(1):'')};
const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const noise=t=>{const i=Math.floor(t),f=t-i,a=rnd(i),b=rnd(i+1);return a+(b-a)*f*f*(3-2*f)};
const E={out:p=>1-Math.pow(1-p,3),inout:p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2,
 back:p=>{const c1=1.9,c3=c1+1;return 1+c3*Math.pow(p-1,3)+c1*Math.pow(p-1,2)},
 elastic:p=>p<=0?0:p>=1?1:Math.pow(2,-10*p)*Math.sin((p*10-.75)*2*PI/3)+1,
 bounce:p=>{const n=7.5625,d=2.75;if(p<1/d)return n*p*p;if(p<2/d)return n*(p-=1.5/d)*p+.75;if(p<2.5/d)return n*(p-=2.25/d)*p+.9375;return n*(p-=2.625/d)*p+.984375}};
const hexA=(h,a)=>{h=(h||'#000').replace('#','');if(h.length===8){a*=parseInt(h.slice(6),16)/255;h=h.slice(0,6)}const n=parseInt(h.length===3?h.split('').map(x=>x+x).join(''):h,16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function toast(m,kind){const t=$('#toast');t.innerHTML=(kind==='err'?ic('alert',15):kind==='ok'?ic('check',15):'')+'<span>'+esc(m)+'</span>';t.className='show'+(kind?' '+kind:'');clearTimeout(t._t);t._t=setTimeout(()=>t.className='',2600)}

/* ================= État ================= */
const S={W:1280,H:720,fmt:'16:9',q:720,bg:'#000000',tracks:[],clips:[],media:{},time:0,playing:false,zoom:80,sel:null,snap:true,bounds:{},dirty:true,closed:new Set(),grid:false,safe:false};
const HEAD=150;
function initTracks(){S.tracks=[{id:uid(),type:'v'},{id:uid(),type:'v'},{id:uid(),type:'v'},{id:uid(),type:'a'},{id:uid(),type:'a'}]}
initTracks();

/* ================= Canvas ================= */
const MC=$('#cv'),MX=MC.getContext('2d'),OC=$('#ov'),OX=OC.getContext('2d');
const mk=()=>{const c=document.createElement('canvas');return [c,c.getContext('2d',{willReadFrequently:false})]};
let [LC,LX]=mk(),[TC,TX]=mk(),[CC,CX]=mk(),[PC,PX]=mk(),[C2,X2]=mk();
const KEYC=document.createElement('canvas'),KEYX=KEYC.getContext('2d',{willReadFrequently:true});
let patCache={};
const U=()=>Math.min(S.W,S.H)/1080;
function setRes(q){const [a,b]=RATIOS[S.fmt];let W,H;if(a>=b){H=q;W=Math.round(q*a/b/2)*2}else{W=q;H=Math.round(q*b/a/2)*2}
 S.W=W;S.H=H;for(const c of [MC,OC,LC,TC,CC,C2]){c.width=W;c.height=H}patCache={};if(typeof fitPreview==='function')fitPreview();S.dirty=true}
const noiseC=(()=>{const [c,x]=mk();c.width=c.height=256;const d=x.createImageData(256,256);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0);return c})();
function scanPat(ctx){if(!patCache.scan){const h=Math.max(3,Math.round(4*U()));const [c,x]=mk();c.width=4;c.height=h;x.fillStyle='rgba(0,0,0,.75)';x.fillRect(0,0,4,Math.ceil(h/2));patCache.scan=c}return ctx.createPattern(patCache.scan,'repeat')}
function dotPat(ctx){if(!patCache.dot){const s=Math.max(4,Math.round(9*U()));const [c,x]=mk();c.width=c.height=s;x.fillStyle='#000';x.beginPath();x.arc(s/2,s/2,s*.28,0,PI*2);x.fill();patCache.dot=c}return ctx.createPattern(patCache.dot,'repeat')}
function grainOver(ctx,t,alpha,mode){ctx.save();ctx.globalCompositeOperation=mode||'overlay';ctx.globalAlpha=alpha;const f=Math.floor(t*24);ctx.translate(-rnd(f)*256,-rnd(f+1)*256);ctx.fillStyle=ctx.createPattern(noiseC,'repeat');ctx.fillRect(0,0,S.W+256,S.H+256);ctx.restore()}

/* ================= Médias (éléments HTML) ================= */
const els=new Map();
let DEMO_IMG=null;
function getEl(c){if(c.media==='__demo')return DEMO_IMG;const m=S.media[c.media];if(!m||m.status!=='ok')return null;if(c.type==='image')return m.img;
 let el=els.get(c.id);if(el)return el;
 el=document.createElement(c.type==='audio'?'audio':'video');el.crossOrigin='anonymous';el.preload='auto';el.playsInline=true;el.src=m.src;$('#hidden').appendChild(el);
 el.addEventListener('seeked',()=>{S.dirty=true});el.addEventListener('loadeddata',()=>{S.dirty=true});
 els.set(c.id,el);return el}
function dropEls(){for(const el of els.values()){el.pause();el.removeAttribute('src');el.load();el.remove()}els.clear()}

/* ================= Clips ================= */
const SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('fr',{granularity:'grapheme'}):null;
const graphemes=s=>SEG?[...SEG.segment(s)].map(x=>x.segment):[...s];
const clipById=id=>S.clips.find(c=>c.id===id);
const trackOf=c=>S.tracks.find(t=>t.id===c.track);
const isMediaT=c=>c.type==='video'||c.type==='audio';
const isVisual=c=>c.type==='video'||c.type==='image'||c.type==='shape'||c.type==='text';
const total=()=>S.clips.reduce((a,c)=>Math.max(a,c.start+c.dur),0);

/* ================= Animations ================= */
function animApply(type,p,st,isIn,isText){const e=E.out(p),W=S.W,H=S.H,dist=isText?.25:1,sg=isIn?1:-1;
 switch(type){
  case 'fade':st.a*=p;break;
  case 'rise':st.y+=(1-e)*H*.07*sg;st.a*=p;break;
  case 'zoomIn':st.s*=.3+.7*e;st.a*=clamp(p*2);break;
  case 'zoomOut':st.s*=1+(1-e)*1.2;st.a*=clamp(p*2);break;
  case 'zoomBlur':st.s*=1+(1-e)*.6;st.blur+=(1-e)*22;st.a*=clamp(p*2);break;
  case 'slideL':st.x+=(1-e)*W*dist*sg;if(isText)st.a*=p;break;
  case 'slideR':st.x-=(1-e)*W*dist*sg;if(isText)st.a*=p;break;
  case 'slideU':st.y+=(1-e)*H*dist*sg;if(isText)st.a*=p;break;
  case 'slideD':st.y-=(1-e)*H*dist*sg;if(isText)st.a*=p;break;
  case 'pop':st.s*=Math.max(0,E.back(p));st.a*=clamp(p*4);break;
  case 'elastic':st.s*=Math.max(0,E.elastic(p));st.a*=clamp(p*5);break;
  case 'drop':if(isIn)st.y-=(1-E.bounce(p))*H*.6;else st.y+=(1-e)*H*.6;st.a*=clamp(p*4);break;
  case 'spin':st.r+=(1-e)*PI*1.5*(isIn?-1:1);st.s*=e;break;
  case 'blur':st.blur+=(1-e)*30;st.a*=e;break;
  case 'flip':st.sx*=Math.cos((1-e)*PI/2);break;
  case 'stretch':st.sx*=1+(1-e)*1.5;st.sy*=Math.max(.01,e);st.a*=clamp(p*2);break;
  case 'wipe':st.wipe=Math.min(st.wipe,E.inout(p));st.wipeDir=isIn?1:-1;break;
  case 'glitchIn':{const f=Math.floor(p*28);st.x+=(rnd(f)-.5)*W*.1*(1-p);st.a*=rnd(f+7)>.3?clamp(p*1.5):.15;st.sx*=1+(rnd(f+3)-.5)*.3*(1-p);break}
  case 'swing':st.r+=Math.sin((1-p)*PI*3)*(1-p)*.5;st.a*=clamp(p*3);break;
 }}
function applyLoop(st,loop,lt,ls,u){
 switch(loop){case 'pulse':st.s*=1+.07*Math.sin(lt*6*ls);break;case 'heartbeat':st.s*=1+.14*Math.exp(-((lt*1.3*ls)%1)*7);break;
  case 'breathe':st.s*=1+.04*Math.sin(lt*2*ls);st.a*=.85+.15*Math.sin(lt*2*ls);break;
  case 'float':st.y+=Math.sin(lt*2.2*ls)*14*u;break;case 'swing':st.r+=Math.sin(lt*3*ls)*.12;break;
  case 'shake':st.x+=(noise(lt*25*ls)-.5)*18*u;st.y+=(noise(lt*25*ls+50)-.5)*18*u;break;
  case 'spin3d':st.sx*=Math.cos(lt*2.2*ls);break;case 'spin':st.r+=lt*ls*1.5;break;
  case 'bounce':st.y-=Math.abs(Math.sin(lt*3.5*ls))*34*u;st.sy*=1-.06*Math.max(0,Math.cos(lt*7*ls));break;
  case 'colorCycle':st.hue=(lt*140*ls)%360;break;
  case 'flicker':{const f=Math.floor(lt*14*ls);st.a*=(rnd(f)>.18||rnd(f+.5)>.6)?1:.25;break}}}
function trackOff(trk,lt){const P=trk.pts;if(!P||!P.length)return [0,0];let i=0;while(i<P.length-1&&P[i+1].t<=lt)i++;const a=P[i],b=P[Math.min(i+1,P.length-1)];
 const k=b.t>a.t?clamp((lt-a.t)/(b.t-a.t)):0;return [a.x+(b.x-a.x)*k-trk.x0,a.y+(b.y-a.y)*k-trk.y0]}
function animState(c,lt){const p=c.p,st={x:0,y:0,s:1,sx:1,sy:1,r:0,a:1,blur:0,inP:1,outP:1,wipe:1,wipeDir:1,hue:0};
 if(p.trk&&p.trk.pts&&p.trk.pts.length){const o=trackOff(p.trk,lt);st.x+=o[0]*S.W;st.y+=o[1]*S.H}const isT=c.type==='text';
 if(p.animIn&&p.animIn!=='none'){const q=clamp(lt/Math.max(.01,p.animInDur));st.inP=q;if(!CHAR_ANIMS.has(p.animIn)&&q<1)animApply(p.animIn,q,st,true,isT)}
 if(p.animOut&&p.animOut!=='none'){const q=clamp((c.dur-lt)/Math.max(.01,p.animOutDur));st.outP=q;if(!CHAR_ANIMS.has(p.animOut)&&q<1)animApply(p.animOut,q,st,false,isT)}
 if(p.loop&&p.loop!=='none')applyLoop(st,p.loop,lt,p.loopSpeed||1,U());
 return st}
function fadeK(c,lt){let f=1;if(c.p.fadeIn>0)f*=clamp(lt/c.p.fadeIn);if(c.p.fadeOut>0)f*=clamp((c.dur-lt)/c.p.fadeOut);return f}
function wipeClip(ctx,st,w,h){if(st.wipe>=1)return;ctx.beginPath();if(st.wipeDir>0)ctx.rect(-w/2,-h/2,w*st.wipe,h);else ctx.rect(w/2-w*st.wipe,-h/2,w*st.wipe,h);ctx.clip()}

/* ================= Rendu texte ================= */
const fontReq=new Set();const LAYOUT=new Map();
function ensureFont(f){if(fontReq.has(f))return;fontReq.add(f);try{document.fonts.load(f).then(()=>{LAYOUT.clear();S.dirty=true;if(typeof onFontLoaded==='function')onFontLoaded()})}catch(e){}}
const SCR='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&@!?';
function charFx(type,p,i,N,wi,WN,ch,lt){const o={a:1,dy:0,s:1,blur:0,rot:0,ch};if(!type||p>=1)return o;
 if(type==='typewriter'){o.a=i<Math.floor(p*N+1e-4)?1:0;return o}
 if(type==='scramble'){const k=p*(N+6)-i;if(k<0)o.a=0;else if(k<6)o.ch=ch===' '?' ':SCR[Math.floor(rnd(i*31+Math.floor(lt*25))*SCR.length)];return o}
 let idx=i,n=N;if(type==='words'){idx=wi;n=WN}const k=Math.min(4,n);const cp=clamp(p*(n+k)/k-idx/k);
 switch(type){case 'letters':case 'words':o.a=cp;o.dy=(1-E.out(cp))*.6;break;
  case 'letterPop':o.s=Math.max(0,E.back(cp));o.a=clamp(cp*4);break;
  case 'letterDrop':o.dy=-(1-E.bounce(cp))*2.2;o.a=clamp(cp*4);break;
  case 'letterBlur':o.blur=(1-cp)*16;o.a=cp;o.s=1+(1-cp)*.6;break;
  case 'letterSpin':o.rot=(1-E.out(cp))*PI*2;o.s=E.out(cp);o.a=clamp(cp*2);break;
  case 'letterWave':o.dy=(1-E.back(cp))*.9;o.a=clamp(cp*3);break}return o}
function drawText(ctx,c,lt){const p=c.p,u=U(),W=S.W,H=S.H;const size=Math.max(1,p.size*u);const fs=`${p.italic?'italic ':''}${p.weight} ${size}px "${p.font}"`;ensureFont(`${p.italic?'italic ':''}${p.weight} 40px "${p.font}"`);
 ctx.save();ctx.font=fs;ctx.textBaseline='middle';ctx.textAlign='left';
 const txt=(p.upper?p.text.toUpperCase():p.text)||' ';const lines=txt.split('\n');const sp=p.spacing*u;
 const lkey=fs+'|'+sp+'|'+txt;let lay=LAYOUT.get(lkey);
 let N=0,WN=0;const L=lay?lay.L:lines.map(l=>{const ch=graphemes(l);const w=ch.map(x=>ctx.measureText(x).width);const tw=w.reduce((a,b)=>a+b,0)+sp*Math.max(0,ch.length-1);
  const wi=[];let inW=false;for(const x of ch){if(x===' '){inW=false;wi.push(WN)}else{if(!inW){inW=true;WN++}wi.push(WN-1)}}const base=N;N+=ch.length;return {ch,w,tw,wi,base}});
 if(lay){N=lay.N;WN=lay.WN}else{if(LAYOUT.size>400)LAYOUT.clear();LAYOUT.set(lkey,{L,N,WN})}
 const maxW=Math.max(1,...L.map(l=>l.tw));const lh=size*p.lineH;const bh=lh*lines.length;const pad=p.bg?p.bgPad*u:0;
 const st=animState(c,lt);const ls=p.loopSpeed||1;
 const cx=p.x*W+st.x,cy=p.y*H+st.y,rot=p.rot*PI/180+st.r,sc=p.scale*st.s;
 ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(sc*st.sx*(p.flipH?-1:1),sc*st.sy*(p.flipV?-1:1));
 const baseA=clamp(p.opacity*st.a);ctx.globalAlpha=baseA;const bf=[];if(st.blur>.2)bf.push(`blur(${st.blur*u}px)`);if(st.hue)bf.push(`hue-rotate(${st.hue}deg)`);const baseFilter=bf.length?bf.join(' '):'none';ctx.filter=baseFilter;
 const ext=(p.extrude||0)*u;
 S.bounds[c.id]={cx,cy,w:(maxW+pad*2+10*u+ext)*sc,h:(bh+pad*.6+10*u+ext+(Math.abs(p.curve||0)/100)*maxW*.35)*sc,r:rot};
 wipeClip(ctx,st,maxW+pad*2+ext+20*u,bh+pad+ext+20*u);
 const lineX=l=>p.align==='left'?-maxW/2:p.align==='right'?maxW/2-l.tw:-l.tw/2;
 if(p.bg&&p.bgAlpha>0&&!p.curve){ctx.fillStyle=hexA(p.bgColor,p.bgAlpha/100);L.forEach((l,i)=>{if(!l.ch.length)return;const x=lineX(l)-pad,y=-bh/2+i*lh-pad*.3,w=l.tw+pad*2,h=lh+pad*.6;ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(p.bgRadius*u,h/2));ctx.fill()})}
 const inT=CHAR_ANIMS.has(p.animIn)&&st.inP<1?p.animIn:null,outT=CHAR_ANIMS.has(p.animOut)&&st.outP<1?p.animOut:null;
 const hasSh=p.shadow>0||p.shadowX||p.shadowY;let shB=p.shadow*u*sc;if(p.loop==='glow')shB*=.5+.5*(1+Math.sin(lt*4*ls));
 const setSh=on=>{if(on&&hasSh){ctx.shadowColor=p.shadowColor;ctx.shadowBlur=shB;ctx.shadowOffsetX=p.shadowX*u*sc;ctx.shadowOffsetY=p.shadowY*u*sc}else{ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0}};
 let fill=p.color;if(p.grad){const d=p.gradDir||'v';const g=d==='h'?ctx.createLinearGradient(-maxW/2,0,maxW/2,0):d==='d'?ctx.createLinearGradient(-maxW/2,-bh/2,maxW/2,bh/2):ctx.createLinearGradient(0,-bh/2,0,bh/2);
  g.addColorStop(0,p.color);if(p.grad3)g.addColorStop(.5,p.color3);g.addColorStop(1,p.color2);fill=g}
 const kp=p.loop==='karaoke'?clamp(lt/Math.max(.1,c.dur*.92)):1;const kw=kp*WN;
 const curve=p.curve||0;
 let lastX=0,lastY=0,anyVis=false;
 // Dessine tous les caractères pour une passe donnée
 const pass=(mode,ox,oy,color)=>{
  if(mode==='s'){ctx.lineWidth=p.stroke*u*2;ctx.lineJoin='round';ctx.miterLimit=2;ctx.strokeStyle=p.strokeColor}
  else if(mode==='s2'){ctx.lineWidth=(p.stroke+p.stroke2)*u*2;ctx.lineJoin='round';ctx.miterLimit=2;ctx.strokeStyle=p.stroke2Color}
  else ctx.fillStyle=color||fill;
  L.forEach((l,li)=>{let x=lineX(l);const y=-bh/2+li*lh+lh/2;const R=curve?l.tw/(Math.abs(curve)/100*PI):0;
   for(let j=0;j<l.ch.length;j++){const gi=l.base+j;let ch=l.ch[j];const w=l.w[j];
    if(ch!==' '){let a=1,dy=0,dx=0,s=1,bl=0,rr=0;
     if(inT){const f=charFx(inT,st.inP,gi,N,l.wi[j],WN,ch,lt);a*=f.a;dy+=f.dy*size;s*=f.s;bl+=f.blur;rr+=f.rot;ch=f.ch}
     if(outT){const f=charFx(outT,st.outP,gi,N,l.wi[j],WN,ch,lt);a*=f.a;dy-=f.dy*size;s*=f.s;bl+=f.blur;rr-=f.rot;ch=f.ch}
     if(p.loop==='wave')dy+=Math.sin(lt*4*ls-gi*.45)*size*.13;
     if(p.loop==='jump')dy-=Math.abs(Math.sin(lt*4*ls-gi*.35))*size*.18;
     if(p.loop==='jitter'){const f=Math.floor(lt*14*ls);dx+=(rnd(gi*13+f)-.5)*size*.08;dy+=(rnd(gi*7+f+3)-.5)*size*.08}
     if(a>0.001){ctx.globalAlpha=baseA*a;
      if(mode==='f'&&!color){if(p.loop==='rainbow')ctx.fillStyle=`hsl(${(gi*28+lt*140*ls)%360},100%,60%)`;else if(p.loop==='karaoke')ctx.fillStyle=l.wi[j]<kw?p.hlColor:fill}
      if(bl>.2)ctx.filter=`blur(${bl*u}px)`;
      let px=x+dx+ox,py=y+dy+oy,ang=rr;
      if(curve){const off=x+w/2-(lineX(l)+l.tw/2);const t2=off/R;const sgn=curve>0?1:-1;px=Math.sin(t2)*R-w/2+dx+ox+(lineX(l)+l.tw/2);py=y+sgn*(R-Math.cos(t2)*R)+dy+oy;ang+=t2*sgn}
      if(s!==1||ang){ctx.save();ctx.translate(px+w/2,py);ctx.rotate(ang);ctx.scale(s,s);mode==='f'?ctx.fillText(ch,-w/2,0):ctx.strokeText(ch,-w/2,0);ctx.restore()}
      else mode==='f'?ctx.fillText(ch,px,py):ctx.strokeText(ch,px,py);
      if(bl>.2)ctx.filter=baseFilter;
      if(mode==='f'&&!color){lastX=px+w;lastY=py;anyVis=true}}}
    x+=w+sp}})};
 // Relief 3D
 if(ext>0){setSh(hasSh);const steps=Math.min(40,Math.ceil(p.extrude));for(let k=steps;k>=1;k--){const d=ext*k/steps;pass('f',d*.7071,d*.7071,p.extrudeColor);if(k===steps)setSh(false)}}
 // Glitch : copies colorées décalées
 if(p.loop==='glitch'){const f=Math.floor(lt*12*ls);if(rnd(f)<.4){const gx=(4+rnd(f+1)*14)*u;ctx.save();ctx.globalCompositeOperation='screen';pass('f',-gx,0,'#ff1f5a');pass('f',gx,(rnd(f+2)-.5)*6*u,'#00e5ff');ctx.restore()}}
 const passes=[];if(p.stroke2>0)passes.push('s2');if(p.stroke>0)passes.push('s');passes.push('f');
 passes.forEach((m,i)=>{setSh(i===0&&ext<=0);pass(m,0,0)});
 setSh(false);
 if(p.loop==='cursor'&&anyVis&&(Math.floor(lt*2.2)%2===0||st.inP<1)){ctx.globalAlpha=baseA;ctx.fillStyle=p.color;ctx.fillRect(lastX+size*.06,lastY-size*.45,Math.max(2,size*.08),size*.9)}
 if(p.loop==='shimmer'&&ctx===LX){const bw=maxW*.25,pos=(((lt*.55*ls)%1.4)-.2)*(maxW+bw*2)-maxW/2-bw;ctx.globalAlpha=1;ctx.globalCompositeOperation='source-atop';
  const g=ctx.createLinearGradient(pos-bw,0,pos+bw,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(-maxW,-bh,maxW*2,bh*2)}
 ctx.restore()}

/* ================= Formes ================= */
function shapePath(ctx,kind,w,h,r){const x=-w/2,y=-h/2;ctx.beginPath();
 switch(kind){
  case 'rect':ctx.rect(x,y,w,h);break;
  case 'circle':case 'ring':ctx.ellipse(0,0,w/2,h/2,0,0,PI*2);break;
  case 'triangle':ctx.moveTo(0,y);ctx.lineTo(w/2,h/2);ctx.lineTo(x,h/2);ctx.closePath();break;
  case 'star':for(let i=0;i<10;i++){const a=-PI/2+i*PI/5,k=i%2?.45:1;ctx.lineTo(Math.cos(a)*w/2*k,Math.sin(a)*h/2*k+h*.04)}ctx.closePath();break;
  case 'heart':ctx.moveTo(0,y+h*.28);ctx.bezierCurveTo(0,y,x,y,x,y+h*.32);ctx.bezierCurveTo(x,y+h*.62,0,y+h*.8,0,y+h);ctx.bezierCurveTo(0,y+h*.8,-x,y+h*.62,-x,y+h*.32);ctx.bezierCurveTo(-x,y,0,y,0,y+h*.28);ctx.closePath();break;
  case 'hexagon':for(let i=0;i<6;i++){const a=PI/6+i*PI/3;ctx.lineTo(Math.cos(a)*w/2,Math.sin(a)*h/2)}ctx.closePath();break;
  case 'diamond':ctx.moveTo(0,y);ctx.lineTo(w/2,0);ctx.lineTo(0,h/2);ctx.lineTo(x,0);ctx.closePath();break;
  case 'arrow':{const sh=h*.38,hx=w*.58;ctx.moveTo(x,-sh/2);ctx.lineTo(x+hx,-sh/2);ctx.lineTo(x+hx,y);ctx.lineTo(w/2,0);ctx.lineTo(x+hx,h/2);ctx.lineTo(x+hx,sh/2);ctx.lineTo(x,sh/2);ctx.closePath();break}
  case 'bubble':{const bh=h*.8;ctx.roundRect(x,y,w,bh,Math.min(r,bh/2));ctx.moveTo(x+w*.2,y+bh-2);ctx.lineTo(x+w*.14,h/2);ctx.lineTo(x+w*.36,y+bh-2);ctx.closePath();break}
  case 'badge':ctx.roundRect(x,y,w,h,h/2);break;
  case 'blackBar':ctx.rect(x,y,w,h);break;
  default:ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2))}}
function drawShape(ctx,c,lt){const p=c.p,u=U(),W=S.W,H=S.H;const st=animState(c,lt);
 const w=p.w*u,h=p.h*u,cx=p.x*W+st.x,cy=p.y*H+st.y,rot=p.rot*PI/180+st.r,sc=p.scale*st.s;
 if(p.shape==='blurBox'||p.shape==='pixelBox'){const src=ctx===LX?MC:ctx.canvas;TX.save();TX.setTransform(1,0,0,1,0,0);TX.globalCompositeOperation='source-over';TX.filter='none';TX.globalAlpha=1;TX.clearRect(0,0,W,H);TX.drawImage(src,0,0,W,H);TX.restore();
  ctx.save();ctx.globalAlpha=clamp(p.opacity*st.a);ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(sc*st.sx,sc*st.sy);shapePath(ctx,'roundrect',w,h,p.radius*u);ctx.clip();ctx.setTransform(1,0,0,1,0,0);
  const A=(p.censor??60)/100;
  if(p.shape==='blurBox'){ctx.filter=`blur(${(4+A*36)*u}px)`;ctx.drawImage(TC,0,0);ctx.filter='none'}
  else{const sz=Math.max(2,Math.round((4+A*40)*u));const pw=Math.ceil(W/sz),ph=Math.ceil(H/sz);if(PC.width!==pw||PC.height!==ph){PC.width=pw;PC.height=ph}PX.clearRect(0,0,pw,ph);PX.drawImage(TC,0,0,pw,ph);ctx.imageSmoothingEnabled=false;ctx.drawImage(PC,0,0,pw,ph,0,0,pw*sz,ph*sz);ctx.imageSmoothingEnabled=true}
  ctx.restore();S.bounds[c.id]={cx,cy,w:w*sc+10*u,h:h*sc+10*u,r:rot};return}
 ctx.save();ctx.globalAlpha=clamp(p.opacity*st.a);{const f=[];if(st.blur>.2)f.push(`blur(${st.blur*u}px)`);if(st.hue)f.push(`hue-rotate(${st.hue}deg)`);if(f.length)ctx.filter=f.join(' ')}
 ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(sc*st.sx*(p.flipH?-1:1),sc*st.sy*(p.flipV?-1:1));wipeClip(ctx,st,w+40*u,h+40*u);
 let fs=hexA(p.fill,p.fillAlpha/100);if(p.fillGrad){const g=ctx.createLinearGradient(-w/2,-h/2,w/2,h/2);g.addColorStop(0,hexA(p.fill,p.fillAlpha/100));g.addColorStop(1,hexA(p.fill2,p.fillAlpha/100));fs=g}
 if(p.dropShadow){ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=p.dropShadow*u;ctx.shadowOffsetY=p.dropShadow*u*.35}
 const k=p.shape,r=p.radius*u;
 if(k==='cross'||k==='check'){ctx.strokeStyle=fs;ctx.lineWidth=Math.min(w,h)*.18;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
  if(k==='cross'){ctx.moveTo(-w*.38,-h*.38);ctx.lineTo(w*.38,h*.38);ctx.moveTo(w*.38,-h*.38);ctx.lineTo(-w*.38,h*.38)}else{ctx.moveTo(-w*.4,0);ctx.lineTo(-w*.1,h*.32);ctx.lineTo(w*.42,-h*.36)}ctx.stroke()}
 else if(k==='frame'||k==='ring'){shapePath(ctx,k==='frame'?'roundrect':'circle',w,h,r);ctx.strokeStyle=fs;ctx.lineWidth=Math.max(1,p.strokeW*u);ctx.stroke()}
 else if(k==='progress'){ctx.fillStyle='rgba(255,255,255,.22)';shapePath(ctx,'roundrect',w,h,r);ctx.fill();const q=clamp(lt/Math.max(.01,c.dur));ctx.save();ctx.beginPath();ctx.rect(-w/2,-h/2,w*q,h);ctx.clip();ctx.fillStyle=fs;shapePath(ctx,'roundrect',w,h,r);ctx.fill();ctx.restore()}
 else if(k==='highlight'){ctx.transform(1,0,-.12,1,0,0);ctx.fillStyle=fs;shapePath(ctx,'roundrect',w,h,h*.2);ctx.fill()}
 else{shapePath(ctx,k,w,h,r);ctx.fillStyle=fs;ctx.fill();ctx.shadowColor='transparent';if(p.strokeW>0){ctx.strokeStyle=p.strokeColor;ctx.lineWidth=p.strokeW*u;ctx.stroke()}}
 ctx.restore();S.bounds[c.id]={cx,cy,w:w*sc+10*u,h:h*sc+10*u,r:rot}}

/* ================= Rendu média ================= */
function filterStr(p,extra){const a=[];if(p.bright!==100)a.push(`brightness(${p.bright}%)`);if(p.contrast!==100)a.push(`contrast(${p.contrast}%)`);if(p.sat!==100)a.push(`saturate(${p.sat}%)`);
 if(p.hue)a.push(`hue-rotate(${p.hue}deg)`);if(p.gray)a.push(`grayscale(${p.gray}%)`);if(p.sepia)a.push(`sepia(${p.sepia}%)`);if(p.invert)a.push(`invert(${p.invert}%)`);
 const b=(p.blur||0)*U()*4+(extra||0);if(b>.1)a.push(`blur(${b}px)`);return a.length?a.join(' '):'none'}
function adjOverlays(ctx,p,x,y,w,h,src,sx,sy,sw,sh){
 if(p.temp){ctx.globalCompositeOperation='soft-light';ctx.fillStyle=p.temp>0?`rgba(255,130,0,${p.temp/100})`:`rgba(0,110,255,${-p.temp/100})`;ctx.fillRect(x,y,w,h)}
 if(p.tint){ctx.globalCompositeOperation='soft-light';ctx.fillStyle=p.tint>0?`rgba(255,0,200,${p.tint/100})`:`rgba(0,255,80,${-p.tint/100})`;ctx.fillRect(x,y,w,h)}
 if(p.fade){ctx.globalCompositeOperation='lighten';const v=Math.round(p.fade*.9);ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(x,y,w,h)}
 if(p.vignette){ctx.globalCompositeOperation='source-over';const g=ctx.createRadialGradient(x+w/2,y+h/2,Math.min(w,h)*.3,x+w/2,y+h/2,Math.hypot(w,h)/2);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${p.vignette/100})`);ctx.fillStyle=g;ctx.fillRect(x,y,w,h)}
 ctx.globalCompositeOperation='source-over'}
function sharpen(ctx,cv,k,r){if(k<=0)return;const W=S.W,H=S.H;
 TX.save();TX.setTransform(1,0,0,1,0,0);TX.globalCompositeOperation='source-over';TX.globalAlpha=1;TX.filter='none';TX.clearRect(0,0,W,H);TX.drawImage(cv,0,0);TX.restore();
 CX.save();CX.setTransform(1,0,0,1,0,0);CX.globalCompositeOperation='source-over';CX.filter='none';CX.globalAlpha=1;CX.clearRect(0,0,W,H);CX.drawImage(TC,0,0);CX.globalAlpha=.5;CX.filter=`blur(${r}px) invert(100%)`;CX.drawImage(TC,0,0);CX.restore();
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='overlay';ctx.filter='none';let left=k;while(left>0){ctx.globalAlpha=Math.min(1,left);ctx.drawImage(CC,0,0);left-=1}ctx.restore()}
/* Rendu neuronal (style DLSS 5) : approximation 2D du « 3D-Guided Neural Rendering »
   - Structure : micro-détails et micro-ombres (contraste local à 3 échelles)
   - Lumière et ton : diffusion de la lumière (halo des hautes lumières), ombres plus denses, couleurs plus riches
   - Passes : le traitement est réappliqué N fois */
let QC2,QX2;
function neural(ctx,cv,p){const mix=(p.n5||0)/100;if(mix<=0)return;const u=U(),W=S.W,H=S.H;const n=clamp(Math.round(p.n5pass||1),1,8),st=(p.n5struct??60)/100,tn=(p.n5tone??50)/100;
 if(!QC2){[QC2,QX2]=mk()}const qw=Math.max(2,W>>2),qh=Math.max(2,H>>2);if(QC2.width!==qw||QC2.height!==qh){QC2.width=qw;QC2.height=qh}
 for(let i=0;i<n;i++){const k=mix*Math.pow(.55,i);// chaque passe affine un peu moins que la précédente : pas de saturation
  if(st>0){sharpen(ctx,cv,st*1.05*k,.9*u);sharpen(ctx,cv,st*.7*k,4*u);sharpen(ctx,cv,st*.4*k,18*u)}
  if(tn>0){// diffusion : les zones lumineuses rayonnent (peau, feuillage, ciel)
   QX2.save();QX2.setTransform(1,0,0,1,0,0);QX2.globalCompositeOperation='copy';QX2.filter=`brightness(.78) contrast(3.2) saturate(1.25) blur(${Math.max(1,3*u)}px)`;QX2.drawImage(cv,0,0,qw,qh);QX2.restore();
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingQuality='high';ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.min(1,.22*tn*k);ctx.drawImage(QC2,0,0,W,H);
   // profondeur : lumière douce qui renforce volumes et ombres
   QX2.save();QX2.globalCompositeOperation='copy';QX2.filter=`blur(${Math.max(1,6*u)}px) saturate(1.2)`;QX2.drawImage(cv,0,0,qw,qh);QX2.restore();
   ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=Math.min(1,.5*tn*k);ctx.drawImage(QC2,0,0,W,H);ctx.restore()}}
 if(tn>0){TX.save();TX.setTransform(1,0,0,1,0,0);TX.globalCompositeOperation='copy';TX.filter='none';TX.drawImage(cv,0,0);TX.restore();
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='copy';ctx.filter=`contrast(${1+.07*tn*mix}) saturate(${1+.12*tn*mix}) brightness(${1-.03*tn*mix})`;ctx.drawImage(TC,0,0);ctx.restore()}}
function enhance(ctx,cv,p){const u=U();if(p.n5>0)neural(ctx,cv,p);if(p.ai>0){sharpen(ctx,cv,p.ai/100*1.4,1.1*u);sharpen(ctx,cv,p.ai/100*.55,7*u)}if(p.sharp>0)sharpen(ctx,cv,p.sharp/100*1.2,1.5*u)}
function motionState(p,lt,dur,st){if(!p.motion||p.motion==='none')return;const q=clamp(lt/Math.max(.01,dur)),a=(p.motionAmt??50)/100,W=S.W,H=S.H;
 switch(p.motion){case 'zoomIn':st.s*=1+.3*a*q;break;case 'zoomOut':st.s*=1+.3*a*(1-q);break;
  case 'panL':st.s*=1+.18*a;st.x+=(.5-q)*W*.14*a;break;case 'panR':st.s*=1+.18*a;st.x+=(q-.5)*W*.14*a;break;
  case 'panU':st.s*=1+.18*a;st.y+=(.5-q)*H*.14*a;break;case 'panD':st.s*=1+.18*a;st.y+=(q-.5)*H*.14*a;break;
  case 'kenburns':st.s*=1+.22*a*q;st.x+=(q-.5)*W*.06*a;st.y+=(q-.5)*H*.05*a;break}}
function chromaKey(ctx,b,p){const W=S.W,H=S.H;const R=Math.hypot(b.w,b.h)/2;const x0=Math.max(0,Math.floor(b.cx-R)),y0=Math.max(0,Math.floor(b.cy-R)),x1=Math.min(W,Math.ceil(b.cx+R)),y1=Math.min(H,Math.ceil(b.cy+R));
 const w=x1-x0,h=y1-y0;if(w<=0||h<=0)return;let d;try{d=ctx.getImageData(x0,y0,w,h)}catch(e){return}const a=d.data;
 const k=parseInt(p.chromaColor.slice(1),16),kr=k>>16&255,kg=k>>8&255,kb=k&255;const kY=.299*kr+.587*kg+.114*kb,kCb=kb-kY,kCr=kr-kY;
 const sim=p.chromaSim/100*180,sm=Math.max(1,p.chromaSmooth/100*180);const green=kg>kr&&kg>kb,blue=kb>kr&&kb>kg;
 for(let i=0;i<a.length;i+=4){if(!a[i+3])continue;const r=a[i],g=a[i+1],bl=a[i+2];const Y=.299*r+.587*g+.114*bl;const dc=Math.hypot(bl-Y-kCb,r-Y-kCr);
  if(dc<sim)a[i+3]=0;else if(dc<sim+sm){a[i+3]=a[i+3]*(dc-sim)/sm;if(green)a[i+1]=Math.min(g,Math.max(r,bl));else if(blue)a[i+2]=Math.min(bl,Math.max(r,g))}
  else if(green&&g>r&&g>bl)a[i+1]=Math.min(g,(r+bl)/2+ (g-(r+bl)/2)*.5)}
 ctx.putImageData(d,x0,y0)}
function drawVisual(ctx,c,lt){const el=getEl(c);if(!el)return;let iw,ih;
 if(c.type==='video'){// pendant une recherche (readyState 1) la vidéo garde sa dernière image : on la dessine au lieu d'un écran noir
  if(!el.videoWidth||(el.readyState<2&&!el._shown))return;el._shown=true;iw=el.videoWidth;ih=el.videoHeight}else{if(!el.complete||!el.naturalWidth)return;iw=el.naturalWidth;ih=el.naturalHeight}
 const p=c.p,W=S.W,H=S.H,u=U();const st=animState(c,lt);motionState(p,lt,c.dur,st);
 const sx=iw*(p.cropL||0)/100,sy=ih*(p.cropT||0)/100,sw=Math.max(1,iw*(1-((p.cropL||0)+(p.cropR||0))/100)),sh=Math.max(1,ih*(1-((p.cropT||0)+(p.cropB||0))/100));
 let dw,dh;if(p.fit==='stretch'){dw=W;dh=H}else{const b=p.fit==='cover'?Math.max(W/sw,H/sh):Math.min(W/sw,H/sh);dw=sw*b;dh=sh*b}
 const sc=p.scale*st.s,cx=p.x*W+st.x,cy=p.y*H+st.y,rot=p.rot*PI/180+st.r;const alpha=clamp(p.opacity*st.a);
 if(p.bgBlur){const b=Math.max(W/iw,H/ih)*1.15;ctx.save();ctx.globalAlpha=alpha;ctx.filter=`blur(${28*u}px) brightness(.7)`;ctx.drawImage(el,(W-iw*b)/2,(H-ih*b)/2,iw*b,ih*b);ctx.restore()}
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(sc*st.sx*(p.flipH?-1:1),sc*st.sy*(p.flipV?-1:1));
 wipeClip(ctx,st,dw,dh);
 const mask=p.mask&&p.mask!=='none';const mkPath=()=>{if(p.mask==='rounded')shapePath(ctx,'roundrect',dw,dh,p.maskRadius*u/Math.max(.05,sc));else{const m=Math.min(dw,dh);shapePath(ctx,p.mask,p.mask==='circle'?m:m,p.mask==='circle'?m:m*(p.mask==='heart'?.92:1),0)}};
 if(p.dropShadow){ctx.save();ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=p.dropShadow*u*sc;ctx.shadowOffsetY=p.dropShadow*u*.4;ctx.fillStyle='#000';if(mask)mkPath();else{ctx.beginPath();ctx.rect(-dw/2,-dh/2,dw,dh)}ctx.fill();ctx.restore()}
 if(mask){ctx.save();mkPath();ctx.clip()}
 {let f=filterStr(p,st.blur*u);if(st.hue)f=(f==='none'?'':f+' ')+`hue-rotate(${st.hue}deg)`;ctx.filter=f}ctx.drawImage(el,sx,sy,sw,sh,-dw/2,-dh/2,dw,dh);ctx.filter='none';
 adjOverlays(ctx,p,-dw/2,-dh/2,dw,dh,el,sx,sy,sw,sh);
 if(mask)ctx.restore();
 if(p.border>0){ctx.globalAlpha=alpha;ctx.strokeStyle=p.borderColor;ctx.lineWidth=p.border*u/Math.max(.05,sc);if(mask)mkPath();else{ctx.beginPath();ctx.rect(-dw/2,-dh/2,dw,dh)}ctx.stroke()}
 ctx.restore();S.bounds[c.id]={cx,cy,w:dw*sc,h:dh*sc,r:rot};
 if(p.chroma&&ctx===LX)chromaKey(ctx,S.bounds[c.id],p)}

/* ================= Effets ================= */
function chan(col){const W=S.W,H=S.H;CX.globalCompositeOperation='source-over';CX.filter='none';CX.clearRect(0,0,W,H);CX.drawImage(TC,0,0);CX.globalCompositeOperation='multiply';CX.fillStyle=col;CX.fillRect(0,0,W,H);CX.globalCompositeOperation='destination-in';CX.drawImage(TC,0,0);CX.globalCompositeOperation='source-over'}
function rgbSplit(ctx,off,vy){vy=vy||0;chan('#ff0000');ctx.drawImage(CC,-off,-vy);ctx.globalCompositeOperation='lighter';chan('#00ff00');ctx.drawImage(CC,0,0);chan('#0000ff');ctx.drawImage(CC,off,vy);ctx.globalCompositeOperation='source-over'}
function edges(blurPx){const W=S.W,H=S.H;CX.globalCompositeOperation='source-over';CX.filter='none';CX.clearRect(0,0,W,H);CX.drawImage(TC,0,0);CX.globalCompositeOperation='difference';CX.filter=`blur(${blurPx}px)`;CX.drawImage(TC,0,0);CX.filter='none';CX.globalCompositeOperation='source-over'}
function particles(ctx,kind,a,t){const W=S.W,H=S.H,u=U();
 const base={smoke:[6,10],money:[12,30],leaves:[14,36],bokeh:[14,30],rain:[120,260],fireflies:[20,50],bubbles:[12,30],petals:[20,50],dust:[60,140],sparkles:[25,60],fireworks:[0,0]}[kind]||[50,150];
 const n=Math.round(base[0]+base[1]*a);ctx.save();
 if(kind==='fireworks'){ctx.globalCompositeOperation='lighter';for(let b=0;b<4;b++){const T=t+b*.37,cyc=Math.floor(T),ph=T-cyc;const seed=cyc*7+b*13;if(rnd(seed+9)>.55+a*.4)continue;
   const ox=(.15+rnd(seed)*.7)*W,oy=(.15+rnd(seed+1)*.4)*H,hue=rnd(seed+2)*360,np=40+Math.round(a*50);
   for(let i=0;i<np;i++){const ang=i/np*PI*2+rnd(seed+i)*.2,sp=(.6+rnd(seed+i*3)*.4)*Math.min(W,H)*.22;const d=E.out(ph)*sp;const x=ox+Math.cos(ang)*d,y=oy+Math.sin(ang)*d+ph*ph*60*u;
    ctx.globalAlpha=(1-ph)*.9;ctx.fillStyle=`hsl(${hue+rnd(i)*40},100%,${60+rnd(i+1)*20}%)`;ctx.beginPath();ctx.arc(x,y,2.6*u*(1.4-ph),0,PI*2);ctx.fill()}}ctx.restore();return}
 for(let i=0;i<n;i++){const r1=rnd(i+.1),r2=rnd(i+.2),r3=rnd(i+.3),r4=rnd(i+.4);
  switch(kind){
   case 'snow':{const y=((r2+t*(.04+r3*.1))%1.05)*H*1.05-10;const x=r1*W+Math.sin(t*1.3+i)*22*u;ctx.globalAlpha=.5+r4*.5;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,(1.5+r3*4)*u*1.6,0,PI*2);ctx.fill();break}
   case 'rain':{const y=((r2+t*(.9+r3*.8))%1.1)*H*1.1-30*u;const x=r1*W+y*.08;ctx.globalAlpha=.25+r4*.4;ctx.strokeStyle='#cfe8ff';ctx.lineWidth=1.6*u;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4*u,y+(25+r3*25)*u);ctx.stroke();break}
   case 'bokeh':{ctx.globalCompositeOperation='screen';const x=((r1+t*.015*(r3-.5))%1+1)%1*W,y=((r2-t*.02*(.5+r4))%1+1)%1*H;const R=(25+r3*70)*u;const g=ctx.createRadialGradient(x,y,0,x,y,R);const col=`hsla(${r4*360},85%,65%,`;g.addColorStop(0,col+(.55*a+.1)+')');g.addColorStop(.7,col+(.25*a)+')');g.addColorStop(1,col+'0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,R,0,PI*2);ctx.fill();break}
   case 'confetti':{const y=((r2+t*(.12+r3*.15))%1.1)*H*1.1-20;const x=r1*W+Math.sin(t*2+i)*30*u;ctx.save();ctx.translate(x,y);ctx.rotate(t*(2+r4*5)+i);ctx.scale(1,Math.cos(t*4+i));ctx.fillStyle=`hsl(${r4*360},90%,60%)`;ctx.fillRect(-6*u,-3.5*u,12*u*(1+r3),7*u);ctx.restore();break}
   case 'hearts':{const y=H-((r2+t*(.06+r3*.08))%1.1)*H*1.1+20;const x=r1*W+Math.sin(t*1.5+i)*25*u;ctx.globalAlpha=.6+r4*.4;ctx.fillStyle=`hsl(${330+r3*30},90%,${60+r4*15}%)`;ctx.save();ctx.translate(x,y);const s=(16+r3*26)*u;shapePath(ctx,'heart',s,s*.9,0);ctx.fill();ctx.restore();break}
   case 'stars':{const x=r1*W,y=r2*H;const tw=.5+.5*Math.sin(t*(2+r3*4)+i*3);ctx.globalAlpha=tw*(.4+.6*a);ctx.fillStyle='#fff8d6';ctx.save();ctx.translate(x,y);ctx.rotate(PI/4);const s=(3+r4*7)*u*(.6+tw*.6);ctx.fillRect(-s/6,-s,s/3,s*2);ctx.fillRect(-s,-s/6,s*2,s/3);ctx.restore();break}
   case 'fireflies':{ctx.globalCompositeOperation='screen';const x=(r1+Math.sin(t*.3*(1+r3)+i)*.06)*W,y=(r2+Math.cos(t*.25*(1+r4)+i*2)*.06)*H;const al=(.4+.6*Math.sin(t*(1.5+r3*2)+i*5))*.9;if(al<=0)break;const R=(6+r3*8)*u;const g=ctx.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,`rgba(230,255,140,${al})`);g.addColorStop(1,'rgba(180,255,80,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,R,0,PI*2);ctx.fill();break}
   case 'bubbles':{const y=H-((r2+t*(.05+r3*.06))%1.15)*H*1.15+40*u;const x=r1*W+Math.sin(t*1.2+i)*30*u;const R=(10+r3*30)*u;ctx.globalAlpha=.7;ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=1.5*u;ctx.beginPath();ctx.arc(x,y,R,0,PI*2);ctx.stroke();ctx.fillStyle=`hsla(${200+r4*120},90%,80%,.12)`;ctx.fill();ctx.fillStyle='rgba(255,255,255,.8)';ctx.beginPath();ctx.arc(x-R*.35,y-R*.35,R*.18,0,PI*2);ctx.fill();break}
   case 'petals':{const y=((r2+t*(.05+r3*.06))%1.1)*H*1.1-20;const x=r1*W+Math.sin(t*1.1+i)*50*u+t*20*u*(r4-.3);ctx.save();ctx.translate(((x%W)+W)%W,y);ctx.rotate(t*(1+r4*2)+i);ctx.scale(1,.55+.45*Math.cos(t*3+i));ctx.globalAlpha=.85;ctx.fillStyle=`hsl(${340+r3*20},80%,${80+r4*10}%)`;ctx.beginPath();ctx.ellipse(0,0,9*u*(1+r3),5*u*(1+r3),0,0,PI*2);ctx.fill();ctx.restore();break}
   case 'dust':{ctx.globalCompositeOperation='screen';const x=((r1+t*.01*(r3-.5))%1+1)%1*W,y=((r2-t*.008*(r4+.2))%1+1)%1*H;ctx.globalAlpha=(.25+.5*Math.abs(Math.sin(t*.8+i)))*(.5+a*.5);ctx.fillStyle='#fff6dc';ctx.beginPath();ctx.arc(x,y,(.8+r3*2.2)*u,0,PI*2);ctx.fill();break}
   case 'leaves':{const y=((r2+t*(.06+r3*.07))%1.1)*H*1.1-20;const x=((r1*W+Math.sin(t*1.2+i)*60*u+t*25*u*(r4-.2))%W+W)%W;ctx.save();ctx.translate(x,y);ctx.rotate(t*(1+r4*2)+i);ctx.scale(1,.5+.5*Math.cos(t*2.5+i));
    ctx.fillStyle=`hsl(${15+r3*35},85%,${42+r4*15}%)`;ctx.beginPath();ctx.ellipse(0,0,14*u*(1+r3*.6),7*u*(1+r3*.6),0,0,PI*2);ctx.fill();ctx.strokeStyle='rgba(60,20,0,.5)';ctx.lineWidth=1.2*u;ctx.beginPath();ctx.moveTo(-14*u,0);ctx.lineTo(14*u,0);ctx.stroke();ctx.restore();break}
   case 'money':{const y=((r2+t*(.08+r3*.08))%1.15)*H*1.15-40*u;const x=r1*W+Math.sin(t*1.4+i)*40*u;ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*2+i)*.6);ctx.scale(Math.cos(t*3+i*2),1);
    ctx.fillStyle='#4f9d5d';ctx.fillRect(-26*u,-12*u,52*u,24*u);ctx.strokeStyle='#d7f5c9';ctx.lineWidth=1.5*u;ctx.strokeRect(-23*u,-9*u,46*u,18*u);ctx.fillStyle='#d7f5c9';ctx.beginPath();ctx.arc(0,0,6*u,0,PI*2);ctx.fill();ctx.restore();break}
   case 'smoke':{ctx.globalCompositeOperation='screen';const x=((r1+t*.02*(r3+.2))%1.3-.15)*W,y=H*(.35+r2*.6)+Math.sin(t*.5+i)*20*u;const R=(120+r3*180)*u;const g=ctx.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,`rgba(220,225,235,${.1+.12*a})`);g.addColorStop(1,'rgba(220,225,235,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,R,0,PI*2);ctx.fill();break}
   case 'sparkles':{const life=(t*(.6+r3*.6)+r4)%1;const cyc=Math.floor(t*(.6+r3*.6)+r4);const x=rnd(i*3+cyc)*W,y=rnd(i*5+cyc)*H;const s=Math.sin(life*PI)*(8+r1*14)*u;ctx.globalCompositeOperation='screen';ctx.fillStyle=r2>.5?'#fff':'#ffe08a';ctx.save();ctx.translate(x,y);ctx.rotate(life*2);ctx.beginPath();for(let k=0;k<8;k++){const ang=k*PI/4,rr=k%2?s*.22:s;ctx.lineTo(Math.cos(ang)*rr,Math.sin(ang)*rr)}ctx.closePath();ctx.fill();ctx.restore();break}
  }}
 ctx.restore()}
function applyFx(ctx,cv,type,a,t,lt,dur,layer){const W=S.W,H=S.H,u=U();if(!type||type==='none')return;
 const q=dur>0?clamp(lt/dur):0,bump=Math.sin(PI*q);
 const copy=()=>{TX.globalCompositeOperation='source-over';TX.filter='none';TX.globalAlpha=1;TX.clearRect(0,0,W,H);TX.drawImage(cv,0,0)};
 const redraw=fn=>{copy();ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.filter='none';ctx.clearRect(0,0,W,H);if(!layer){ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)}fn();ctx.restore()};
 const xf=(s,dx,dy,r)=>{ctx.translate(W/2+dx,H/2+dy);ctx.rotate(r||0);ctx.scale(s,s);ctx.drawImage(TC,-W/2,-H/2)};
 const ov=mode=>{ctx.globalCompositeOperation=layer?'source-atop':(mode||'source-over')};
 const over=(fn,mode)=>{ctx.save();ov(mode);fn();ctx.restore()};
 const filt=f=>redraw(()=>{ctx.filter=f;ctx.drawImage(TC,0,0)});
 const half=lt<dur/2,p1=clamp(lt/(dur/2)),p2=clamp((lt-dur/2)/(dur/2));
 switch(type){
  /* Mouvement */
  case 'shake':redraw(()=>xf(1+a*.1,(noise(t*18)-.5)*a*70*u,(noise(t*18+99)-.5)*a*70*u,(noise(t*9+40)-.5)*a*.06));break;
  case 'handheld':redraw(()=>xf(1.05+a*.04,(noise(t*1.3)-.5)*34*u*a,(noise(t*1.1+20)-.5)*26*u*a,(noise(t*.9+40)-.5)*.035*a));break;
  case 'zoomPulse':{const k=Math.exp(-((lt*2)%1)*6);redraw(()=>xf(1+a*.16*k,0,0));break}
  case 'beat':{const k=Math.exp(-((lt*2)%1)*9);redraw(()=>xf(1+a*.12*k,0,0));over(()=>{ctx.fillStyle=`rgba(255,255,255,${k*.18*a})`;ctx.fillRect(0,0,W,H)},'screen');break}
  case 'zoomIn':redraw(()=>xf(1+a*.4*E.inout(q),0,0));break;
  case 'zoomOutFx':redraw(()=>xf(1+a*.4*(1-E.inout(q)),0,0));break;
  case 'punchIn':redraw(()=>xf(1+a*.35*E.out(clamp(lt/.22)),0,0));break;
  case 'panFx':redraw(()=>xf(1.16,(q-.5)*W*.13*a,0));break;
  case 'sway':redraw(()=>xf(1.08+a*.06,Math.sin(lt*1.5)*a*24*u,0,Math.sin(lt*2)*a*.05));break;
  case 'spinFx':redraw(()=>xf(1+a*.5,0,0,lt*a*1.5));break;
  case 'bounceFx':redraw(()=>xf(1.08,0,-Math.abs(Math.sin(lt*PI*2))*34*u*a+17*u*a));break;
  case 'dolly':{const s=1+a*.35*E.inout(q);redraw(()=>{ctx.save();ctx.filter=`blur(${7*u*a}px)`;xf(s*1.04,0,0);ctx.restore();ctx.save();ctx.beginPath();ctx.ellipse(W/2,H/2,W*.36,H*.36,0,0,PI*2);ctx.clip();xf(s,0,0);ctx.restore()});break}
  case 'wave':redraw(()=>{const sh=Math.max(2,Math.round(3*u));for(let y=0;y<H;y+=sh){const dx=Math.sin(y/u*.015+t*4)*a*28*u;ctx.drawImage(TC,0,y,W,sh,dx,y,W,sh)}});break;
  case 'heatwave':redraw(()=>{const sw=Math.max(2,Math.round(3*u));for(let x=0;x<W;x+=sw){const dy=Math.sin(x/u*.02+t*5)*a*10*u+Math.sin(x/u*.007-t*2)*a*6*u;ctx.drawImage(TC,x,0,sw,H,x,dy,sw,H)}});break;
  case 'rgbShake':{const k=Math.exp(-((lt*2)%1)*5);redraw(()=>{ctx.translate((noise(t*20)-.5)*40*u*a*k,(noise(t*20+5)-.5)*40*u*a*k);rgbSplit(ctx,(4+24*k)*u*a)});break}
  case 'zoomBlurFx':redraw(()=>{ctx.drawImage(TC,0,0);for(let i=1;i<=6;i++){const s=1+i*.025*a;ctx.save();ctx.globalAlpha=.18;ctx.translate(W/2,H/2);ctx.scale(s,s);ctx.drawImage(TC,-W/2,-H/2);ctx.restore()}});break;
  case 'zoomBlurTrans':redraw(()=>{const k=bump*a;ctx.drawImage(TC,0,0);for(let i=1;i<=8;i++){const s=1+i*.06*k;ctx.save();ctx.globalAlpha=.16+.1*k;ctx.translate(W/2,H/2);ctx.scale(s,s);ctx.drawImage(TC,-W/2,-H/2);ctx.restore()}});break;
  case 'flipTrans':redraw(()=>{const sx=Math.cos(q*PI);ctx.translate(W/2,H/2);ctx.scale(Math.max(.02,Math.abs(sx))*(1-bump*.15*a),1-bump*.15*a);ctx.filter=`brightness(${100-bump*40}%)`;ctx.drawImage(TC,-W/2,-H/2)});break;
  case 'rollTrans':{const off=half?-E.inout(p1):1-E.inout(p2);redraw(()=>{ctx.filter=`blur(${bump*12*u*a}px)`;ctx.drawImage(TC,0,off*H);ctx.drawImage(TC,0,off*H+(off<0?H:-H))});break}
  case 'bounceTrans':{const s=half?1-E.inout(p1)*.55*a:.45+.55*E.elastic(p2)*a+(1-a)*.55;redraw(()=>xf(Math.max(.05,s),0,0))}break;
  case 'heartIris':over(()=>{const R=(1-clamp(bump*1.15))*Math.max(W,H)*1.5;ctx.fillStyle='#000';ctx.beginPath();ctx.rect(0,0,W,H);ctx.save();ctx.translate(W/2,H/2);if(R>1){const hw=R,hh=R*.9,x=-hw/2,y=-hh/2;ctx.moveTo(0,y+hh*.28);ctx.bezierCurveTo(0,y+hh,0,y,0,y+hh*.28);
   ctx.bezierCurveTo(0,y,-x,y,-x,y+hh*.32);ctx.bezierCurveTo(-x,y+hh*.62,0,y+hh*.8,0,y+hh);ctx.bezierCurveTo(0,y+hh*.8,x,y+hh*.62,x,y+hh*.32);ctx.bezierCurveTo(x,y,0,y,0,y+hh*.28)}ctx.restore();ctx.fill('evenodd')});break;
  case 'diagWipe':over(()=>{const k=half?E.inout(p1):1-E.inout(p2);const L2=(W+H)*1.1;ctx.fillStyle='#000';ctx.beginPath();if(half){ctx.moveTo(0,0);ctx.lineTo(L2*k,0);ctx.lineTo(L2*k-H,H);ctx.lineTo(0,H)}else{ctx.moveTo(W,0);ctx.lineTo(W-L2*k+H,0);ctx.lineTo(W-L2*k,H);ctx.lineTo(W,H)}ctx.closePath();ctx.fill()});break;
  case 'shineFx':over(()=>{const pos=((lt*.5)%1.4-.2)*(W+H);const g=ctx.createLinearGradient(pos-W*.2,0,pos+W*.2,H*.3);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(255,255,255,${.45*a})`);g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)},'screen');break;
  case 'colorStrobe':{const f=Math.floor(t*8);over(()=>{ctx.fillStyle=`hsla(${(f*67)%360},100%,55%,${.38*a})`;ctx.fillRect(0,0,W,H)},'overlay');break}
  case 'lightning':{const seed=Math.floor(t*6);const on=rnd(seed)<.35*a+.1;if(on){const k=1-((t*6)%1);over(()=>{ctx.fillStyle=`rgba(200,220,255,${.35*k})`;ctx.fillRect(0,0,W,H);ctx.strokeStyle=`rgba(240,245,255,${.95*k})`;ctx.lineWidth=3*u;ctx.shadowColor='#9cc3ff';ctx.shadowBlur=20*u;
    ctx.beginPath();let x=rnd(seed+1)*W,y=0;ctx.moveTo(x,y);while(y<H*.85){y+=H*(.04+rnd(seed+y)*.06);x+=(rnd(seed+x)-.5)*W*.08;ctx.lineTo(x,y)}ctx.stroke()},'screen')}break}
  case 'matrix':over(()=>{const fs=Math.round(18*u),cols=Math.ceil(W/fs);ctx.font=`${fs}px "Roboto Mono",monospace`;ctx.fillStyle='rgba(0,0,0,.25)';if(!layer)ctx.fillRect(0,0,W,H);
   for(let i=0;i<cols;i++){if(rnd(i*3.7)>.35+a*.6)continue;const sp=.25+rnd(i)*.5;const head=((t*sp+rnd(i+.5))%1.4)*H;for(let j=0;j<14;j++){const y=head-j*fs;if(y<0||y>H)continue;ctx.fillStyle=j===0?'#d9ffe0':`rgba(40,255,90,${(1-j/14)*.9})`;ctx.fillText(String.fromCharCode(0x30A0+Math.floor(rnd(i*13+j+Math.floor(t*8))*96)),i*fs,y)}}});break;
  case 'nightVision':redraw(()=>{ctx.filter=`grayscale(100%) brightness(${140+a*30}%) contrast(130%)`;ctx.drawImage(TC,0,0);ctx.filter='none';ctx.globalCompositeOperation='multiply';ctx.fillStyle='#3dff6a';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over';
   const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.hypot(W,H)*.52);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.92)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});grainOver(ctx,t,.45);break;
  case 'thermal':redraw(()=>{ctx.filter=`grayscale(100%) contrast(140%) invert(100%) sepia(100%) saturate(${600+a*500}%) hue-rotate(180deg)`;ctx.drawImage(TC,0,0);ctx.filter='none';ctx.globalCompositeOperation='overlay';const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'rgba(80,0,180,.4)');g.addColorStop(1,'rgba(255,120,0,.4)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});break;
  case 'xray':redraw(()=>{ctx.filter='grayscale(100%) invert(100%) contrast(160%) brightness(110%)';ctx.drawImage(TC,0,0);ctx.filter='none';ctx.globalCompositeOperation='multiply';ctx.fillStyle='#9fd8ff';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1-a;ctx.drawImage(TC,0,0)});break;
  case 'halftone':redraw(()=>{ctx.filter='grayscale(100%) contrast(150%)';ctx.drawImage(TC,0,0);ctx.filter='none';ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.4+.5*a;ctx.fillStyle=dotPat(ctx);ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;ctx.globalCompositeOperation='color';ctx.globalAlpha=.6;ctx.drawImage(TC,0,0)});break;
  case 'dreamy':copy();redraw(()=>{ctx.filter=`brightness(108%) saturate(85%) contrast(92%)`;ctx.drawImage(TC,0,0);ctx.filter=`blur(${12*u}px) brightness(125%)`;ctx.globalCompositeOperation='screen';ctx.globalAlpha=.55*a;ctx.drawImage(TC,0,0);ctx.globalAlpha=.18*a;ctx.filter='none';ctx.fillStyle='#ffd6f0';ctx.fillRect(0,0,W,H)});break;
  case 'doorsTrans':over(()=>{const k=half?E.inout(p1):1-E.inout(p2);const w=W/2*k;ctx.fillStyle='#0b0b0f';ctx.fillRect(0,0,w,H);ctx.fillRect(W-w,0,w,H);ctx.fillStyle='rgba(255,255,255,.18)';if(k>.02){ctx.fillRect(w-2*U(),0,2*U(),H);ctx.fillRect(W-w,0,2*U(),H)}});break;
  case 'blindsTrans':over(()=>{const n=10,k=half?E.inout(p1):1-E.inout(p2);ctx.fillStyle='#000';for(let i=0;i<n;i++){const bw=W/n;ctx.fillRect(i*bw,0,bw*k+1,H)}});break;
  case 'swipeColor':over(()=>{const x=(E.inout(q)*2.4-1.2)*W;const g=ctx.createLinearGradient(x,0,x+W,0);g.addColorStop(0,'#2ee6c5');g.addColorStop(.5,'#3b82f6');g.addColorStop(1,'#8b5cf6');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x+W*.15,0);ctx.lineTo(x+W*1.15,0);ctx.lineTo(x+W,H);ctx.lineTo(x,H);ctx.closePath();ctx.fill()});break;
  case 'splitTrans':{const off=(half?E.inout(p1):1-E.inout(p2))*W*a;redraw(()=>{ctx.drawImage(TC,0,0,W,H/2,-off,0,W,H/2);ctx.drawImage(TC,0,H/2,W,H/2,off,H/2,W,H/2)});break}
  case 'crossZoom':{const s=half?1+p1*p1*1.6*a:1+(1-p2)*(1-p2)*1.6*a;redraw(()=>{ctx.filter=`blur(${bump*16*u*a}px) brightness(${100+bump*25}%)`;xf(s,0,0)});break}
  case 'noiseTrans':{const k=clamp(bump*1.3)*a;redraw(()=>{ctx.drawImage(TC,(rnd(Math.floor(t*30))-.5)*k*30*u,0)});over(()=>{ctx.globalAlpha=k*.95;const f=Math.floor(t*30);ctx.translate(-rnd(f)*256,-rnd(f+1)*256);ctx.scale(2,2);ctx.fillStyle=ctx.createPattern(noiseC,'repeat');ctx.fillRect(0,0,W,H)});break}
  case 'diamondWipe':over(()=>{const R=(1-clamp(bump*1.15))*(W+H)*.75;ctx.fillStyle='#000';ctx.beginPath();ctx.rect(0,0,W,H);if(R>1){ctx.moveTo(W/2,H/2-R);ctx.lineTo(W/2+R,H/2);ctx.lineTo(W/2,H/2+R);ctx.lineTo(W/2-R,H/2);ctx.closePath()}ctx.fill('evenodd')});break;
  case 'tvOff':{const k=clamp(bump*1.15);redraw(()=>{ctx.filter=`brightness(${100+k*180}%) contrast(${100+k*60}%)`;ctx.translate(W/2,H/2);ctx.scale(1+k*k*.15-(k>.92?(k-.92)*8:0),Math.max(.004,1-k));ctx.drawImage(TC,-W/2,-H/2)});
   if(k>.9)over(()=>{ctx.fillStyle=`rgba(255,255,255,${(k-.9)*8})`;ctx.fillRect(W*.2,H/2-2*u,W*.6,4*u)});break}
  /* Glitch & rétro */
  case 'glitch':case 'glitchTrans':{const A=type==='glitchTrans'?a*bump:a;if(A<.02)break;const seed=Math.floor(t*14);
   redraw(()=>{if(rnd(seed+9)<.3+A*.6)rgbSplit(ctx,(6+rnd(seed+2)*30)*A*u,(rnd(seed+4)-.5)*8*A*u);else ctx.drawImage(TC,0,0);
    if(rnd(seed)<.35+A*.6){const n=2+Math.floor(rnd(seed+1)*7*A+1);for(let i=0;i<n;i++){const y=rnd(seed*7+i)*H,h=(.015+rnd(seed*3+i)*.12)*H,dx=(rnd(seed*5+i)-.5)*A*200*u;ctx.drawImage(TC,0,y,W,h,dx,y,W,h)}}
    if(rnd(seed+7)<A*.25){ov('difference');ctx.fillStyle=`hsl(${rnd(seed)*360},100%,50%)`;ctx.globalAlpha=.35;ctx.fillRect(0,rnd(seed+3)*H,W,H*.05)}});break}
  case 'rgb':redraw(()=>rgbSplit(ctx,(4+a*28)*u*(.6+.4*Math.sin(t*3))));break;
  case 'rgbTrans':redraw(()=>rgbSplit(ctx,bump*70*u*a,bump*10*u*a));break;
  case 'vhs':redraw(()=>{rgbSplit(ctx,(2+a*7)*u);ov();ctx.globalAlpha=.15+.2*a;ctx.fillStyle=scanPat(ctx);ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    const by=((t*.23)%1)*H*1.3-H*.15,bh=H*.07;ctx.drawImage(TC,0,by,W,bh,(rnd(Math.floor(t*30))-.5)*24*u*a,by,W,bh)});grainOver(ctx,t,.25*a);break;
  case 'scan':over(()=>{ctx.globalAlpha=.2+.4*a;ctx.fillStyle=scanPat(ctx);ctx.fillRect(0,0,W,H);ctx.globalAlpha=rnd(Math.floor(t*20))*.12*a;ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)});break;
  case 'crt':redraw(()=>{ctx.filter=`brightness(${105+(rnd(Math.floor(t*20))-.5)*8}%) saturate(120%)`;rgbSplit(ctx,2.5*u*a);ctx.filter='none';ov();ctx.globalAlpha=.35*a+.15;ctx.fillStyle=scanPat(ctx);ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
    const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.hypot(W,H)*.55);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${.6+.3*a})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});break;
  case 'pixel':case 'pixelTrans':{const A=type==='pixelTrans'?a*bump:a;if(A<.02)break;const sz=Math.max(2,Math.round((2+A*45)*u));const w=Math.ceil(W/sz),h=Math.ceil(H/sz);if(PC.width!==w||PC.height!==h){PC.width=w;PC.height=h}
   redraw(()=>{PX.clearRect(0,0,w,h);PX.drawImage(TC,0,0,w,h);ctx.imageSmoothingEnabled=false;ctx.drawImage(PC,0,0,w,h,0,0,w*sz,h*sz);ctx.imageSmoothingEnabled=true});break}
  case 'grain':grainOver(ctx,t,.2+a*.55,layer?'source-atop':'overlay');break;
  case 'oldfilm':{const f=Math.floor(t*12);redraw(()=>{ctx.filter=`sepia(${60+a*40}%) contrast(110%) brightness(${95+(rnd(f)-.5)*14*a}%)`;xf(1.02,(rnd(f)-.5)*3*u,(rnd(f+5)-.5)*4*u*a)});grainOver(ctx,t,.3+.4*a);
   over(()=>{ctx.strokeStyle='rgba(20,10,0,.5)';ctx.lineWidth=1.5*u;for(let i=0;i<3;i++)if(rnd(f+i)<.5*a){const x=rnd(f*3+i)*W;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+(rnd(f+i+9)-.5)*20*u,H);ctx.stroke()}
    const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.hypot(W,H)/2);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(20,10,0,${.5+.4*a})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});break}
  case 'super8':{const f=Math.floor(t*18);redraw(()=>{ctx.filter=`sepia(30%) saturate(${130+a*20}%) contrast(112%) hue-rotate(-8deg) brightness(${100+(rnd(f)-.5)*10*a}%)`;xf(1.03,(rnd(f+2)-.5)*4*u*a,(rnd(f+3)-.5)*7*u*a)});grainOver(ctx,t,.35*a+.15);
   over(()=>{const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.hypot(W,H)/2);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(30,10,0,${.55*a+.2})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});
   over(()=>{ctx.fillStyle=`rgba(255,140,40,${(.06+.08*noise(t*2))*a})`;ctx.fillRect(0,0,W,H)},'screen');break}
  case 'digital':{const seed=Math.floor(t*10);redraw(()=>{ctx.drawImage(TC,0,0);const n=Math.round(6+24*a);for(let i=0;i<n;i++){if(rnd(seed*3+i)>.6+a*.3)continue;const bw=(.03+rnd(seed+i*7)*.12)*W,bh=(.02+rnd(seed+i*11)*.08)*H,x=rnd(seed+i*13)*W,y=rnd(seed+i*17)*H;
    ctx.drawImage(TC,clamp(x+(rnd(i+seed)-.5)*W*.2,0,W-bw),clamp(y+(rnd(i*2+seed)-.5)*H*.1,0,H-bh),bw,bh,x,y,bw,bh);if(rnd(seed+i*19)<.3){ctx.save();ctx.globalCompositeOperation='difference';ctx.fillStyle=`hsla(${rnd(i)*360},100%,50%,.5)`;ctx.fillRect(x,y,bw,bh);ctx.restore()}}});break}
  case 'camcorder':over(()=>{const m=36*u,fs=Math.round(30*u);ctx.font=`600 ${fs}px "Roboto Mono",monospace`;ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=3*u;
   const L=46*u;for(const [x,y,sx,sy] of [[m,m,1,1],[W-m,m,-1,1],[m,H-m,1,-1],[W-m,H-m,-1,-1]]){ctx.beginPath();ctx.moveTo(x,y+L*sy);ctx.lineTo(x,y);ctx.lineTo(x+L*sx,y);ctx.stroke()}
   if(Math.floor(t*1.6)%2===0){ctx.fillStyle='#ff2d2d';ctx.beginPath();ctx.arc(m*2+8*u,m*2+4*u,11*u,0,PI*2);ctx.fill()}ctx.fillStyle='#fff';ctx.fillText('REC',m*2+28*u,m*2+5*u);
   const tc=fmt(lt).replace('.',':');ctx.textAlign='right';ctx.fillText(tc,W-m*2,H-m*2);ctx.textAlign='left';ctx.fillText('AUTO  ▸ HD',m*2,H-m*2);
   ctx.strokeRect(W-m*2-70*u,m*2-12*u,60*u,26*u);ctx.fillRect(W-m*2-10*u,m*2-5*u,5*u,12*u);ctx.fillRect(W-m*2-66*u,m*2-8*u,38*u,18*u);
   ctx.globalAlpha=.4*a;ctx.beginPath();ctx.moveTo(W/2-18*u,H/2);ctx.lineTo(W/2+18*u,H/2);ctx.moveTo(W/2,H/2-18*u);ctx.lineTo(W/2,H/2+18*u);ctx.stroke()});break;
  /* Lumière */
  case 'vignette':over(()=>{const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.25*(1.2-a*.6),W/2,H/2,Math.hypot(W,H)/2);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${.35+.65*a})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});break;
  case 'darken':over(()=>{ctx.fillStyle=`rgba(0,0,0,${a*.85})`;ctx.fillRect(0,0,W,H)});break;
  case 'flash':{const k=Math.max(0,1-lt/.45);if(k>0)over(()=>{ctx.fillStyle=`rgba(255,255,255,${a*k})`;ctx.fillRect(0,0,W,H)});break}
  case 'strobe':if(Math.floor(t*10)%2===0)over(()=>{ctx.fillStyle=`rgba(255,255,255,${a*.85})`;ctx.fillRect(0,0,W,H)});break;
  case 'leak':over(()=>{const x=W*(.5+.45*Math.sin(t*.6)),y=H*(.3+.3*Math.cos(t*.45));const g=ctx.createRadialGradient(x,y,0,x,y,Math.max(W,H)*.75);g.addColorStop(0,`rgba(255,140,40,${.8*a})`);g.addColorStop(.45,`rgba(255,40,120,${.35*a})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)},'screen');break;
  case 'bloom':copy();over(()=>{ctx.globalAlpha=a*.85;ctx.filter=`blur(${14*u}px) brightness(115%)`;ctx.drawImage(TC,0,0)},'screen');break;
  case 'neonGlow':copy();over(()=>{ctx.globalAlpha=a*.95;ctx.filter=`blur(${10*u}px) saturate(260%) brightness(125%) hue-rotate(${(t*40)%360}deg)`;ctx.drawImage(TC,0,0)},'screen');break;
  case 'rays':over(()=>{const ox=W*(.15+.1*Math.sin(t*.3)),oy=-H*.15;ctx.translate(ox,oy);const n=11;for(let i=0;i<n;i++){const ang=.25+i/n*1.1+Math.sin(t*.4+i)*.03;const wv=.035+rnd(i)*.04;ctx.save();ctx.rotate(ang);
    const L2=Math.hypot(W,H)*1.3;const g=ctx.createLinearGradient(0,0,L2,0);g.addColorStop(0,`rgba(255,240,200,${(.22+.18*Math.sin(t*1.2+i*2))*a})`);g.addColorStop(1,'rgba(255,240,200,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(L2,-L2*wv);ctx.lineTo(L2,L2*wv);ctx.closePath();ctx.fill();ctx.restore()}},'screen');break;
  case 'flare':over(()=>{const sx=W*(.2+.6*(.5+.5*Math.sin(t*.35))),sy=H*.25;const g=ctx.createRadialGradient(sx,sy,0,sx,sy,Math.min(W,H)*.35);g.addColorStop(0,`rgba(255,250,230,${.9*a})`);g.addColorStop(.2,`rgba(255,200,120,${.35*a})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    const dx=W/2-sx,dy=H/2-sy;const cols=['120,200,255','180,120,255','255,180,90','120,255,190','255,120,160'];for(let i=0;i<6;i++){const k=.35+i*.32,R=(18+rnd(i)*60)*u;const x=sx+dx*k*2,y=sy+dy*k*2;const gg=ctx.createRadialGradient(x,y,0,x,y,R);gg.addColorStop(0,`rgba(${cols[i%5]},${.28*a})`);gg.addColorStop(.8,`rgba(${cols[i%5]},${.12*a})`);gg.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gg;ctx.beginPath();ctx.arc(x,y,R,0,PI*2);ctx.fill()}},'screen');break;
  case 'spotlight':over(()=>{const x=W*(.5+.3*Math.sin(t*.7)),y=H*(.5+.2*Math.cos(t*.5));const R=Math.min(W,H)*(.32+.1*(1-a));const g=ctx.createRadialGradient(x,y,R*.6,x,y,R*1.5);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${.55+.4*a})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});break;
  case 'prism':redraw(()=>{rgbSplit(ctx,(3+5*a)*u);ov('overlay');const g=ctx.createLinearGradient(0,0,W,H);for(let i=0;i<=6;i++)g.addColorStop(i/6,`hsla(${(i*60+t*60)%360},100%,60%,${.35*a})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)});break;
  case 'lightTrans':{const k=bump*a;redraw(()=>{ctx.filter=`brightness(${100+k*90}%) blur(${k*6*u}px)`;ctx.drawImage(TC,0,0)});over(()=>{const g=ctx.createRadialGradient(W*.5,H*.4,0,W*.5,H*.4,Math.max(W,H)*.8);g.addColorStop(0,`rgba(255,245,220,${k})`);g.addColorStop(1,`rgba(255,170,80,${k*.4})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)},'screen');break}
  case 'burnTrans':{const k=bump*a;over(()=>{const R=Math.max(W,H)*(.2+k*.9);const g=ctx.createRadialGradient(W*.7,H*.6,0,W*.7,H*.6,R);g.addColorStop(0,`rgba(255,255,220,${k})`);g.addColorStop(.35,`rgba(255,140,20,${k*.9})`);g.addColorStop(.7,`rgba(200,40,0,${k*.6})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)},'screen');grainOver(ctx,t,k*.5);break}
  /* Style */
  case 'bw':filt(`grayscale(${a*100}%) contrast(${100+a*25}%)`);break;
  case 'invertFx':filt(`invert(${a*100}%)`);break;
  case 'chroma':filt(`hue-rotate(${t*200*(.3+a)}deg) saturate(${100+a*80}%)`);break;
  case 'blurFx':filt(`blur(${a*28*u}px)`);break;
  case 'posterize':filt(`saturate(${250+a*300}%) contrast(${150+a*120}%)`);break;
  case 'duotone':redraw(()=>{ctx.filter='grayscale(100%) contrast(125%)';ctx.drawImage(TC,0,0);ctx.filter='none';ctx.globalCompositeOperation='screen';ctx.fillStyle='#2a0f5c';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='multiply';ctx.fillStyle='#ff9ecb';ctx.fillRect(0,0,W,H);
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1-a;ctx.drawImage(TC,0,0)});break;
  case 'tiltshift':copy();{const g=CX;g.globalCompositeOperation='source-over';g.clearRect(0,0,W,H);g.filter=`blur(${(6+10*a)*u}px)`;g.drawImage(TC,0,0);g.filter='none';g.globalCompositeOperation='destination-in';const lg=g.createLinearGradient(0,0,0,H);lg.addColorStop(0,'#000');lg.addColorStop(.32,'rgba(0,0,0,0)');lg.addColorStop(.68,'rgba(0,0,0,0)');lg.addColorStop(1,'#000');g.fillStyle=lg;g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';
   redraw(()=>{ctx.filter='saturate(135%) contrast(108%)';ctx.drawImage(TC,0,0);ctx.filter='none';ctx.drawImage(CC,0,0)})}break;
  case 'comic':redraw(()=>{ctx.filter=`saturate(${170+a*60}%) contrast(${150+a*40}%)`;ctx.drawImage(TC,0,0);ctx.filter='none';ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.25+.3*a;ctx.fillStyle=dotPat(ctx);ctx.fillRect(0,0,W,H)});break;
  case 'neonEdge':copy();edges(2*u);redraw(()=>{ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1-a*.85;ctx.drawImage(TC,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='lighter';ctx.filter=`brightness(700%) saturate(300%) hue-rotate(${(t*60)%360}deg)`;ctx.drawImage(CC,0,0);ctx.filter=`brightness(500%) saturate(300%) blur(${4*u}px) hue-rotate(${(t*60)%360}deg)`;ctx.drawImage(CC,0,0)});break;
  case 'sketch':copy();edges(1.5*u);redraw(()=>{ctx.fillStyle='#f6f1e7';ctx.fillRect(0,0,W,H);ctx.filter='grayscale(100%) invert(100%) contrast(400%) brightness(110%)';ctx.globalCompositeOperation='multiply';ctx.drawImage(CC,0,0);ctx.filter='none';ctx.globalCompositeOperation='multiply';ctx.globalAlpha=1-a;ctx.drawImage(TC,0,0)});break;
  case 'mirror':redraw(()=>{ctx.drawImage(TC,0,0,W/2,H,0,0,W/2,H);ctx.translate(W,0);ctx.scale(-1,1);ctx.drawImage(TC,0,0,W/2,H,0,0,W/2,H)});break;
  case 'mirrorV':redraw(()=>{ctx.drawImage(TC,0,0,W,H/2,0,0,W,H/2);ctx.translate(0,H);ctx.scale(1,-1);ctx.drawImage(TC,0,0,W,H/2,0,0,W,H/2)});break;
  case 'kaleido':redraw(()=>{const w=W/2,h=H/2;for(const [sx,sy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){ctx.save();ctx.translate(W/2,H/2);ctx.scale(sx,sy);ctx.drawImage(TC,W*.25,H*.25,w,h,-w,-h,w,h);ctx.restore()}});break;
  case 'split4':case 'split9':{const n=type==='split4'?2:3;redraw(()=>{for(let i=0;i<n;i++)for(let j=0;j<n;j++)ctx.drawImage(TC,0,0,W,H,i*W/n,j*H/n,W/n,H/n)});break}
  case 'letterbox':over(()=>{const h=Math.max(W,H)*.12*a;ctx.fillStyle='#000';if(W>=H){ctx.fillRect(0,0,W,h);ctx.fillRect(0,H-h,W,h)}else{ctx.fillRect(0,0,W,h*1.4);ctx.fillRect(0,H-h*1.4,W,h*1.4)}});break;
  case 'filmFrame':over(()=>{const vert=W<H;const bw=(vert?W:H)*.075;ctx.fillStyle='#0b0b0b';const hs=bw*.45,gap=bw*.95,off=(t*120*u*a)%gap;
   if(!vert){ctx.fillRect(0,0,W,bw);ctx.fillRect(0,H-bw,W,bw);ctx.fillStyle='#e8e2d0';for(let x=-gap+off;x<W;x+=gap){ctx.beginPath();ctx.roundRect(x,(bw-hs)/2,hs*1.3,hs,hs*.25);ctx.roundRect(x,H-bw+(bw-hs)/2,hs*1.3,hs,hs*.25);ctx.fill()}}
   else{ctx.fillRect(0,0,bw,H);ctx.fillRect(W-bw,0,bw,H);ctx.fillStyle='#e8e2d0';for(let y=-gap+off;y<H;y+=gap){ctx.beginPath();ctx.roundRect((bw-hs)/2,y,hs,hs*1.3,hs*.25);ctx.roundRect(W-bw+(bw-hs)/2,y,hs,hs*1.3,hs*.25);ctx.fill()}}});break;
  /* Particules */
  case 'snow':case 'bokeh':case 'confetti':case 'hearts':case 'stars':case 'rain':case 'fireflies':case 'bubbles':case 'petals':case 'dust':case 'sparkles':case 'fireworks':case 'leaves':case 'money':case 'smoke':
   ctx.save();if(layer)ctx.globalCompositeOperation='source-atop';particles(ctx,type,a,t);ctx.restore();break;
  /* Transitions */
  case 'shakeTrans':redraw(()=>xf(1+bump*.12,(noise(t*22)-.5)*bump*a*120*u,(noise(t*22+99)-.5)*bump*a*120*u,(noise(t*11+40)-.5)*bump*a*.1));break;
  case 'dipBlack':case 'dipWhite':{const k=clamp(bump*1.25)*a;over(()=>{ctx.fillStyle=type==='dipBlack'?`rgba(0,0,0,${k})`:`rgba(255,255,255,${k})`;ctx.fillRect(0,0,W,H)});break}
  case 'zoomTrans':redraw(()=>{ctx.filter=`blur(${bump*14*a*u}px)`;xf(1+bump*.7*a,0,0)});break;
  case 'zoomOutTrans':redraw(()=>{ctx.filter=`blur(${bump*10*a*u}px)`;xf(1-bump*.45*a,0,0)});break;
  case 'blurTrans':filt(`blur(${bump*30*a*u}px) brightness(${100+bump*20}%)`);break;
  case 'spinTrans':redraw(()=>{ctx.filter=`blur(${bump*10*a*u}px)`;xf(1+bump*.5*a,0,0,(half?1:-1)*bump*bump*PI*.5*a)});break;
  case 'slideTransL':case 'slideTransR':case 'slideTransU':{const sg=type==='slideTransR'?-1:1;const v=type==='slideTransU';const off=half?-E.inout(p1):1-E.inout(p2);
   redraw(()=>{ctx.filter=`blur(${bump*9*u*a}px)`;if(v)ctx.drawImage(TC,0,off*H*sg);else ctx.drawImage(TC,off*W*sg,0)});break}
  case 'whipTrans':{const off=(half?-E.inout(p1):1-E.inout(p2))*W*.35*a;redraw(()=>{ctx.filter=`blur(${bump*26*u*a}px)`;ctx.globalAlpha=.6;ctx.drawImage(TC,off-W*.05*bump,0);ctx.globalAlpha=1;ctx.drawImage(TC,off,0)});break}
  case 'iris':over(()=>{const R=(1-clamp(bump*1.15))*Math.hypot(W,H)/2;ctx.fillStyle='#000';ctx.beginPath();ctx.rect(0,0,W,H);ctx.arc(W/2,H/2,Math.max(0,R),0,PI*2,true);ctx.fill('evenodd')});break;
  case 'wipeTrans':over(()=>{ctx.fillStyle='#000';if(half)ctx.fillRect(0,0,W*E.inout(p1),H);else ctx.fillRect(W*E.inout(p2),0,W*(1-E.inout(p2)),H)});break;
  case 'stripesTrans':over(()=>{const n=8;ctx.fillStyle='#000';for(let i=0;i<n;i++){const y=i*H/n,h=H/n+1;const k=clamp((half?p1:p2)*1.5-i/n*.5);const w=W*E.inout(k);const right=i%2;
    if(half)ctx.fillRect(right?W-w:0,y,w,h);else ctx.fillRect(right?0:w,y,W-w,h)}});break;
 }}

/* ================= Rendu principal ================= */
function needLayer(c){const p=c.p;if(c.type==='shape'&&(p.shape==='blurBox'||p.shape==='pixelBox')&&(!p.fx||p.fx==='none'))return false;if((c.type==='video'||c.type==='image')&&(p.ai>0||p.sharp>0||p.n5>0))return true;return (p.fx&&p.fx!=='none')||(p.blend&&p.blend!=='source-over')||p.chroma||(c.type==='text'&&p.loop==='shimmer')}
function drawClip(ctx,c,lt){if(c.type==='text')drawText(ctx,c,lt);else if(c.type==='shape')drawShape(ctx,c,lt);else drawVisual(ctx,c,lt)}
function render(){const W=S.W,H=S.H,t=S.time;
 // vidéo d'un clip pas encore chargée : on garde l'image précédente (400 ms max) plutôt qu'un flash noir
 if(!(typeof EXP!=='undefined'&&EXP.on)){let wait=false;for(const c of S.clips){if(c.type!=='video'||t<c.start||t>=c.start+c.dur)continue;const tr=trackOf(c);if(!tr||tr.hidden)continue;const el=getEl(c);if(el&&!el._shown&&el.readyState<2){wait=true;break}}
  const now=performance.now();if(wait){if(!S.holdT)S.holdT=now;if(now-S.holdT<400){S.dirty=true;return}}else S.holdT=0}
const ctx=MX;ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.filter='none';ctx.fillStyle=S.bg;ctx.fillRect(0,0,W,H);ctx.restore();
 S.bounds={};
 for(let ti=S.tracks.length-1;ti>=0;ti--){const tr=S.tracks[ti];if(tr.type!=='v'||tr.hidden)continue;
  const cs=S.clips.filter(c=>c.track===tr.id&&t>=c.start&&t<c.start+c.dur).sort((a,b)=>a.start-b.start);
  for(const c of cs){const lt=t-c.start;
   if(c.type==='fx'){applyFx(ctx,MC,c.p.fx,c.p.fxAmt/100,t,lt,c.dur,false);continue}
   if(needLayer(c)){LX.save();LX.setTransform(1,0,0,1,0,0);LX.globalCompositeOperation='source-over';LX.globalAlpha=1;LX.filter='none';LX.clearRect(0,0,W,H);LX.restore();
    drawClip(LX,c,lt);if((c.type==='video'||c.type==='image')&&(c.p.ai>0||c.p.sharp>0||c.p.n5>0))enhance(LX,LC,c.p);if(c.p.fx&&c.p.fx!=='none')applyFx(LX,LC,c.p.fx,c.p.fxAmt/100,t,lt,c.dur,true);
    ctx.save();ctx.globalCompositeOperation=c.p.blend||'source-over';ctx.drawImage(LC,0,0);ctx.restore()}
   else drawClip(ctx,c,lt)}}
 if(typeof drawOverlay==='function')drawOverlay()}

/* ================= Lecture ================= */
function sync(){const t=S.time;const live=new Set();
 for(const c of S.clips){if(!isMediaT(c))continue;const m=S.media[c.media];if(!m)continue;const tr=trackOf(c);const lt=t-c.start;const active=lt>=0&&lt<c.dur;
  if(!active){if(S.playing&&c.start>t&&c.start-t<1.5){const el=getEl(c);if(el&&el.paused&&!el.seeking&&Math.abs(el.currentTime-c.in)>.1)el.currentTime=c.in}continue}
  const el=getEl(c);if(!el)continue;live.add(el);const src=Math.min(c.in+lt*c.p.speed,Math.max(0,m.duration-.04));
  if(el.playbackRate!==c.p.speed)el.playbackRate=c.p.speed;
  el.volume=clamp((tr&&tr.muted?0:c.p.volume/100)*fadeK(c,lt));
  if(S.playing){if(el.paused){el.currentTime=src;el.play().catch(()=>{})}else if(Math.abs(el.currentTime-src)>.3)el.currentTime=src}
  else{if(!el.paused)el.pause();if(!el.seeking&&Math.abs(el.currentTime-src)>.02)el.currentTime=src}}
 for(const el of els.values())if(!live.has(el)&&!el.paused)el.pause()}

/* ================= Scène de démonstration (aperçus) ================= */
function drawDemo(ctx,W,H,t,v){const u=Math.min(W,H)/1080;ctx.save();
 if(v===1){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#3aa0ff');g.addColorStop(.55,'#a8e1ff');g.addColorStop(.56,'#0e7490');g.addColorStop(1,'#083344');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#fff8';for(let i=0;i<3;i++){const x=((i*.37+t*.03)%1.2-.1)*W;ctx.beginPath();ctx.ellipse(x,H*(.18+i*.08),W*.08,H*.035,0,0,PI*2);ctx.fill()}
  ctx.strokeStyle='#ffffff55';ctx.lineWidth=3*u;for(let k=0;k<5;k++){ctx.beginPath();for(let x=0;x<=W;x+=8)ctx.lineTo(x,H*(.62+k*.08)+Math.sin(x*.02/u*.6+t*2+k)*6*u);ctx.stroke()}
  const bx=((t*.06)%1.3-.15)*W;ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(bx,H*.52);ctx.lineTo(bx+50*u*2,H*.52);ctx.lineTo(bx+10*u*2,H*.3);ctx.fill();ctx.fillStyle='#ef4444';ctx.fillRect(bx-20*u,H*.53,150*u,22*u)}
 else{const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#2b1055');g.addColorStop(.45,'#d53a9d');g.addColorStop(.75,'#ff9a5a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const sx=W*.62,sy=H*(.55-.04*Math.sin(t*.5));const sg=ctx.createRadialGradient(sx,sy,0,sx,sy,H*.3);sg.addColorStop(0,'#fff6c8');sg.addColorStop(.35,'#ffd36a');sg.addColorStop(.36,'#ffb34766');sg.addColorStop(1,'#ffb34700');ctx.fillStyle=sg;ctx.fillRect(0,0,W,H);
  const mt=(y,amp,col,ph)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,H);for(let x=0;x<=W;x+=W/24)ctx.lineTo(x,H*y-Math.abs(Math.sin(x/W*5+ph))*H*amp-Math.sin(x/W*13+ph)*H*amp*.2);ctx.lineTo(W,H);ctx.fill()};
  mt(.72,.14,'#6b2a7a',1);mt(.82,.1,'#3d1557',2.3);mt(.92,.06,'#1c0a30',4);
  ctx.fillStyle='#1c0a30';for(let i=0;i<3;i++){const bx=((t*.07+i*.3)%1.2-.1)*W,by=H*(.3+i*.05)+Math.sin(t*3+i)*6*u;ctx.beginPath();ctx.moveTo(bx-14*u,by);ctx.quadraticCurveTo(bx-6*u,by-8*u*Math.abs(Math.sin(t*8+i)),bx,by);ctx.quadraticCurveTo(bx+6*u,by-8*u*Math.abs(Math.sin(t*8+i)),bx+14*u,by);ctx.lineWidth=3*u;ctx.strokeStyle='#1c0a30';ctx.stroke()}}
 ctx.restore()}

/* ================= Moteur de rendu à taille réduite (aperçus) ================= */
const PVS={};
function withSize(w,h,fn){const sv={W:S.W,H:S.H,TC,TX,CC,CX,PC,PX,C2,X2,LC,LX,pat:patCache,b:S.bounds};
 const key=w+'x'+h;if(!PVS[key]){const mkS=()=>{const [c,x]=mk();c.width=w;c.height=h;return [c,x]};PVS[key]={T:mkS(),C:mkS(),P:mk(),C2:mkS(),L:mkS()}}
 const P=PVS[key];S.W=w;S.H=h;[TC,TX]=P.T;[CC,CX]=P.C;[PC,PX]=P.P;[C2,X2]=P.C2;[LC,LX]=P.L;patCache=P.pat||(P.pat={});S.bounds={};
 try{return fn()}finally{S.W=sv.W;S.H=sv.H;TC=sv.TC;TX=sv.TX;CC=sv.CC;CX=sv.CX;PC=sv.PC;PX=sv.PX;C2=sv.C2;X2=sv.X2;LC=sv.LC;LX=sv.LX;patCache=sv.pat;S.bounds=sv.b}}
