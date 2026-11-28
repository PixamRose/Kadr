// Télécharge les emojis 3D Fluent (Microsoft, licence MIT) pour les stickers de Kadr.
import fs from 'node:fs';
const L=[
 ['😂','Face with tears of joy'],['🤣','Rolling on the floor laughing'],['😅','Grinning face with sweat'],['😊','Smiling face with smiling eyes'],['😍','Smiling face with heart-eyes'],['🥰','Smiling face with hearts'],
 ['😘','Face blowing a kiss'],['🤩','Star-struck'],['😎','Smiling face with sunglasses'],['🥳','Partying face'],['😏','Smirking face'],['🙄','Face with rolling eyes'],
 ['🤔','Thinking face'],['🤫','Shushing face'],['😳','Flushed face'],['🥺','Pleading face'],['😭','Loudly crying face'],['😱','Face screaming in fear'],
 ['🤯','Exploding head'],['😡','Enraged face|Pouting face'],['🥶','Cold face'],['😴','Sleeping face'],['🤡','Clown face'],['💀','Skull'],
 ['👻','Ghost'],['🔥','Fire'],['💯','Hundred points'],['👀','Eyes'],['❤️','Red heart'],['💔','Broken heart'],
 ['✨','Sparkles'],['⭐','Star'],['⚡','High voltage'],['💥','Collision'],['🎉','Party popper'],['🎯','Bullseye|Direct hit'],
 ['🚀','Rocket'],['💰','Money bag'],['💎','Gem stone'],['🏆','Trophy'],['👑','Crown'],['💡','Light bulb'],
 ['🔔','Bell'],['📸','Camera with flash'],['🎬','Clapper board'],['🎵','Musical note'],['📍','Round pushpin'],['⏰','Alarm clock'],
 ['⚠️','Warning'],['❌','Cross mark'],['✅','Check mark button'],['❓','Red question mark|Question mark'],['❗','Red exclamation mark|Exclamation mark'],['🔴','Red circle'],
 ['🆕','New button'],['🌈','Rainbow'],['☀️','Sun'],['🍕','Pizza'],['🐐','Goat'],['👍','Thumbs up'],
 ['👎','Thumbs down'],['👏','Clapping hands'],['🙏','Folded hands'],['💪','Flexed biceps'],['👋','Waving hand'],['✌️','Victory hand'],
 ['🫶','Heart hands'],['👉','Backhand index pointing right'],['👈','Backhand index pointing left'],['👆','Backhand index pointing up'],['👇','Backhand index pointing down'],['🤝','Handshake']
];
const base='https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/';
fs.mkdirSync('src/stickers',{recursive:true});
const out=[];let i=0;
for(const [e,names] of L){let ok=false;
 for(const n of names.split('|')){const sn=n.toLowerCase().replace(/ /g,'_');
  for(const rel of [`${n}/3D/${sn}_3d.png`,`${n}/Default/3D/${sn}_3d_default.png`]){
   const r=await fetch(base+rel.split('/').map(encodeURIComponent).join('/'));if(!r.ok)continue;
   const f=`stickers/s${String(++i).padStart(2,'0')}.png`;fs.writeFileSync('src/'+f,Buffer.from(await r.arrayBuffer()));out.push({e,f});ok=true;break}
  if(ok)break}
 if(!ok)console.log('absent :',e,names)}
fs.writeFileSync('src/stickers/list.js','"use strict";\nconst STICKERS3D='+JSON.stringify(out)+';\n');
console.log('stickers :',out.length);
