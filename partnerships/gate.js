// Composed with the existing Pages worker by bundle.cjs. No passphrase or content key on the server.
const TEAM_ORIGIN = 'https://chess-creator-intelligence.pages.dev';
const TEAM = /*SEALED_MANIFEST*/null;
const HISTORY = /*SEALED_HISTORY*/null;
const archiveKey = artifact => 'cci:partnerships:v1:'+artifact.sha256;
const teamHeaders = {
  'Cache-Control':'private, no-store, max-age=0',
  'X-Robots-Tag':'noindex, nofollow, noarchive',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};
const teamHash = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const teamResponse = (status,body=null,type='text/plain')=>new Response(body,{status,headers:{...teamHeaders,'Content-Type':type}});
const updatesPrefix=()=> 'cci:reports:additions:1:'+TEAM.sha256+':';
async function reportResponse(store,ideas,updates=false){
    const file=await store.get(archiveKey(TEAM),'arrayBuffer');
    if(!file||file.byteLength!==TEAM.size)return teamResponse(503);
    // Older clients still get the exact original encrypted payload.
    const editorial=/*SEALED_EDITORIAL*/"";
    if((editorial&&ideas)||updates){
      const parts=[file],layout=[];
      if(editorial&&ideas)parts.push(Uint8Array.from(atob(editorial),c=>c.charCodeAt(0)));
      if(updates&&store.list){
       const prefix=updatesPrefix();
       const page=await store.list({prefix,limit:60});
       if(!page.list_complete)return teamResponse(503);
       for(const {name} of page.keys){
        const bytes=await store.get(name,'arrayBuffer');
        if(!bytes||!name.startsWith(prefix))return teamResponse(503);
        layout.push([name.slice(prefix.length),bytes.byteLength]);parts.push(bytes);
       }
      }
      // A pinned backfill shares the edition's key and update format. An
      // owner upload for the same month always takes precedence.
      if(updates&&HISTORY){
        const history=await store.get(archiveKey(HISTORY),'arrayBuffer');
        // Keep the installed edition available during the KV replication window.
        if(history){
          if(history.byteLength!==HISTORY.size)return teamResponse(503);
          const added=new Set(layout.map(([month])=>month));
          let offset=0;
          for(const [month,n] of HISTORY.layout){
            if(!added.has(month)){
              layout.push([month,n]);
              parts.push(new Uint8Array(history,offset,n));
            }
            offset+=n;
          }
        }
      }
      const res=teamResponse(200,new Blob(parts),'application/octet-stream');
      res.headers.set('X-Edition-Bytes',String(TEAM.size));
      res.headers.set('X-Update-Layout',JSON.stringify(layout));
      res.headers.set('X-Archive-Id',TEAM.sha256);
      return res;
    }
    return teamResponse(200,file,'application/octet-stream');
}
async function teamAccess(req,env,url){
  const path=url.pathname;
  const workspace=path==='/partnerships/team'||path.startsWith('/partnerships/team/')||
    path==='/api/partnerships/team'||path==='/api/partnerships/job';
  const origin=workspace&&env.TEAM_ORIGIN?env.TEAM_ORIGIN:TEAM_ORIGIN;
  if(url.origin!==origin){
    if(workspace&&path==='/partnerships/team/'&&req.method==='GET'&&url.origin===TEAM_ORIGIN&&
      /^https:\/\/[a-z0-9.-]+$/.test(origin))return Response.redirect(origin+path,302);
    return teamResponse(404);
  }
  if(!path.startsWith('/api/')){
    if(!['GET','HEAD'].includes(req.method))return teamResponse(405);
    const teamPage=/^\/partnerships\/team(?:\/(?:index\.html|desk\.css|(?:desk|client|contract|domain|reports)\.js)?)?$/.test(path);
    const preview=/^\/partnerships\/demo(?:\/(?:index\.html|desk\.css|(?:entry|preview)\.js)?)?$/.test(path);
    const ownerPage=/^\/partnerships\/personal(?:\/(?:index\.html|desk\.css|(?:desk|client|contract|domain|reports|archive|reader|sideqik|private-access)\.js)?)?$/.test(path);
    if(!teamPage&&!preview&&!ownerPage&&!['/partnerships','/partnerships/','/partnerships/index.html','/partnerships/app.css','/partnerships/model.js','/partnerships/app.js','/partnerships/access.js','/partnerships/language.js','/partnerships/updates.js','/partnerships/video.js','/partnerships/video-analysis.js','/partnerships/facefinder.bin','/partnerships/batch.js','/partnerships/learning.js'].includes(path))return teamResponse(404);
    const asset=await env.ASSETS.fetch(req);
    const res=new Response(asset.body,asset);
    for(const [k,v] of Object.entries(teamHeaders))res.headers.set(k,v);
    if(!teamPage&&!preview)res.headers.set('Content-Security-Policy',teamHeaders['Content-Security-Policy']+'; media-src blob:');
    return res;
  }
  if(req.method!=='POST')return teamResponse(405);
  if(path==='/api/partnerships/capture')return captureLearning(req,env);
  if(path==='/api/partnerships/personal')return personalApi(req,env);
  if(path==='/api/partnerships/team'||path==='/api/partnerships/job')return teamApi(req,env,path.endsWith('/job'));
  const store=env.TIKTOK_STORE;
  if(path==='/api/partnerships/open'){
    if(req.headers.get('Origin')!==TEAM_ORIGIN || req.headers.get('Content-Type')!=='application/octet-stream')return teamResponse(403);
    if(req.headers.get('Content-Length')!=='32')return teamResponse(401);
    const proof=await req.arrayBuffer();
    if(proof.byteLength!==32||!safeEqual(await teamHash(proof),TEAM.verifier))return teamResponse(401);
    // The preview has no session, KV read, real account data or team credentials.
    if(req.headers.get('X-Workspace-Demo')==='1')return teamResponse(200,JSON.stringify({
      names:['Aurora','Bruno','Celia','Dani','Elo','Fran','Gala','Hugo','Inés']
    }),'application/json');
    if(req.headers.get('X-Report-Learning')==='1')return readLearning(env);
    return reportResponse(store,req.headers.get('X-Report-Ideas')==='1',req.headers.get('X-Report-Updates')==='1');
  }
  // Release job can install only the exact, pre-encrypted artifact pinned to this deployment.
  if(path==='/api/partnerships/install'){
    if(!env.TIKTOK_ADMIN_KEY||!safeEqual(req.headers.get('Authorization'),'Bearer '+env.TIKTOK_ADMIN_KEY))return teamResponse(403);
    const release=req.headers.get('X-Release');
    const target=[TEAM,HISTORY].find(x=>x&&x.sha256===release);
    if(!target)return teamResponse(409);
    if(target===TEAM&&req.headers.get('X-Private-Check')==='1')return teamResponse(await privateCheck(env)?200:503);
    if(target===TEAM&&req.headers.get('X-Team-Check')==='1')return checkTeamSetup(env);
    const key=archiveKey(target);
    const file=await store.get(key,'arrayBuffer');
    if(file&&file.byteLength===target.size&&await teamHash(file)===release)return teamResponse(200,release);
    if(req.headers.get('Content-Length')!==String(target.size))return teamResponse(428);
    const data=await req.arrayBuffer();
    if(data.byteLength!==target.size||await teamHash(data)!==release)return teamResponse(400);
    await store.put(key,data);
    return teamResponse(202);
  }
  return teamResponse(404);
}
export default {
  async fetch(req,env,ctx){
    const url=new URL(req.url);
    if(url.pathname==='/partnerships'||url.pathname.startsWith('/partnerships/')||url.pathname.startsWith('/api/partnerships/')){
      try { return await teamAccess(req,env,url) } catch { return teamResponse(503) }
    }
    if(env.TEAM_ORIGIN&&env.TEAM_ORIGIN!==TEAM_ORIGIN&&url.origin===env.TEAM_ORIGIN){
      if(url.pathname==='/')return Response.redirect(url.origin+'/partnerships/team/',302);
      return teamResponse(404);
    }
    return baseWorker.fetch(req,env,ctx);
  }
};
