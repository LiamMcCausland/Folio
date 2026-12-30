import http from 'node:http';
import {randomUUID,createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,rename,readdir,stat,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const dir=process.env.DATA_DIR||path.join(root,'data');
const port=Number(process.env.PORT||4317);
export function validate(s){
 if(!s||s.version!==1||!Array.isArray(s.notes)||!Array.isArray(s.notebooks))throw Error('Invalid library format');
 const ids=new Set(); const books=new Set();
 for(const b of s.notebooks){if(!b||typeof b.id!=='string'||!b.id||books.has(b.id)||typeof b.name!=='string'||!b.name.trim()||(b.parent!==null&&typeof b.parent!=='string'))throw Error('Invalid notebook');books.add(b.id);}
 for(const b of s.notebooks){const seen=new Set([b.id]);let p=b.parent;while(p){if(!books.has(p)||seen.has(p))throw Error('Invalid notebook hierarchy');seen.add(p);p=s.notebooks.find(x=>x.id===p).parent;}}
 for(const n of s.notes){if(!n||typeof n.id!=='string'||!n.id||ids.has(n.id)||typeof n.title!=='string'||typeof n.body!=='string'||!books.has(n.notebook)||!Array.isArray(n.tags)||n.tags.some(t=>typeof t!=='string')||!['Active','On Hold','Completed','Dropped'].includes(n.status)||typeof n.pinned!=='boolean'||typeof n.trashed!=='boolean'||!Number.isFinite(n.created)||!Number.isFinite(n.updated))throw Error('Invalid note');ids.add(n.id);}
 return s;
}
let queue=Promise.resolve();let revision=randomUUID();
const desktopToken=process.env.FOLIO_TOKEN;
export async function drain(){await queue.catch(()=>{});}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.avif':'image/avif','.json':'application/json'};
// Per-folder metadata (tags, status, pin/trash) lives in app data, not in the user's Markdown files.
const wsStore=path.join(dir,'workspaces.json');
const wsSkip=new Set(['node_modules','.git','.obsidian','.folio']);
let current=null;

// Injected by the Electron main process; the server itself has no dialog access.
let folderPicker=null;
export function setFolderPicker(fn){folderPicker=typeof fn==='function'?fn:null;}
const slug=v=>String(v||'').replace(/[\\/:*?"<>|]+/g,'-').replace(/\s+/g,' ').trim().slice(0,80)||'Untitled';
const metaFile=r=>path.join(dir,'workspaces',createHash('sha256').update(r).digest('hex')+'.json');
async function readStore(){try{const s=JSON.parse(await readFile(wsStore,'utf8'));return{last:s.last||null,recents:Array.isArray(s.recents)?s.recents.filter(r=>r&&typeof r.path==='string'):[]};}catch{return{last:null,recents:[]}}}
async function writeStore(v){await mkdir(dir,{recursive:true});await writeFile(wsStore+'.tmp',JSON.stringify(v,null,2),{mode:0o600});await rename(wsStore+'.tmp',wsStore);}
async function readMeta(){try{const m=JSON.parse(await readFile(metaFile(current.root),'utf8'));return m&&typeof m==='object'?m:{};}catch{return{}}}
// Per-note snapshot history lives in app data (never in the user's notes folder).
const HISTORY_LIMIT=60;const HISTORY_INTERVAL_MS=30000;
function workspaceHistoryRoot(){return path.join(dir,'history',createHash('sha256').update(current.root).digest('hex'));}
function historyPathFor(key){
 if(current){const rel=String(key).split('/').filter(Boolean).join(path.sep);return{file:path.join(workspaceHistoryRoot(),rel+'.json'),key:String(key)};}
 return{file:path.join(dir,'history','library',createHash('sha256').update(String(key)).digest('hex')+'.json'),key:String(key)};
}
async function readHistoryFile(file,key){try{const h=JSON.parse(await readFile(file,'utf8'));return{key:h.key||key,versions:Array.isArray(h.versions)?h.versions:[]};}catch{return{key,versions:[]};}}
async function writeHistoryFile(file,history){await mkdir(path.dirname(file),{recursive:true});await writeFile(file+'.tmp',JSON.stringify(history,null,2),{mode:0o600});await rename(file+'.tmp',file);}
function snapshotFromNote(note,extra={}){return{id:randomUUID(),timestamp:Date.now(),title:note.title||'Untitled',body:String(note.body??''),tags:Array.isArray(note.tags)?[...note.tags]:[],status:note.status||'Active',pinned:!!note.pinned,...extra};}
function sameSnapshot(a,b){return a.title===b.title&&a.body===b.body&&a.status===b.status&&!!a.pinned===!!b.pinned&&JSON.stringify(a.tags||[])===JSON.stringify(b.tags||[]);}
async function recordSnapshot(key,note,options={}){
 const {file}=historyPathFor(key);const history=await readHistoryFile(file,key);
 const timestamp=options.timestamp||Date.now();const candidate=snapshotFromNote(note,{timestamp});
 if(history.versions.length){
  const last=history.versions[history.versions.length-1];
  if(sameSnapshot(last,candidate))return;
  if(!options.force&&!options.timestamp&&timestamp-last.timestamp<HISTORY_INTERVAL_MS&&history.versions.length>1){
   history.versions[history.versions.length-1]={...candidate,id:last.id};
  }else history.versions.push(candidate);
 }else history.versions.push(candidate);
 if(history.versions.length>HISTORY_LIMIT)history.versions=history.versions.slice(-HISTORY_LIMIT);
 history.key=key;await writeHistoryFile(file,history);
}
async function moveWorkspaceHistory(oldRel,newRel,isDir){
 if(!current)return;const base=workspaceHistoryRoot();
 try{
  if(isDir){const from=path.join(base,...oldRel.split('/'));const to=path.join(base,...newRel.split('/'));await mkdir(path.dirname(to),{recursive:true});await rename(from,to);}
  else{const from=path.join(base,...(oldRel+'.json').split('/'));const to=path.join(base,...(newRel+'.json').split('/'));await mkdir(path.dirname(to),{recursive:true});await rename(from,to);}
 }catch{}
 if(current.historyAliases){for(const [k,v] of current.historyAliases){if(v===oldRel||(isDir&&v.startsWith(oldRel+'/')))current.historyAliases.set(k,newRel+v.slice(oldRel.length));}}
}
async function deleteWorkspaceHistory(oldRel,isDir){
 if(!current)return;const base=workspaceHistoryRoot();
 try{if(isDir)await rm(path.join(base,...oldRel.split('/')),{recursive:true,force:true});else await rm(path.join(base,...(oldRel+'.json').split('/')),{force:true});}catch{}
 if(current.historyAliases){for(const [k,v] of [...current.historyAliases]){if(v===oldRel||(isDir&&v.startsWith(oldRel+'/')))current.historyAliases.delete(k);}}
}
function resolveHistoryKey(noteId){return current?.historyAliases?.get(noteId)||noteId;}
// Note ids are workspace-relative POSIX paths, so the filesystem stays the source of truth.
async function scan(rootDir){
 const books=[{id:'.',name:path.basename(rootDir)||'Workspace',parent:null}];const dirs=new Map([['.',rootDir]]);const notes=[];const byId=new Map();const attachments=new Map();
 async function walk(abs,rel,depth){
  if(depth>6)return;let entries;try{entries=await readdir(abs,{withFileTypes:true});}catch{return;}
  entries.sort((a,b)=>a.name.localeCompare(b.name));
  for(const e of entries){
   if(e.name.startsWith('.')||wsSkip.has(e.name))continue;
   const id=rel?rel+'/'+e.name:e.name;
   if(e.isDirectory()){books.push({id,name:e.name,parent:rel||'.'});dirs.set(id,path.join(abs,e.name));await walk(path.join(abs,e.name),id,depth+1);}
   else if(/\.(md|markdown)$/i.test(e.name)){
    const file=path.join(abs,e.name);let body,s;try{body=await readFile(file,'utf8');s=await stat(file);}catch{continue;}
    const title=e.name.replace(/\.(md|markdown)$/i,'').trim()||e.name;
    notes.push({id,title,body,notebook:rel||'.',tags:[],status:'Active',pinned:false,trashed:false,created:Math.round(s.birthtimeMs||s.mtimeMs),updated:Math.round(s.mtimeMs)});
    byId.set(id,file);
   }else if(/\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(e.name)){
    const key=e.name.toLowerCase();const existing=attachments.get(key);
    if(!existing||id.split('/').length<existing.split('/').length)attachments.set(key,id);
   }
  }
 }
 await walk(rootDir,'',0);return{books,dirs,notes,byId,attachments};
}
async function buildLibrary(){
 const s=await scan(current.root);current.dirs=s.dirs;current.byId=s.byId;current.attachments=s.attachments;
 const meta=await readMeta();const saved=meta.notes||{};const colors=meta.notebookColors||{};
 for(const n of s.notes){const m=saved[n.id];if(!m)continue;const heading=((/^#\s+(.+)$/m.exec(n.body)||[])[1]||'').trim();if(typeof m.title==='string'&&m.title&&m.title!==n.title&&m.title!==heading)n.title=m.title;if(Array.isArray(m.tags))n.tags=m.tags;if(['Active','On Hold','Completed','Dropped'].includes(m.status))n.status=m.status;if(typeof m.pinned==='boolean')n.pinned=m.pinned;if(typeof m.trashed==='boolean')n.trashed=m.trashed;}
 return{version:1,notebooks:s.books.map(b=>colors[b.id]?{...b,color:colors[b.id]}:b),notes:s.notes};
}
async function openWorkspace(p){
 const abs=path.resolve(String(p||''));const st=await stat(abs);if(!st.isDirectory())throw Error('That path is not a folder');
 current={root:abs,name:path.basename(abs)||abs};const library=await buildLibrary();
 const store=await readStore();const recents=[{path:abs,name:current.name},...store.recents.filter(r=>r.path!==abs)].slice(0,10);
 await writeStore({last:abs,recents});revision=randomUUID();
 return{workspace:{path:abs,name:current.name},recents,library};
}
// Only files whose content changed are rewritten; new notes become plain .md files.
async function saveWorkspace(value){
 const meta=await readMeta();meta.notes=meta.notes||{};meta.notebookColors=meta.notebookColors||{};
 const dirs=current.dirs||new Map([['.',current.root]]);const byId=current.byId||new Map();
 for(const b of value.notebooks){if(dirs.has(b.id))continue;const parent=(b.parent&&dirs.get(b.parent))||current.root;const abs=path.join(parent,slug(b.name));await mkdir(abs,{recursive:true});dirs.set(b.id,abs);}
 current.dirs=dirs;
 for(const n of value.notes){
  let file=byId.get(n.id);let created=false;
  if(!file){
   const folder=dirs.get(n.notebook)||current.root;await mkdir(folder,{recursive:true});
   const base=slug(n.title).replace(/\.md$/i,'');const taken=new Set([...byId.values()].map(v=>path.resolve(v)));let abs=path.join(folder,base+'.md'),i=2;
   while(taken.has(path.resolve(abs)))abs=path.join(folder,base+' '+(i++)+'.md');
   file=abs;created=true;
  }
  const rel=path.relative(current.root,file).split(path.sep).join('/');
  const fileTitle=path.basename(file).replace(/\.(md|markdown)$/i,'');
  const prevEntry=meta.notes[rel];
  let oldBody=null;let oldStat=null;
  if(created){await writeFile(file,n.body??'','utf8');byId.set(n.id,file);}
  else{
   oldBody=await readFile(file,'utf8').catch(()=>null);
   oldStat=await stat(file).catch(()=>null);
   if(oldBody!==(n.body??''))await writeFile(file,n.body??'','utf8');
  }
  const entry={...(prevEntry||{}),tags:Array.isArray(n.tags)?n.tags:[],status:n.status,pinned:!!n.pinned,trashed:!!n.trashed};
  if(n.title&&n.title!==fileTitle)entry.title=n.title;else delete entry.title;
  meta.notes[rel]=entry;
  if(n.id!==rel){delete meta.notes[n.id];current.historyAliases=current.historyAliases||new Map();current.historyAliases.set(n.id,rel);}
  const currentSnapshot={title:n.title||fileTitle,body:String(n.body??''),tags:entry.tags,status:entry.status,pinned:entry.pinned};
  if(created){await recordSnapshot(rel,currentSnapshot,{force:true});}
  else{
   const metaChanged=prevEntry?JSON.stringify(prevEntry.tags||[])!==JSON.stringify(entry.tags||[])||prevEntry.status!==entry.status||!!prevEntry.pinned!==!!entry.pinned||(prevEntry.title||'')!==(entry.title||''):false;
   if(oldBody!==null&&oldBody!==(n.body??'')){
    const oldSnapshot={title:prevEntry?.title||fileTitle,body:oldBody,tags:prevEntry?.tags||[],status:prevEntry?.status||'Active',pinned:!!prevEntry?.pinned};
    await recordSnapshot(rel,oldSnapshot,{timestamp:oldStat?.mtimeMs||Date.now()});
    await recordSnapshot(rel,currentSnapshot);
   }else if(metaChanged){
    await recordSnapshot(rel,currentSnapshot);
   }
  }
 }
 current.byId=byId;
 await mkdir(path.dirname(metaFile(current.root)),{recursive:true});
 await writeFile(metaFile(current.root)+'.tmp',JSON.stringify(meta,null,2),{mode:0o600});
 await rename(metaFile(current.root)+'.tmp',metaFile(current.root));
}
// Restore the last workspace before any API request is served.
const boot=(async()=>{const s=await readStore();if(!s.last)return;try{const st=await stat(s.last);if(!st.isDirectory())return;current={root:s.last,name:path.basename(s.last)||s.last};await buildLibrary();}catch{}})();
export const server=http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Revision':String(revision)});res.end(JSON.stringify(data));};
 try{
 const host=req.headers.host||'';if(!/^(127\.0\.0\.1|localhost):\d+$/.test(host))return send(403,{error:'Local access only'});
 if(desktopToken&&req.headers['x-folio-token']!==desktopToken)return send(403,{error:'Unauthorized'});
 const origin=req.headers.origin;if(origin&&!['http://'+host,...(desktopToken?[]:['http://localhost:5173','http://127.0.0.1:5173'])].includes(origin))return send(403,{error:'Origin not allowed'});
 const url=new URL(req.url,'http://'+host);
 if(url.pathname==='/api/ui-state'){
  const stateFile=path.join(dir,'ui-state.json');
  if(req.method==='GET'){await boot;try{return send(200,JSON.parse(await readFile(stateFile,'utf8')));}catch{return send(200,null);}}
  if(req.method==='PUT'){
   if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
   let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>64*1024)return send(413,{error:'UI state too large'});}
   let value;try{value=JSON.parse(body);}catch{return send(400,{error:'Invalid UI state'});}
   if(!value||typeof value!=='object'||Array.isArray(value))return send(400,{error:'Invalid UI state'});
   await mkdir(dir,{recursive:true});
   await writeFile(stateFile+'.tmp',JSON.stringify(value,null,2),{mode:0o600});
   await rename(stateFile+'.tmp',stateFile);
   return send(200,{ok:true});
  }
  return send(405,{error:'Method not allowed'});
 }
 if(url.pathname==='/api/workspaces'&&req.method==='GET'){await boot;const s=await readStore();return send(200,{current:current?{path:current.root,name:current.name}:null,recents:s.recents});}
 if(url.pathname==='/api/workspace/close'&&req.method==='POST'){await queue.catch(()=>{});const s=await readStore();current=null;await writeStore({last:null,recents:s.recents});revision=randomUUID();return send(200,{workspace:null,recents:s.recents});}
 if(url.pathname==='/api/workspace/pick'&&req.method==='POST'){
  await boot;const pick=folderPicker;if(typeof pick!=='function')return send(501,{error:'Folder picker is only available in the desktop app'});
  let p;try{p=await pick();}catch(e){return send(500,{error:e.message});}
  if(!p)return send(200,{canceled:true});
  try{const r=await openWorkspace(p);return send(200,{...r,canceled:false});}catch(e){return send(400,{error:e.message});}
 }
 if(url.pathname==='/api/workspace/open'&&req.method==='POST'){
  if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
  let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1e6)return send(413,{error:'Path too long'});}
  let p;try{p=JSON.parse(body).path;}catch{return send(400,{error:'Invalid workspace request'});}
  await boot;await queue.catch(()=>{});
  try{const r=await openWorkspace(p);return send(200,r);}catch(e){return send(400,{error:e.message});}
 }
 if(url.pathname==='/api/workspace/rename'&&req.method==='POST'){
  if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
  let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1e6)return send(413,{error:'Request too large'});}
  let payload;try{payload=JSON.parse(body);}catch{return send(400,{error:'Invalid request'});}
  await boot;await queue.catch(()=>{});if(!current)return send(404,{error:'No workspace open'});
  const rel=String(payload.path||'').trim();const newName=String(payload.name||'').trim();
  if(!rel||!newName)return send(400,{error:'Name is required'});
  if(newName.includes('/')||newName.includes('\\')||newName==='.'||newName==='..')return send(400,{error:'Name cannot include path separators'});
  const src=path.resolve(current.root,rel);
  if(src===current.root||!src.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
  let st;try{st=await stat(src);}catch{return send(404,{error:'Not found'});}
  let finalName=newName;
  if(st.isFile()&&/\.(md|markdown)$/i.test(rel)&&!/\.(md|markdown)$/i.test(finalName))finalName+='.md';
  const dest=path.join(path.dirname(src),finalName);
  if(!dest.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
  if(dest.toLowerCase()!==src.toLowerCase()){try{await stat(dest);return send(409,{error:'A file or folder with that name already exists'});}catch{}}
  if(dest!==src)await rename(src,dest);
  const oldRel=rel.split('\\').join('/');
  const newRel=path.relative(current.root,dest).split(path.sep).join('/');
  const isDir=st.isDirectory();
  await moveWorkspaceHistory(oldRel,newRel,isDir);
  const meta=await readMeta();
  const mapKey=k=>k===oldRel?newRel:(isDir&&k.startsWith(oldRel+'/')?newRel+k.slice(oldRel.length):k);
  if(meta.notes){const next={};for(const [k,v] of Object.entries(meta.notes)){const key=mapKey(k);let value=v;if(k===oldRel&&!isDir){value={...v};delete value.title;}next[key]=value;}meta.notes=next;}
  if(meta.notebookColors&&isDir){const next={};for(const [k,v] of Object.entries(meta.notebookColors))next[mapKey(k)]=v;meta.notebookColors=next;}
  await mkdir(path.dirname(metaFile(current.root)),{recursive:true});
  await writeFile(metaFile(current.root)+'.tmp',JSON.stringify(meta,null,2),{mode:0o600});
  await rename(metaFile(current.root)+'.tmp',metaFile(current.root));
  revision=randomUUID();
  const library=await buildLibrary();
  return send(200,{ok:true,from:oldRel,path:newRel,isDir,library});
 }
 if(url.pathname==='/api/workspace/move'&&req.method==='POST'){
  if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
  let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1e6)return send(413,{error:'Request too large'});}
  let payload;try{payload=JSON.parse(body);}catch{return send(400,{error:'Invalid request'});}
  await boot;await queue.catch(()=>{});if(!current)return send(404,{error:'No workspace open'});
  const rel=String(payload.path||'').trim();const targetNotebook=String(payload.notebook||'.').trim()||'.';
  if(!rel)return send(400,{error:'Path is required'});
  const src=path.resolve(current.root,rel);
  if(src===current.root||!src.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
  let st;try{st=await stat(src);}catch{return send(404,{error:'Not found'});}
  if(!st.isFile())return send(400,{error:'Only notes can be moved'});
  const targetDir=targetNotebook==='.'?current.root:path.resolve(current.root,targetNotebook);
  if(targetDir!==current.root&&!targetDir.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
  let dirStat;try{dirStat=await stat(targetDir);}catch{return send(404,{error:'Target folder not found'});}
  if(!dirStat.isDirectory())return send(400,{error:'Target is not a folder'});
  const dest=path.join(targetDir,path.basename(src));
  if(dest.toLowerCase()!==src.toLowerCase()){try{await stat(dest);return send(409,{error:'A note with that name already exists in the target folder'});}catch{}}
  if(dest!==src)await rename(src,dest);
  const oldRel=rel.split('\\').join('/');const newRel=path.relative(current.root,dest).split(path.sep).join('/');
  await moveWorkspaceHistory(oldRel,newRel,false);
  const meta=await readMeta();
  if(meta.notes&&oldRel!==newRel){const next={};for(const [k,v] of Object.entries(meta.notes)){if(k===oldRel)next[newRel]=v;else next[k]=v;}meta.notes=next;}
  await mkdir(path.dirname(metaFile(current.root)),{recursive:true});
  await writeFile(metaFile(current.root)+'.tmp',JSON.stringify(meta,null,2),{mode:0o600});
  await rename(metaFile(current.root)+'.tmp',metaFile(current.root));
  revision=randomUUID();
  const library=await buildLibrary();
  return send(200,{ok:true,from:oldRel,path:newRel,library});
 }
 if(url.pathname==='/api/workspace/delete'&&req.method==='POST'){
  if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
  let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1e6)return send(413,{error:'Request too large'});}
  let payload;try{payload=JSON.parse(body);}catch{return send(400,{error:'Invalid request'});}
  await boot;await queue.catch(()=>{});if(!current)return send(404,{error:'No workspace open'});
  const rel=String(payload.path||'').trim();if(!rel)return send(400,{error:'Path is required'});
  const src=path.resolve(current.root,rel);
  if(src===current.root||!src.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
  let st;try{st=await stat(src);}catch{return send(404,{error:'Not found'});}
  const isDir=st.isDirectory();
  await rm(src,{recursive:isDir,force:true});
  const oldRel=rel.split('\\').join('/');
  await deleteWorkspaceHistory(oldRel,isDir);
  const meta=await readMeta();
  const removeKey=k=>k===oldRel||(isDir&&k.startsWith(oldRel+'/'));
  if(meta.notes){const next={};for(const [k,v] of Object.entries(meta.notes)){if(!removeKey(k))next[k]=v;}meta.notes=next;}
  if(meta.notebookColors){const next={};for(const [k,v] of Object.entries(meta.notebookColors)){if(!removeKey(k))next[k]=v;}meta.notebookColors=next;}
  await mkdir(path.dirname(metaFile(current.root)),{recursive:true});
  await writeFile(metaFile(current.root)+'.tmp',JSON.stringify(meta,null,2),{mode:0o600});
  await rename(metaFile(current.root)+'.tmp',metaFile(current.root));
  revision=randomUUID();
  const library=await buildLibrary();
  return send(200,{ok:true,path:oldRel,isDir,library});
 }
 if(url.pathname==='/api/workspace/attachment'&&req.method==='POST'){
  await boot;if(!current)return send(404,{error:'No workspace open'});
  const type=(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
  const extMap={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp','image/avif':'avif','image/svg+xml':'svg','image/bmp':'bmp'};
  const ext=extMap[type];if(!ext)return send(415,{error:'Only image pastes are supported'});
  let requested=String(url.searchParams.get('name')||'').trim();
  if(!requested){const now=new Date();const p=v=>String(v).padStart(2,'0');requested='Pasted image '+now.getFullYear()+p(now.getMonth()+1)+p(now.getDate())+p(now.getHours())+p(now.getMinutes())+p(now.getSeconds())+'.'+ext;}
  let base=path.basename(requested.replace(/\\/g,'/')).replace(/[\\/:*?"<>|]+/g,'-').trim()||('Pasted image.'+ext);
  if(!/\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(base))base+='.'+ext;
  const picturesDir=path.join(current.root,'pictures');
  await mkdir(picturesDir,{recursive:true});
  const stem=path.basename(base,path.extname(base));const suffix=path.extname(base);let fileName=base;let n=2;
  while(true){try{await stat(path.join(picturesDir,fileName));fileName=stem+' '+n+suffix;n++;}catch{break;}}
  const chunks=[];let total=0;
  for await(const chunk of req){total+=chunk.length;if(total>30*1024*1024)return send(413,{error:'Image exceeds 30 MB limit'});chunks.push(chunk);}
  const buffer=Buffer.concat(chunks);if(!buffer.length)return send(400,{error:'Empty image'});
  await writeFile(path.join(picturesDir,fileName),buffer);
  const rel='pictures/'+fileName;current.attachments=current.attachments||new Map();current.attachments.set(fileName.toLowerCase(),rel);
  return send(200,{ok:true,name:fileName,path:rel,markdown:'![['+fileName+']]'});
 }
 if(url.pathname==='/api/workspace/file'&&req.method==='GET'){
  await boot;if(!current)return send(404,{error:'No workspace open'});
  const name=url.searchParams.get('name');const rel=url.searchParams.get('path')||'';
  let abs;
  if(name){
   const cleaned=name.replace(/\\/g,'/').trim();
   if(cleaned.includes('/')){
    const direct=path.resolve(current.root,cleaned);
    if(direct===current.root||!direct.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
    try{await stat(direct);abs=direct;}catch{}
   }
   if(!abs){const mapped=current.attachments?.get(cleaned.split('/').pop().toLowerCase());if(!mapped)return send(404,{error:'Image not found'});abs=path.resolve(current.root,mapped);}
  }else{
   if(!rel)return send(400,{error:'Missing path'});
   abs=path.resolve(current.root,rel);
  }
  if(abs!==current.root&&!abs.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
  const type=mime[path.extname(abs).toLowerCase()]||'';if(!type.startsWith('image/'))return send(415,{error:'Not an image'});
  try{const data=await readFile(abs);res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);return;}catch{return send(404,{error:'Image not found'});}
 }
 if(url.pathname==='/api/history'&&req.method==='GET'){
  await boot;await queue.catch(()=>{});
  const noteId=url.searchParams.get('note')||'';if(!noteId)return send(400,{error:'Missing note'});
  let key=noteId;let currentNote=null;
  if(current){
   key=resolveHistoryKey(noteId);
   const lib=await buildLibrary();
   currentNote=lib.notes.find(n=>n.id===key)||lib.notes.find(n=>n.id===noteId);
   if(currentNote)key=currentNote.id;
  }else{
   try{const lib=JSON.parse(await readFile(path.join(dir,'library.json'),'utf8'));currentNote=lib.notes.find(n=>n.id===noteId);}catch{}
  }
  if(!currentNote)return send(404,{error:'Note not found'});
  const {file}=historyPathFor(key);
  let history=await readHistoryFile(file,key);
  if(!history.versions.length){await recordSnapshot(key,currentNote,{force:true});history=await readHistoryFile(file,key);}
  return send(200,{note:key,versions:[...history.versions].reverse()});
 }
 if(url.pathname==='/api/history/restore'&&req.method==='POST'){
  if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
  let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1e6)return send(413,{error:'Request too large'});}
  let payload;try{payload=JSON.parse(body);}catch{return send(400,{error:'Invalid request'});}
  const noteId=String(payload.note||'');const versionId=String(payload.versionId||'');
  if(!noteId||!versionId)return send(400,{error:'Missing version'});
  await boot;await queue.catch(()=>{});
  if(current){
   let key=resolveHistoryKey(noteId);
   let lib=await buildLibrary();
   let target=lib.notes.find(n=>n.id===key)||lib.notes.find(n=>n.id===noteId);
   if(!target)return send(404,{error:'Note not found'});
   key=target.id;
   const {file}=historyPathFor(key);const history=await readHistoryFile(file,key);
   const version=history.versions.find(item=>item.id===versionId);if(!version)return send(404,{error:'Version not found'});
   const abs=path.resolve(current.root,key);
   if(abs===current.root||!abs.startsWith(current.root+path.sep))return send(403,{error:'Forbidden'});
   let st;try{st=await stat(abs);}catch{return send(404,{error:'Note file not found'});}
   await writeFile(abs,version.body??'','utf8');
   const meta=await readMeta();meta.notes=meta.notes||{};
   const fileTitle=path.basename(abs).replace(/\.(md|markdown)$/i,'');
   const entry={...(meta.notes[key]||{}),tags:Array.isArray(version.tags)?version.tags:[],status:['Active','On Hold','Completed','Dropped'].includes(version.status)?version.status:'Active',pinned:!!version.pinned};
   if(version.title&&version.title!==fileTitle)entry.title=version.title;else delete entry.title;
   meta.notes[key]=entry;
   await mkdir(path.dirname(metaFile(current.root)),{recursive:true});
   await writeFile(metaFile(current.root)+'.tmp',JSON.stringify(meta,null,2),{mode:0o600});
   await rename(metaFile(current.root)+'.tmp',metaFile(current.root));
   await recordSnapshot(key,{title:version.title,body:version.body,tags:entry.tags,status:entry.status,pinned:entry.pinned},{force:true});
   revision=randomUUID();
   const library=await buildLibrary();
   return send(200,{ok:true,library});
  }
  const libFile=path.join(dir,'library.json');let lib;try{lib=JSON.parse(await readFile(libFile,'utf8'));}catch{return send(404,{error:'Library not found'});}
  const note=lib.notes.find(item=>item.id===noteId);if(!note)return send(404,{error:'Note not found'});
  const {file}=historyPathFor(noteId);const history=await readHistoryFile(file,noteId);
  const version=history.versions.find(item=>item.id===versionId);if(!version)return send(404,{error:'Version not found'});
  note.title=version.title||note.title;note.body=version.body??'';note.tags=Array.isArray(version.tags)?version.tags:note.tags;note.status=['Active','On Hold','Completed','Dropped'].includes(version.status)?version.status:note.status;note.pinned=!!version.pinned;note.updated=Date.now();
  await mkdir(dir,{recursive:true});await writeFile(libFile+'.tmp',JSON.stringify(lib,null,2),{mode:0o600});await rename(libFile+'.tmp',libFile);
  await recordSnapshot(noteId,note,{force:true});
  revision=randomUUID();
  return send(200,{ok:true,library:lib});
 }
 if(url.pathname==='/api/library'){
  await boot;
  if(req.method==='GET'){await queue.catch(()=>{});if(current)return send(200,await buildLibrary());try{return send(200,JSON.parse(await readFile(path.join(dir,'library.json'),'utf8')));}catch(e){if(e.code==='ENOENT')return send(200,null);throw e;}}
  if(req.method==='PUT'){
   if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
   let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>20*1024*1024)return send(413,{error:'Library exceeds 20 MB limit'});}
   let value;try{value=validate(JSON.parse(body));}catch(e){return send(400,{error:e.message});}
   let conflict=false;const expected=req.headers['if-match'];
   const save=queue.catch(()=>{}).then(async()=>{
    if(req.headers['if-match']===undefined||expected!==revision){conflict=true;return;}
    if(current)await saveWorkspace(value);
    else{
     let previousLibrary=null;try{previousLibrary=JSON.parse(await readFile(path.join(dir,'library.json'),'utf8'));}catch{}
     for(const note of value.notes){
      const previous=previousLibrary?.notes?.find(candidate=>candidate.id===note.id);
      if(!previous){await recordSnapshot(note.id,note,{force:true});}
      else{
       const bodyChanged=previous.body!==note.body;
       const metaChanged=previous.title!==note.title||JSON.stringify(previous.tags||[])!==JSON.stringify(note.tags||[])||previous.status!==note.status||!!previous.pinned!==!!note.pinned;
       if(bodyChanged){await recordSnapshot(note.id,previous,{timestamp:previous.updated||Date.now()});await recordSnapshot(note.id,note);}
       else if(metaChanged){await recordSnapshot(note.id,note);}
      }
     }
     await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'library.json.tmp'),JSON.stringify(value,null,2),{mode:0o600});await rename(path.join(dir,'library.json.tmp'),path.join(dir,'library.json'));
    }
    revision=randomUUID();
   });
   queue=save;await save;
   if(conflict)return send(409,{error:'Another tab changed this library. Export a JSON backup of your unsaved work, then reload to get the latest notes.'});
   return send(200,{ok:true});
  }
  return send(405,{error:'Method not allowed'});
 }
 if(req.method!=='GET')return send(405,{error:'Method not allowed'});
 const base=path.join(root,'dist');let file=path.resolve(base,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(base+path.sep)&&file!==base)return send(403,{error:'Forbidden'});
 if(url.pathname==='/')file=path.join(base,'index.html');
 try{const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(data);}catch(e){if(e.code==='ENOENT')return send(404,{error:'App not built. Run npm run build first.'});throw e;}
 }catch(e){console.error(e);send(500,{error:'Unable to read or save library. Check server log.'});}
});
if(process.argv[1]===fileURLToPath(import.meta.url))server.listen(port,'127.0.0.1',()=>console.log('Folio: http://127.0.0.1:'+server.address().port));
