"use strict";
/* ================= Données de Kadr ================= */
const RATIOS={'16:9':[16,9],'9:16':[9,16],'1:1':[1,1],'4:5':[4,5],'21:9':[21,9],'4:3':[4,3]};
const FORMATS=[['16:9','YouTube','Paysage'],['9:16','TikTok · Reels','Vertical'],['1:1','Carré','Instagram'],['4:5','Portrait','Instagram'],['21:9','Cinéma','Panoramique'],['4:3','Classique','Rétro']];
const FONTS=['Montserrat','Poppins','Inter','Bebas Neue','Anton','Oswald','Bangers','Righteous','Pacifico','Lobster','Permanent Marker','Dancing Script','Caveat','Playfair Display','Press Start 2P','Roboto Mono','Arial','Impact','Georgia','Times New Roman','Courier New','Comic Sans MS','Verdana','Trebuchet MS','Segoe UI'];

/* Animations d'entrée / sortie (communes) */
const ANIMS=[['none','Aucune'],['fade','Fondu'],['rise','Montée douce'],['zoomIn','Zoom avant'],['zoomOut','Zoom arrière'],['zoomBlur','Zoom flou'],['slideL','Glisser ←'],['slideR','Glisser →'],['slideU','Glisser ↑'],['slideD','Glisser ↓'],
 ['pop','Pop'],['elastic','Élastique'],['drop','Chute rebond'],['spin','Tourbillon'],['blur','Flou'],['flip','Retournement'],['stretch','Étirement'],['wipe','Révélation'],['glitchIn','Glitch'],['swing','Balancier']];
/* Animations propres au texte */
const TANIMS=[...ANIMS,['typewriter','Machine à écrire'],['letters','Lettre par lettre'],['words','Mot par mot'],['letterPop','Lettres pop'],['letterDrop','Lettres qui tombent'],['letterBlur','Lettres floues'],['letterSpin','Lettres tournantes'],['letterWave','Vague de lettres'],['scramble','Décodage']];
const CHAR_ANIMS=new Set(['typewriter','letters','words','letterPop','letterDrop','letterBlur','letterSpin','letterWave','scramble']);
const LOOPS=[['none','Aucune'],['pulse','Pulsation'],['heartbeat','Battement'],['breathe','Respiration'],['float','Flottement'],['swing','Balancier'],['shake','Tremblement'],['spin3d','Rotation 3D'],['flicker','Néon qui grésille'],['glow','Lueur pulsée'],['glitch','Glitch'],['shimmer','Reflet brillant'],
 ['bounce','Rebond'],['colorCycle','Couleurs changeantes'],['wave','Vague'],['jump','Saut'],['jitter','Agité'],['rainbow','Arc-en-ciel'],['karaoke','Karaoké'],['cursor','Curseur clignotant']];
const VLOOPS=[['none','Aucune'],['pulse','Pulsation'],['heartbeat','Battement'],['breathe','Respiration'],['float','Flottement'],['swing','Balancier'],['shake','Tremblement'],['spin3d','Rotation 3D'],['spin','Rotation continue'],['flicker','Clignotement'],['bounce','Rebond'],['colorCycle','Couleurs changeantes']];
const MOTIONS=[['none','Aucun'],['zoomIn','Zoom avant lent'],['zoomOut','Zoom arrière lent'],['panL','Panoramique ←'],['panR','Panoramique →'],['panU','Panoramique ↑'],['panD','Panoramique ↓'],['kenburns','Ken Burns']];
const BLENDS=[['source-over','Normal'],['screen','Écran (éclaircir)'],['multiply','Produit (assombrir)'],['overlay','Incrustation'],['lighter','Addition'],['soft-light','Lumière douce'],['hard-light','Lumière crue'],['difference','Différence'],['color-dodge','Densité couleur −'],['color-burn','Densité couleur +'],['luminosity','Luminosité'],['hue','Teinte'],['color','Couleur']];
const MASKS=[['none','Aucune'],['rounded','Coins arrondis'],['circle','Cercle'],['heart','Cœur'],['star','Étoile'],['hexagon','Hexagone'],['diamond','Losange']];

/* Effets : [clé, nom, description] */
const FX=[
 ['Mouvement',[['shake','Tremblement','Secousse énergique de l’image'],['handheld','Caméra à l’épaule','Léger flottement naturel'],['zoomPulse','Zoom pulsé','Zoom rythmé à chaque battement'],['beat','Beat 120 BPM','Coups de zoom sur le tempo'],['zoomIn','Zoom lent','Avancée cinématique progressive'],['zoomOutFx','Dézoom lent','Recul progressif'],['punchIn','Zoom punch','Zoom sec en début d’effet'],
  ['panFx','Panoramique','Glissement latéral doux'],['sway','Balancement','Oscillation douce'],['wave','Ondulation','Déformation en vagues'],['heatwave','Chaleur','Air qui ondule'],['rgbShake','Secousse RVB','Choc avec séparation des couleurs'],['spinFx','Rotation','Rotation continue'],['bounceFx','Rebond','Rebonds verticaux'],['dolly','Vertigo','Zoom avec flou de bords']]],
 ['Glitch & rétro',[['glitch','Glitch','Coupures et décalages numériques'],['rgb','Décalage RVB','Séparation des couleurs'],['vhs','VHS','Cassette vidéo des années 90'],['scan','Lignes TV','Balayage cathodique'],['pixel','Pixeliser','Gros pixels'],['grain','Grain film','Texture argentique'],
  ['oldfilm','Vieux film','Sépia, rayures et poussières'],['super8','Super 8','Couleurs chaudes et image qui saute'],['digital','Bruit numérique','Blocs de compression'],['camcorder','Caméscope REC','Interface d’enregistrement'],['crt','Écran cathodique','Courbure et lignes'],['matrix','Pluie de code','Caractères verts qui tombent'],['nightVision','Vision nocturne','Vert amplifié et bruit']]],
 ['Lumière',[['flash','Flash','Éclair blanc au début'],['strobe','Stroboscope','Flashs répétés'],['leak','Fuite de lumière','Halo coloré qui se déplace'],['bloom','Lueur douce','Hautes lumières qui rayonnent'],['rays','Rayons de soleil','Faisceaux lumineux'],['flare','Reflet d’objectif','Reflets de lentille'],
  ['spotlight','Projecteur','Cercle de lumière mobile'],['prism','Prisme','Irisations arc-en-ciel'],['vignette','Vignette','Bords assombris'],['darken','Assombrir','Baisse la luminosité'],['neonGlow','Néon','Lueur colorée intense'],['lightning','Éclairs','Orage lumineux'],['colorStrobe','Strobo couleur','Flashs colorés'],['shineFx','Brillance','Reflet qui balaie l’image'],['zoomBlurFx','Flou radial','Vitesse vers le centre']]],
 ['Style',[['bw','Noir & blanc','Monochrome contrasté'],['duotone','Duotone','Deux couleurs tendance'],['invertFx','Négatif','Couleurs inversées'],['chroma','Cycle de couleurs','Teinte qui tourne'],['blurFx','Flou','Flou gaussien'],['tiltshift','Effet miniature','Flou haut et bas'],
  ['posterize','Pop art','Couleurs saturées'],['comic','Bande dessinée','Trame et contrastes'],['neonEdge','Contours néon','Bords lumineux'],['sketch','Croquis','Dessin au crayon'],['mirror','Miroir','Symétrie gauche/droite'],['mirrorV','Miroir vertical','Symétrie haut/bas'],
  ['kaleido','Kaléidoscope','Symétrie en 4'],['split4','Multi-écran ×4','Image répétée'],['split9','Multi-écran ×9','Mosaïque'],['letterbox','Bandes cinéma','Format cinémascope'],['filmFrame','Pellicule','Bords de film perforés'],['thermal','Caméra thermique','Couleurs de chaleur'],['xray','Rayons X','Négatif bleuté'],['halftone','Trame','Points d’imprimerie'],['dreamy','Rêve','Doux, lumineux et pastel']]],
 ['Particules',[['snow','Neige','Flocons qui tombent'],['rain','Pluie','Gouttes rapides'],['bokeh','Bokeh','Bulles de lumière floues'],['confetti','Confettis','Fête colorée'],['hearts','Cœurs','Cœurs qui montent'],['stars','Étoiles','Scintillements'],
  ['fireflies','Lucioles','Points lumineux flottants'],['bubbles','Bulles','Bulles de savon'],['petals','Pétales','Fleurs de cerisier'],['dust','Poussière','Particules dans la lumière'],['sparkles','Paillettes','Éclats brillants'],['fireworks','Feu d’artifice','Explosions colorées'],['leaves','Feuilles','Feuilles d’automne'],['money','Billets','Pluie de billets'],['smoke','Brume','Nappes de fumée']]],
 ['Transitions',[['dipBlack','Fondu au noir','Passage par le noir'],['dipWhite','Flash blanc','Passage par le blanc'],['zoomTrans','Zoom punch','Zoom rapide avec flou'],['zoomOutTrans','Dézoom','Recul rapide'],['blurTrans','Flou de passage','Flou puis net'],['glitchTrans','Glitch','Coupure numérique'],
  ['rgbTrans','Séparation RVB','Couleurs qui se dédoublent'],['spinTrans','Rotation','Tour rapide'],['shakeTrans','Secousse','Choc caméra'],['pixelTrans','Pixels','Pixelisation'],['slideTransL','Glisser ←','Poussée vers la gauche'],['slideTransR','Glisser →','Poussée vers la droite'],
  ['slideTransU','Glisser ↑','Poussée vers le haut'],['whipTrans','Whip pan','Panoramique filé'],['iris','Iris','Cercle qui se ferme et s’ouvre'],['wipeTrans','Rideau','Volet noir horizontal'],['stripesTrans','Rayures','Bandes qui balaient'],['lightTrans','Éclat lumineux','Flash de lumière chaude'],['burnTrans','Pellicule brûlée','Brûlure orange'],['zoomBlurTrans','Zoom radial','Aspiration vers le centre'],['flipTrans','Retournement','Rotation en 3D'],['heartIris','Cœur','Iris en forme de cœur'],['diagWipe','Volet diagonal','Balayage en biais'],['rollTrans','Défilement','Glissement vertical flou'],['bounceTrans','Rebond','Rétrécit puis rebondit'],
  ['doorsTrans','Portes','Deux battants qui se ferment et s’ouvrent'],['blindsTrans','Stores','Lamelles verticales'],['swipeColor','Balayage couleur','Panneau coloré qui traverse'],
  ['splitTrans','Découpe','L’image se sépare en deux'],['crossZoom','Zoom croisé','Zoom avant puis arrière'],['noiseTrans','Neige TV','Parasites entre deux plans'],
  ['diamondWipe','Losange','Iris en losange'],['tvOff','TV qui s’éteint','Écran qui se replie en ligne']]]
];
const FXN={},FXD={},TRANS=new Set();
FX.forEach(([cat,l])=>l.forEach(([k,n,d])=>{FXN[k]=n;FXD[k]=d;if(cat==='Transitions')TRANS.add(k)}));

/* Ajustements & filtres */
const ADJ={ai:0,n5:0,n5pass:2,n5struct:60,n5tone:50,bright:100,contrast:100,sat:100,hue:0,temp:0,tint:0,blur:0,gray:0,sepia:0,invert:0,vignette:0,sharp:0,fade:0};
const FILTERS={
 'Aucun':{},'DLSS 5 (rendu neuronal)':{n5:85,n5pass:2,n5struct:60,n5tone:55},'DLSS 5 ×3':{n5:85,n5pass:3,n5struct:65,n5tone:60},'DLSS 5 ×4 (extrême)':{n5:90,n5pass:4,n5struct:70,n5tone:65},'DLSS 5 Portrait':{n5:80,n5pass:2,n5struct:35,n5tone:80},'Ultra HD (style DLSS)':{ai:85,contrast:108,sat:112,bright:102},'HDR':{ai:55,contrast:122,sat:124,vignette:12},'Netteté IA douce':{ai:45},'Vif':{sat:145,contrast:112},'Cinéma':{contrast:118,sat:85,temp:12,vignette:35},'Teal & Orange':{temp:18,tint:-8,contrast:120,sat:115,vignette:20},'Vintage':{sepia:40,contrast:90,sat:80,bright:106,vignette:40,fade:20},
 'Noir & blanc':{gray:100,contrast:120},'Noir profond':{gray:100,contrast:170,bright:85},'Chaud':{temp:40,sat:110},'Froid':{temp:-40,sat:95},'Rétro':{sepia:25,hue:-10,sat:125,contrast:110},
 'Rêveur':{bright:110,contrast:85,sat:90,blur:.6},'Dramatique':{contrast:150,sat:70,bright:88,vignette:55},'Pastel':{bright:112,contrast:82,sat:70,fade:15},'Néon':{sat:190,hue:15,contrast:125},
 'Sépia':{sepia:100,contrast:105},'Nuit':{bright:72,temp:-45,sat:80,vignette:40},'Pop':{sat:170,contrast:130,bright:104},'Délavé':{contrast:78,bright:112,sat:82,fade:25},'Mat':{contrast:88,bright:105,sat:88,temp:8,fade:18},
 'Été':{temp:28,sat:130,bright:106},'Automne':{temp:30,hue:-12,sat:110,contrast:108},'Forêt':{hue:-18,sat:115,tint:-20},'Rose':{tint:30,bright:105,sat:110},'Lune':{gray:100,bright:110,contrast:90,temp:-20},
 'Kodak':{temp:15,contrast:112,sat:118,fade:8},'Fuji':{tint:-10,temp:-6,contrast:108,sat:115,fade:6},'Kodachrome':{contrast:125,sat:135,temp:10,vignette:15},
 'Bleach bypass':{sat:45,contrast:145,bright:96,ai:25},'Cyberpunk':{tint:35,temp:-30,sat:160,contrast:120,ai:20},'Hollywood':{temp:14,tint:-6,contrast:128,sat:105,vignette:30,ai:25},
 'Matrix':{tint:-55,sat:80,contrast:125,bright:92},'Désert':{temp:45,sat:105,contrast:110,fade:10},'Glacier':{temp:-50,sat:90,bright:108,contrast:95},
 'Coucher de soleil':{temp:38,tint:12,sat:125,contrast:105},'Brume':{contrast:72,bright:115,sat:75,fade:30,blur:.3},'Lomo':{sat:150,contrast:135,vignette:65,temp:6},
 'Portrait doux':{bright:106,contrast:92,sat:95,temp:8,blur:.2,fade:8},'Gaming':{sat:175,contrast:130,ai:40,tint:10},'Instant':{fade:25,temp:18,contrast:95,sat:88,vignette:20},'Polaroid':{bright:108,contrast:92,sat:85,temp:10,fade:20,vignette:25},'Netteté +':{sharp:60,contrast:108}
};

/* Valeurs par défaut */
const TD={text:'Ton texte ici',font:'Montserrat',size:90,weight:800,italic:false,upper:false,align:'center',spacing:0,lineH:1.15,
 color:'#ffffff',grad:false,color2:'#ff3cac',grad3:false,color3:'#ffd23c',gradDir:'v',hlColor:'#facc15',
 stroke:0,strokeColor:'#000000',stroke2:0,stroke2Color:'#ff3cac',shadow:0,shadowColor:'#000000',shadowX:0,shadowY:0,extrude:0,extrudeColor:'#1e1b4b',
 bg:false,bgColor:'#000000',bgAlpha:70,bgPad:22,bgRadius:14,curve:0,loop:'none',loopSpeed:1};
const VD={x:.5,y:.5,scale:1,rot:0,opacity:1,flipH:false,flipV:false,fit:'contain',blend:'source-over',bgBlur:false,...ADJ,filterName:'Aucun',fx:'none',fxAmt:60,
 animIn:'none',animInDur:.5,animOut:'none',animOutDur:.5,loop:'none',loopSpeed:1,motion:'none',motionAmt:50,speed:1,volume:100,fadeIn:0,fadeOut:0,
 mask:'none',maskRadius:40,border:0,borderColor:'#ffffff',dropShadow:0,cropL:0,cropR:0,cropT:0,cropB:0,
 chroma:false,chromaColor:'#00ff00',chromaSim:35,chromaSmooth:12,trkSize:6,trkFps:15};
const SD={censor:60,shape:'roundrect',w:600,h:340,fill:'#ffffff',fillAlpha:100,fill2:'#7c3aed',fillGrad:false,strokeW:0,strokeColor:'#000000',radius:40};
const AD={volume:100,fadeIn:0,fadeOut:0,speed:1};
const DEF={...VD,...TD,...SD};

/* Formes (éléments) */
const SHAPES=[['rect','Rectangle'],['roundrect','Arrondi'],['circle','Cercle'],['triangle','Triangle'],['star','Étoile'],['heart','Cœur'],['arrow','Flèche'],['line','Ligne'],
 ['frame','Cadre'],['bubble','Bulle'],['highlight','Surligneur'],['progress','Barre de progression'],['badge','Pastille'],['cross','Croix'],['check','Coche'],['ring','Anneau'],['blurBox','Censure floue'],['pixelBox','Censure pixels'],['blackBar','Bandeau noir']];
const SHAPE_PRESETS={
 rect:{w:620,h:340,radius:0},roundrect:{w:620,h:340},circle:{w:360,h:360},triangle:{w:380,h:330},star:{w:380,h:380,fill:'#facc15'},heart:{w:380,h:340,fill:'#f43f5e'},
 arrow:{w:520,h:200,fill:'#facc15'},line:{w:700,h:14,radius:7},frame:{w:900,h:520,fill:'#ffffff',strokeW:14,radius:24},bubble:{w:640,h:300,fill:'#ffffff'},
 highlight:{w:620,h:90,fill:'#fde047',fillAlpha:70},progress:{w:1920,h:16,fill:'#2dd4bf',y:.985,radius:0},badge:{w:300,h:110,fill:'#ef4444',radius:55},
 cross:{w:300,h:300,fill:'#ef4444'},check:{w:320,h:300,fill:'#22c55e'},ring:{w:380,h:380,fill:'#ffffff',strokeW:22},
 blurBox:{w:320,h:320,radius:160,censor:70},pixelBox:{w:320,h:320,radius:30,censor:60},blackBar:{w:520,h:110,fill:'#000000',radius:0}
};

/* Styles de texte : [nom, réglages, catégorie] */
const TP=[
 ['Simple',{font:'Montserrat',weight:800},'Basique'],
 ['Minimal',{font:'Inter',weight:400,size:64,spacing:6},'Basique'],
 ['Élégant',{font:'Montserrat',weight:300,size:58,upper:true,spacing:22,animIn:'letterBlur',animInDur:1.2},'Basique'],
 ['Cinéma',{font:'Playfair Display',weight:400,size:72,spacing:14,upper:true,animIn:'fade',animInDur:1.2,animOut:'fade',animOutDur:1},'Basique'],
 ['Contour',{font:'Anton',weight:400,size:110,stroke:7},'Basique'],
 ['Sous-titre',{font:'Poppins',weight:700,size:56,bg:true,bgAlpha:65,bgPad:16,bgRadius:10,y:.84},'Sous-titres'],
 ['Sous-titre TikTok',{font:'Montserrat',weight:900,size:70,stroke:8,y:.72,animIn:'pop',animInDur:.25},'Sous-titres'],
 ['Karaoké',{font:'Poppins',weight:800,size:66,stroke:6,hlColor:'#facc15',loop:'karaoke',y:.8},'Sous-titres'],
 ['Boîte',{font:'Poppins',weight:800,size:64,color:'#111111',bg:true,bgColor:'#ffffff',bgAlpha:100,bgRadius:14},'Sous-titres'],
 ['Étiquette',{font:'Oswald',weight:700,size:70,upper:true,color:'#facc15',bg:true,bgColor:'#111111',bgAlpha:100,bgRadius:4,rot:-3,animIn:'wipe',animInDur:.6},'Sous-titres'],
 ['Titre YouTube',{font:'Anton',weight:400,size:150,upper:true,color:'#ffe600',stroke:9,shadow:0,shadowX:10,shadowY:10,shadowColor:'#000000',animIn:'elastic',animInDur:.7},'Titres'],
 ['Impact',{font:'Bebas Neue',weight:400,size:170,color:'#ffe600',stroke:5,animIn:'pop'},'Titres'],
 ['Gros titre',{font:'Poppins',weight:900,size:150,upper:true,animIn:'zoomOut',animInDur:.6,loop:'heartbeat'},'Titres'],
 ['3D',{font:'Bangers',weight:400,size:150,color:'#fbbf24',stroke:4,strokeColor:'#451a03',extrude:16,extrudeColor:'#7c2d12',animIn:'drop',animInDur:.8},'Titres'],
 ['Ombre longue',{font:'Montserrat',weight:900,size:130,upper:true,color:'#ffffff',extrude:40,extrudeColor:'#00000055'},'Titres'],
 ['Contour double',{font:'Montserrat',weight:900,size:120,color:'#ffffff',stroke:5,strokeColor:'#111111',stroke2:7,stroke2Color:'#ff3cac'},'Titres'],
 ['Rétro 80',{font:'Montserrat',weight:900,italic:true,size:130,upper:true,grad:true,color:'#ff6ad5',color2:'#8b5cf6',extrude:9,extrudeColor:'#1e0538',stroke:3,strokeColor:'#ffffff'},'Titres'],
 ['Dégradé',{font:'Montserrat',weight:900,grad:true,color:'#ff8a00',color2:'#e52e71',size:110},'Couleurs'],
 ['Chrome',{font:'Anton',weight:400,size:140,upper:true,grad:true,grad3:true,color:'#ffffff',color3:'#6b7280',color2:'#e5e7eb',stroke:3,strokeColor:'#111827',loop:'shimmer'},'Couleurs'],
 ['Or luxe',{font:'Playfair Display',weight:700,size:110,grad:true,grad3:true,color:'#fef3c7',color3:'#f59e0b',color2:'#92400e',spacing:8,loop:'shimmer',shadow:18,shadowColor:'#00000088',shadowY:6},'Couleurs'],
 ['Feu',{font:'Bangers',weight:400,size:140,grad:true,color:'#fde047',color2:'#dc2626',shadow:30,shadowColor:'#f97316',loop:'flicker'},'Couleurs'],
 ['Arc-en-ciel',{font:'Lobster',weight:400,size:120,loop:'rainbow',stroke:3,strokeColor:'#ffffff'},'Couleurs'],
 ['Pastel',{font:'Caveat',weight:700,size:100,color:'#5b21b6',bg:true,bgColor:'#fbcfe8',bgAlpha:100,bgRadius:30,bgPad:28},'Couleurs'],
 ['Néon',{font:'Righteous',weight:400,color:'#eaffff',shadow:28,shadowColor:'#00e5ff',loop:'flicker',size:100},'Néon'],
 ['Néon rose',{font:'Pacifico',weight:400,color:'#ffe4f1',shadow:32,shadowColor:'#ff2fa0',loop:'glow',size:100},'Néon'],
 ['Glow pulsé',{font:'Montserrat',weight:900,size:110,color:'#fff7a8',shadow:30,shadowColor:'#ffb300',loop:'glow'},'Néon'],
 ['Hacker',{font:'Roboto Mono',weight:700,size:70,color:'#39ff14',shadow:14,shadowColor:'#39ff14',animIn:'scramble',animInDur:1.4},'Néon'],
 ['Glitch',{font:'Roboto Mono',weight:700,size:96,upper:true,color:'#ffffff',loop:'glitch'},'Néon'],
 ['Machine à écrire',{font:'Roboto Mono',weight:700,size:60,animIn:'typewriter',animInDur:1.6,loop:'cursor',bg:true,bgAlpha:55},'Animés'],
 ['Vague',{font:'Bangers',weight:400,size:120,color:'#7CFC00',stroke:5,loop:'wave',spacing:4},'Animés'],
 ['Saut',{font:'Poppins',weight:900,size:110,color:'#38bdf8',stroke:5,loop:'jump'},'Animés'],
 ['Courbe',{font:'Righteous',weight:400,size:100,curve:45,color:'#ffffff',stroke:5,strokeColor:'#7c3aed',animIn:'letterWave',animInDur:1},'Animés'],
 ['Lettres pop',{font:'Permanent Marker',weight:400,size:100,color:'#ffeb3b',rot:-6,animIn:'letterPop',animInDur:.8},'Animés'],
 ['Manuscrit',{font:'Dancing Script',weight:700,size:120,shadow:12,animIn:'letters',animInDur:1.2},'Animés'],
 ['Rotation 3D',{font:'Oswald',weight:700,size:120,upper:true,color:'#ffffff',stroke:4,strokeColor:'#0ea5e9',loop:'spin3d'},'Animés'],
 ['Bulle',{font:'Caveat',weight:700,size:90,color:'#ffffff',bg:true,bgColor:'#ff4f9a',bgAlpha:100,bgRadius:40,bgPad:26,animIn:'pop'},'Animés'],
 ['Rétro pixel',{font:'Press Start 2P',weight:400,size:52,color:'#ff3cac',shadowColor:'#2b86c5',shadowX:7,shadowY:7,animIn:'typewriter',animInDur:1},'Animés'],
 ['Ombre dure',{font:'Oswald',weight:700,size:110,upper:true,color:'#ffffff',shadowColor:'#ff2d55',shadowX:8,shadowY:8},'Titres'],
 ['BD',{font:'Bangers',weight:400,size:110,color:'#111111',bg:true,bgColor:'#fde047',bgAlpha:100,bgRadius:6,stroke:0,rot:-4,animIn:'elastic',animInDur:.6},'Titres']
];
TP.push(
 ['Sticker',{font:'Bangers',weight:400,size:130,color:'#ffffff',stroke:6,strokeColor:'#111111',stroke2:9,stroke2Color:'#ffffff',shadow:16,shadowColor:'#00000088',shadowY:8,animIn:'pop'},'Titres'],
 ['Sport',{font:'Oswald',weight:700,italic:true,size:140,upper:true,grad:true,color:'#ffffff',color2:'#93c5fd',extrude:10,extrudeColor:'#1e3a8a',animIn:'slideL',animInDur:.4},'Titres'],
 ['Thriller',{font:'Bebas Neue',weight:400,size:170,spacing:10,color:'#ff2a2a',shadow:34,shadowColor:'#ff0000',loop:'flicker',animIn:'fade',animInDur:1.2},'Titres'],
 ['Graffiti',{font:'Permanent Marker',weight:400,size:120,grad:true,gradDir:'h',color:'#22d3ee',color2:'#e879f9',stroke:6,strokeColor:'#111111',rot:-5,animIn:'elastic',animInDur:.7},'Titres'],
 ['Bonbon',{font:'Righteous',weight:400,size:120,grad:true,color:'#f9a8d4',color2:'#a5b4fc',extrude:10,extrudeColor:'#7c3aed',loop:'float'},'Couleurs'],
 ['Nuit d’été',{font:'Pacifico',weight:400,size:110,grad:true,color:'#fde68a',color2:'#f472b6',shadow:24,shadowColor:'#f472b6',loop:'breathe'},'Couleurs'],
 ['Ombre colorée',{font:'Poppins',weight:900,size:120,upper:true,color:'#ffffff',shadowX:9,shadowY:9,shadowColor:'#22d3ee',animIn:'rise'},'Couleurs'],
 ['Direct',{font:'Oswald',weight:700,size:64,upper:true,color:'#ffffff',bg:true,bgColor:'#dc2626',bgAlpha:100,bgRadius:6,spacing:4,loop:'pulse',y:.12,animIn:'wipe',animInDur:.5},'Sous-titres'],
 ['Vlog',{font:'Caveat',weight:700,size:92,color:'#1f2937',bg:true,bgColor:'#fef3c7',bgAlpha:100,bgRadius:22,rot:-3,animIn:'pop'},'Sous-titres'],
 ['Citation',{font:'Playfair Display',weight:700,italic:true,size:76,color:'#ffffff',shadow:14,shadowColor:'#000000aa',animIn:'words',animInDur:1.5},'Basique'],
 ['Doux',{font:'Poppins',weight:700,size:78,color:'#ffffff',shadow:22,shadowColor:'#00000099',shadowY:6,animIn:'blur',animInDur:.8},'Basique'],
 ['Contour néon',{font:'Montserrat',weight:900,size:120,upper:true,color:'#0b0b14',stroke:3,strokeColor:'#22d3ee',shadow:26,shadowColor:'#22d3ee',loop:'glow'},'Néon'],
 ['Gaming',{font:'Press Start 2P',weight:400,size:58,loop:'rainbow',stroke:3,strokeColor:'#000000',animIn:'glitchIn',animInDur:.6},'Néon'],
 ['Couleurs vives',{font:'Bangers',weight:400,size:130,loop:'colorCycle',color:'#ff4d4d',stroke:5,strokeColor:'#ffffff'},'Animés'],
 ['Rebond',{font:'Poppins',weight:900,size:120,color:'#facc15',stroke:6,strokeColor:'#111111',loop:'bounce',animIn:'drop'},'Animés'],
 ['Lettres en vague',{font:'Montserrat',weight:900,size:110,color:'#ffffff',stroke:5,strokeColor:'#ec4899',animIn:'letterWave',animInDur:1.1,loop:'wave'},'Animés']
);
const STICKERS=['😂','😍','🔥','💯','👀','😱','🤯','😎','🥳','😭','🙏','👍','👎','❤️','💔','✨','⭐','⚡','💥','🎉','🎯','🚀','💰','🏆','⚠️','❌','✅','❓','❗','👉','👈','👆','👇','🤔','🤣','😡','🥶','🤡','💀','👑'];
const PLATFORMS=[
 {id:'youtube',name:'YouTube',desc:'16:9 · 1080p',fmt:'16:9',w:1920,h:1080,fps:30,codec:'h264',url:'https://studio.youtube.com',loud:true},
 {id:'yt4k',name:'YouTube 4K',desc:'16:9 · 2160p',fmt:'16:9',w:3840,h:2160,fps:30,codec:'h264',url:'https://studio.youtube.com',loud:true},
 {id:'shorts',name:'YouTube Shorts',desc:'9:16 · 1080×1920',fmt:'9:16',w:1080,h:1920,fps:30,codec:'h264',url:'https://studio.youtube.com',loud:true},
 {id:'tiktok',name:'TikTok',desc:'9:16 · 1080×1920',fmt:'9:16',w:1080,h:1920,fps:30,codec:'h264',url:'https://www.tiktok.com/upload',loud:true},
 {id:'reels',name:'Instagram Reels',desc:'9:16 · 1080×1920',fmt:'9:16',w:1080,h:1920,fps:30,codec:'h264',url:'https://www.instagram.com/',loud:true},
 {id:'igpost',name:'Instagram Post',desc:'4:5 · 1080×1350',fmt:'4:5',w:1080,h:1350,fps:30,codec:'h264',url:'https://www.instagram.com/',loud:true},
 {id:'x',name:'X (Twitter)',desc:'16:9 · 1280×720',fmt:'16:9',w:1280,h:720,fps:30,codec:'h264',url:'https://x.com/compose/post',loud:true},
 {id:'facebook',name:'Facebook',desc:'16:9 · 1080p',fmt:'16:9',w:1920,h:1080,fps:30,codec:'h264',url:'https://www.facebook.com/',loud:true},
 {id:'discord',name:'Discord · WhatsApp',desc:'Fichier léger ≤ 10 Mo',fmt:null,q:720,fps:30,codec:'h264',size:10,loud:true},
 {id:'custom',name:'Personnalisé',desc:'Tous les réglages',fmt:null,q:1080,fps:30,codec:'h264'}
];

const TP_CATS=['Tous','Basique','Titres','Sous-titres','Couleurs','Néon','Animés'];

const BGS=['#000000','#ffffff','#111827','#ef4444','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ec4899','#14b8a6',
 'linear-gradient(135deg,#667eea,#764ba2)','linear-gradient(135deg,#f093fb,#f5576c)','linear-gradient(135deg,#4facfe,#00f2fe)','linear-gradient(135deg,#43e97b,#38f9d7)','linear-gradient(135deg,#fa709a,#fee140)','linear-gradient(135deg,#0f2027,#2c5364)','linear-gradient(135deg,#ff512f,#dd2476)','linear-gradient(135deg,#f7971e,#ffd200)'];
