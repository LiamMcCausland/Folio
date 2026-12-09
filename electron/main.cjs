const {app,BrowserWindow,session,Menu,dialog,ipcMain}=require('electron');
const {DIALOG_PICK_FOLDER}=require('./ipcChannels.cjs');
const path=require('node:path');const {pathToFileURL}=require('node:url');const {randomUUID}=require('node:crypto');const fs=require('node:fs/promises');
app.setName('Folio');if(process.env.FOLIO_USER_DATA)app.setPath('userData',process.env.FOLIO_USER_DATA);
let server,drain,origin,window,quitting=false;
if(!app.requestSingleInstanceLock()){app.quit();}else{
app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.show();window.focus();}});
app.whenReady().then(async()=>{
process.env.DATA_DIR=path.join(app.getPath('userData'),'data');process.env.FOLIO_TOKEN=randomUUID();
({server,drain,setFolderPicker}=await import(pathToFileURL(path.join(__dirname,'../server.mjs')).href));
setFolderPicker(showFolderPicker);
ipcMain.handle(DIALOG_PICK_FOLDER,showFolderPicker);
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});origin='http://127.0.0.1:'+server.address().port;
const ses=session.defaultSession;ses.setPermissionRequestHandler((wc,permission,callback)=>callback(false));ses.setPermissionCheckHandler(()=>false);
ses.webRequest.onBeforeSendHeaders((details,callback)=>{if(details.url.startsWith(origin+'/'))details.requestHeaders['X-Folio-Token']=process.env.FOLIO_TOKEN;callback({requestHeaders:details.requestHeaders});});
Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Folio',submenu:[{role:'about'},{type:'separator'},{role:'hide'},{role:'hideOthers'},{role:'unhide'},{type:'separator'},{role:'quit'}]},{role:'editMenu'},{role:'viewMenu'},{role:'windowMenu'}]));
await createWindow();app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow();});
}).catch(e=>{dialog.showErrorBox('Folio could not start',e.message);app.quit();});
}
async function createWindow(){
window=new BrowserWindow({width:1440,height:960,minWidth:680,minHeight:540,title:'Folio',backgroundColor:'#252420',...(process.platform==='darwin'?{titleBarStyle:'hiddenInset',trafficLightPosition:{x:16,y:13}}:{titleBarStyle:'hidden',titleBarOverlay:{color:'#1c1c23',symbolColor:'#e6e5ed',height:38}}),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false,preload:path.join(__dirname,'preload.cjs')}});
window.webContents.setWindowOpenHandler(()=>({action:'deny'}));for(const event of ['will-navigate','will-redirect','will-frame-navigate'])window.webContents.on(event,(e,url)=>{if(typeof url==='string'&&!url.startsWith(origin+'/'))e.preventDefault();});
window.webContents.on('will-prevent-unload',()=>{dialog.showMessageBox(window,{type:'warning',message:'Your changes are still saving.',detail:'Keep Folio open until “Saved locally” appears. If saving fails, export a JSON backup.',buttons:['Keep open']});});
await window.loadURL(origin+'/');window.on('closed',()=>{window=null;});
}
async function showFolderPicker(){
 const options={properties:['openDirectory','createDirectory']};
 const result=window?await dialog.showOpenDialog(window,options):await dialog.showOpenDialog(options);
 return result.canceled||!result.filePaths.length?null:result.filePaths[0];
}
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
app.on('before-quit',e=>{
 if(quitting)return;
 quitting=true;e.preventDefault();
 const stop=()=>{if(server){server.close(async()=>{await drain();app.quit();});}else app.quit();};
 const windows=BrowserWindow.getAllWindows();
 if(!windows.length)return stop();
 let remaining=windows.length;
 // Wait for every window to finish closing (and saving) before stopping the server.
 for(const w of windows){w.once('closed',()=>{if(--remaining===0)stop();});w.close();}
});
