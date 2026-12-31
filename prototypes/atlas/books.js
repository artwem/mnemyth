// Локальная копия чтения ZIP и контрольных сумм из mnem.js для изолированного file://.
const expected={k:'399a715655d59eec89aa022b5d934b19e65284b67ec88fedafcf0326d61be322',m:'65dba45d66024da1a3b67d02e09679b5a3e3a9be54c34aef6426748dbb321086',h:'857865bc5ee3ec668465dd21ba3036a1d77278b50ea12c8394223934d20a7226',t:'8cac71a419b3f80cd98efbbf8cb17cb921ed62e174e3155aab86000a8d63eda1'};
class Zip {
 constructor(buf){this.buf=buf;this.v=new DataView(buf);this.u=new Uint8Array(buf);this.entries=new Map();let i=this.u.length-22;for(;i>=Math.max(0,this.u.length-65557);i--)if(this.v.getUint32(i,true)===0x06054b50&&i+22+this.v.getUint16(i+20,true)===this.u.length)break;if(i<0||this.v.getUint32(i,true)!==0x06054b50)throw Error('Не удалось прочитать ZIP EPUB');let count=this.v.getUint16(i+10,true),at=this.v.getUint32(i+16,true);if(count>10000)throw Error('Слишком много файлов');for(let j=0;j<count;j++){if(this.v.getUint32(at,true)!==0x02014b50)throw Error('Поврежденный каталог EPUB');let n=this.v.getUint16(at+28,true),x=this.v.getUint16(at+30,true),c=this.v.getUint16(at+32,true),name=new TextDecoder().decode(this.u.subarray(at+46,at+46+n));this.entries.set(name,{flags:this.v.getUint16(at+8,true),method:this.v.getUint16(at+10,true),size:this.v.getUint32(at+20,true),raw:this.v.getUint32(at+24,true),offset:this.v.getUint32(at+42,true)});at+=46+n+x+c}}
 async read(name){let r=this.entries.get(name);if(!r)throw Error('В EPUB не найден '+name);if(r.flags&1||r.raw>30*1024*1024)throw Error('Защищенный или слишком большой файл');let o=r.offset;if(this.v.getUint32(o,true)!==0x04034b50)throw Error('Поврежден EPUB');let start=o+30+this.v.getUint16(o+26,true)+this.v.getUint16(o+28,true),bytes=this.u.subarray(start,start+r.size);if(r.method===0)return bytes;if(r.method!==8)throw Error('Неподдерживаемое сжатие EPUB');let stream;try{stream=new DecompressionStream('deflate-raw')}catch{throw Error('Нужен современный Safari или Chrome с поддержкой EPUB ZIP')};return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())}
 async text(name){return new TextDecoder().decode(await this.read(name))}
}

const editions = new Map();
async function loadBooks(files) {
  const errors = [];
  for (const file of files) {
    try {
      const buf = await file.arrayBuffer();
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),
        n=>n.toString(16).padStart(2,'0')).join('');
      const key = Object.keys(expected).find(k=>expected[k]===hash);
      if (!key) throw Error();
      editions.set(key,{key,exact:true,zip:new Zip(buf)});
    } catch { errors.push('Не удалось подтвердить издание «'+file.name+'».'); }
  }
  return errors.join(' ');
}

// В макете показываем исходные абзацы, включая заголовки и примечания.
async function excerpt(row,esc) {
  const edition = editions.get(row.book);
  if (!edition) return null;
  const target = await AtlasReader.resolve(row,edition,body=>[...body.querySelectorAll('p')]);
  if (!target) return null;
  const xml = await edition.zip.text(target.file);
  const nodes = new DOMParser().parseFromString(xml,'application/xml').querySelectorAll('body p');
  return Array.from(nodes).slice(row.p-1,row.end||row.p)
    .map((node,i)=>'<p><small>§'+(row.p+i)+'</small> '+esc(node.textContent)+'</p>').join('');
}
