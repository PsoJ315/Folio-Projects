import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../ui/',import.meta.url));
const read=(name,encoding='utf8')=>fs.readFileSync(path.join(root,name),encoding);
const html=read('index.html').replace('<html lang="ko">','<html data-portable lang="ko">')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css').replace('font.woff2','data:font/woff2;base64,'+read('font.woff2','base64'))+'</style>')
  .replace(/<script src="([\w.-]+)"><\/script>/g,(_,n)=>'<script>\n'+read(n)+'\n</script>');
const licenses=['PRETENDARD-LICENSE.txt','LUCIDE-LICENSE.txt'].map(n=>read('../'+n)).join('\n');
fs.writeFileSync(process.argv[2]||'Folio-Projects.html',html+'\n<!--\n'+licenses.replaceAll('--','- -')+'\n-->\n');
