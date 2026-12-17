// Optional. Run "node build.mjs" after editing the WebP textures or game code.
// The checked-in files are already ready for static hosting.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=file=>readFileSync(file,'utf8');
const uri=(file,type)=>'data:'+type+';base64,'+readFileSync(file).toString('base64');
const pack={};
for(const file of readdirSync('assets')){
  if(file.endsWith('.webp')&&!['tokyo.webp','forecast.webp'].includes(file)){
    pack[file.slice(0,-5)]=uri('assets/'+file,'image/webp');
  }
}
writeFileSync('assets/maps.js','// WebGL textures packed to allow offline play.\nconst images='+JSON.stringify(pack)+';\n');
const notices=readdirSync('vendor').filter(f=>f.endsWith('.txt')).map(f=>read('vendor/'+f)).join('\n');
const html=read('index.html')
  .replace(/<link rel="preload"[^>]+>/g,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>'<script>\n'+read(f).replace(/<\/script/gi,'<\\/script')+'\n</script>')
  .replace(/assets\/[\w-]+\.(svg|webp|woff2)/g,(f,ext)=>uri(f,{svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2'}[ext]))
  .replace('</head>',()=>'<script type="text/plain" id="licenses">\n'+notices+'\n</script>\n</head>');
writeFileSync(process.argv[2]||'Apex-Rush.html',html);
