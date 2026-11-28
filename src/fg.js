/* ================= Génération d'images (style DLSS 4 « Frame Generation ») =================
   Interpolation compensée en mouvement, entièrement sur la carte graphique (WebGL2) :
   1. luminance réduite (1/4) des deux images rendues
   2. estimation du mouvement bilatérale, grossière (grille 1/32) puis fine (grille 1/8)
   3. lissage du champ de vecteurs (médiane vectorielle)
   4. image intermédiaire : chaque pixel va chercher A et B le long du vecteur, avec repli anti-artefacts */
const FG=(()=>{
 let gl=null,cv=null,ok=null,W=0,H=0,LW=0,LH=0;const P={},T={},F={};let quad;
 const VS='#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}';
 const HEAD='#version 300 es\nprecision highp float;\nin vec2 uv;out vec4 o;\n';
 const SH={
  // luminance moyenne sur 4x4 pixels
  luma:`uniform sampler2D A;uniform vec2 px;void main(){vec3 c=vec3(0);
   for(int j=0;j<2;j++)for(int i=0;i<2;i++)c+=texture(A,uv+vec2(float(i)-.5,float(j)-.5)*2.*px).rgb;
   o=vec4(dot(c*.25,vec3(.299,.587,.114)));}`,
  // recherche bilatérale : A(p - t d) ~ B(p + (1-t) d) ; d en texels de luminance
  me:`uniform sampler2D LA,LB,INIT;uniform vec2 lpx;uniform float t,R,stp,pr,useInit,lam;
   float cost(vec2 c,vec2 d){float s=0.;for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec2 k=(vec2(float(i),float(j))-1.5)*pr;
     s+=abs(texture(LA,(c-t*d+k)*lpx).r-texture(LB,(c+(1.-t)*d+k)*lpx).r);}return s+lam*length(d);}
   void main(){vec2 c=uv/lpx;vec2 d0=useInit>.5?texture(INIT,uv).xy:vec2(0);
    vec2 best=vec2(0);float bc=cost(c,vec2(0))-.02;
    for(float y=-R;y<=R;y+=stp)for(float x=-R;x<=R;x+=stp){vec2 d=d0+vec2(x,y);float k=cost(c,d);if(k<bc){bc=k;best=d;}}
    o=vec4(best,bc,1);}`,
  // médiane vectorielle 3x3
  med:`uniform sampler2D V;uniform vec2 vpx;void main(){vec2 v[9];int n=0;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)v[n++]=texture(V,uv+vec2(i,j)*vpx).xy;
   float bd=1e9;vec2 b=v[4];for(int a=0;a<9;a++){float s=0.;for(int q=0;q<9;q++)s+=length(v[a]-v[q]);if(s<bd){bd=s;b=v[a];}}o=vec4(b,0,1);}`,
  // image intermédiaire
  interp:`uniform sampler2D A,B,V;uniform vec2 lpx;uniform float t;void main(){vec2 d=texture(V,uv).xy*lpx;
   vec4 a=texture(A,uv-t*d),b=texture(B,uv+(1.-t)*d);vec4 m=mix(a,b,t);
   float e=length(a.rgb-b.rgb);vec4 near=t<.5?a:b;
   vec4 a0=texture(A,uv),b0=texture(B,uv);float e0=length(a0.rgb-b0.rgb);vec4 m0=mix(a0,b0,t);
   vec4 r=mix(m,near,smoothstep(.18,.45,e));
   o=e0+.02<e?m0:r;o.a=1.;}`};
 function mkTex(w,h,fl){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,fl?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,fl?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return {t,fb,w,h}}
 function prog(fs){const sh=(ty,src)=>{const o=gl.createShader(ty);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
  const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,HEAD+fs));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));p.u={};return p}
 function init(){if(ok!==null)return ok;try{cv=document.createElement('canvas');gl=cv.getContext('webgl2',{preserveDrawingBuffer:true,premultipliedAlpha:false,antialias:false});
   if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw new Error('WebGL2 indisponible');
   for(const k in SH)P[k]=prog(SH[k]);quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);ok=true}catch(e){console.warn('FG',e);ok=false}return ok}
 function size(w,h){if(w===W&&h===H)return;W=w;H=h;cv.width=w;cv.height=h;LW=Math.ceil(w/4);LH=Math.ceil(h/4);
  T.A=mkTex(w,h);T.B=mkTex(w,h);T.LA=mkTex(LW,LH,1);T.LB=mkTex(LW,LH,1);
  F.c=mkTex(Math.ceil(w/32),Math.ceil(h/32),1);F.cm=mkTex(F.c.w,F.c.h,1);F.f=mkTex(Math.ceil(w/8),Math.ceil(h/8),1);F.fm=mkTex(F.f.w,F.f.h,1);T.n=0}
 function run(p,dst,tex,uni){gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.fb:null);gl.viewport(0,0,dst?dst.w:W,dst?dst.h:H);
  let i=0;for(const k in tex){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[k].t);gl.uniform1i(p.u[k]??=gl.getUniformLocation(p,k),i);i++}
  for(const k in uni){const v=uni[k],l=p.u[k]??=gl.getUniformLocation(p,k);if(Array.isArray(v))gl.uniform2f(l,v[0],v[1]);else gl.uniform1f(l,v)}
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 // Ajoute une image rendue (l'ancienne devient A)
 function push(src){if(!init())return false;size(src.width,src.height);[T.A,T.B]=[T.B,T.A];[T.LA,T.LB]=[T.LB,T.LA];
  gl.bindTexture(gl.TEXTURE_2D,T.B.t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,src);
  run(P.luma,T.LB,{A:T.B},{px:[1/W,1/H]});T.n++;return true}
 // Génère l'image à l'instant t (0..1) entre les deux dernières images ; renvoie le canvas
 function gen(t){if(!ok||T.n<2)return null;const lpx=[1/LW,1/LH];
  run(P.me,F.c,{LA:T.LA,LB:T.LB,INIT:T.LA},{lpx,t,R:24,stp:2,pr:2,useInit:0,lam:.0015});
  run(P.med,F.cm,{V:F.c},{vpx:[1/F.c.w,1/F.c.h]});
  run(P.me,F.f,{LA:T.LA,LB:T.LB,INIT:F.cm},{lpx,t,R:3,stp:1,pr:1,useInit:1,lam:.0015});
  run(P.med,F.fm,{V:F.f},{vpx:[1/F.f.w,1/F.f.h]});
  run(P.interp,null,{A:T.A,B:T.B,V:F.fm},{lpx,t});return cv}
 function reset(){T.n=0}
 return {push,gen,reset,supported:()=>init()}})();
