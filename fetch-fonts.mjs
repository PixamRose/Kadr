// Télécharge les polices Google en local (woff2) pour un fonctionnement hors ligne
import fs from 'node:fs';
const url='https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,700;0,800;0,900;1,700;1,900&family=Poppins:wght@300;400;700;800;900&family=Bebas+Neue&family=Anton&family=Bangers&family=Pacifico&family=Lobster&family=Permanent+Marker&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,700&family=Dancing+Script:wght@700&family=Press+Start+2P&family=Roboto+Mono:wght@400;700&family=Oswald:wght@400;700&family=Righteous&family=Caveat:wght@700&family=Inter:wght@400;600;800&display=swap';
const ua='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
let css=await (await fetch(url,{headers:{'User-Agent':ua}})).text();
// ne garder que les sous-ensembles latin / latin-ext
const blocks=css.split('}').map(b=>b.trim()).filter(Boolean);
let out='',i=0;
for(let b of blocks){
  const sub=(b.match(/\/\*\s*([\w-]+)\s*\*\//)||[])[1];
  if(sub&&!['latin','latin-ext'].includes(sub))continue;
  const m=b.match(/url\((https:[^)]+)\)/);if(!m)continue;
  const name=`f${i++}.woff2`;
  fs.writeFileSync('src/fonts/'+name,Buffer.from(await (await fetch(m[1])).arrayBuffer()));
  out+=b.replace(m[1],name)+'}\n';
}
fs.writeFileSync('src/fonts/fonts.css',out);
console.log('polices:',i);
