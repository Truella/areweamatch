const {createServer}=require('node:http'), fs=require('node:fs'), {randomUUID}=require('node:crypto')
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync('pairs.db')
db.exec('CREATE TABLE IF NOT EXISTS pairs(id TEXT PRIMARY KEY,a TEXT,b TEXT,created INTEGER)')
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'); const path=url.pathname==='/api/social' && url.searchParams.get('op')==='classic'?'/pairs'+(url.searchParams.has('pair')?'/'+url.searchParams.get('pair'):''):url.pathname
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
 if(['/','/classic.html', '/app.js','/hearts.svg'].includes(path)){
 res.setHeader('Content-Type',(path==='/'||path==='/classic.html')?'text/html; charset=utf-8':path.endsWith('js')?'text/javascript':'image/svg+xml')
 return res.end(fs.readFileSync('public'+(path==='/'?'/classic.html':path)))}
 if(!/^\/pairs(\/[a-f0-9-]{36})?$/.test(path))return send(null,404)
 const id=path.split('/')[2]
 db.prepare('DELETE FROM pairs WHERE created < ?').run(Date.now()-604800000)
 if(req.method==='POST'){
 let raw=''
 for await(const part of req){raw+=part;if(raw.length>1024)return send(null,413)}
 const a=JSON.parse(raw)
 if(!Array.isArray(a)||a.length!==10||!a.every(n=>[0,1,2].includes(n)))return send(null,400)
 if(!id){const key=randomUUID();db.prepare('INSERT INTO pairs VALUES(?,?,NULL,?)').run(key,raw,Date.now());return send({id:key})}
 if(!db.prepare('UPDATE pairs SET b=? WHERE id=? AND b IS NULL').run(raw,id).changes)return send(null,409)
 }
 const row=db.prepare('SELECT * FROM pairs WHERE id=?').get(id||'')
 if(!row)return send(null,404)
 send(row.b?{a:JSON.parse(row.a),b:JSON.parse(row.b)}:{waiting:true})
 }catch{send(null,400)}
}).listen(3000,'0.0.0.0')
