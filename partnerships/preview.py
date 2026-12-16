# Isolated synthetic browser check. No real credentials or reports.
from playwright.sync_api import sync_playwright
from pathlib import Path
import gzip, json, os, shutil, subprocess
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import threading
out=Path('preview')
out.mkdir(exist_ok=True)
db={'version':1,'months':{},'topics':['Aperturas','Finales','Táctica y retos','Actualidad','Figuras','Blitz','Clases','Humor','Otros temas']}
for j in range(12):
 k='2025-12' if j==0 else f"2026-{j:02}"
 a=[]
 for i,n in enumerate(['Estudio de ajedrez','Ajedrez con Ana','El tablero','Juega con Pedro','Taller de mates','Entrena tus finales','Aprende hoy']):
  ps=[]
  for t in range(25):
   ps.append([((t*i+i+j)%9 if t>=7 else j%4),n,'youtube' if t<15 else 'instagram',1780000000+t,'https://example.org/'+str(t),'Vídeo',int((14358*(i+1)+100*t)*(14 if t==0 else 1)*(.5+((j*7)%13)/15)),500,None,None,None,None,'Tres formas de entrenar finales con un tablero'])
  ps.append([-2,n,'twitch',1780000000,'https://example.org/','Directo',None,None,1000+j*4,111,450,None,'Reto en directo'])
  a.append({'n':n+' García','channel':n,'market':'ES','why':'Programa ES','ps':ps})
 db['months'][k]={'date':'2026-12-16','rows':a}
salt='01'*16
proof,body=subprocess.check_output(['node','-e',"""const c=require('node:crypto'),k=c.pbkdf2Sync('demo',Buffer.alloc(16,1),600000,64,'sha256'),iv=Buffer.alloc(12,2),enc=c.createCipheriv('aes-256-gcm',k.subarray(32),iv);
enc.setAAD(Buffer.from('CCI/partnerships/1'));process.stdout.write(Buffer.concat([k.subarray(0,32),iv,enc.update(require('node:fs').readFileSync(0)),enc.final(),enc.getAuthTag()]));"""],input=gzip.compress(json.dumps(db).encode())),None
proof,body=proof[:32],proof[32:]
class Test(BaseHTTPRequestHandler):
 def do_GET(self):
  if not self.path.startswith('/partnerships/'):self.send_error(404);return
  name=self.path.split('/')[-1] or 'index.html'
  if name not in ['index.html','app.js','app.css','model.js']:self.send_error(404);return
  self.send_response(200);self.send_header('Content-type',{'js':'application/javascript','css':'text/css','html':'text/html'}[name.split('.')[-1]])
  self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
  self.end_headers();self.wfile.write(Path('partnerships',name).read_bytes().replace(b'PUBLIC_SALT',salt.encode()))
 def do_POST(self):
  ok=self.path=='/api/partnerships/open' and self.rfile.read(int(self.headers['content-length']))==proof
  self.send_response(200 if ok else 401);self.send_header('Content-type','application/octet-stream');self.end_headers()
  if ok:self.wfile.write(body)
server=ThreadingHTTPServer(('127.0.0.1',0),Test)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which("google-chrome"),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1400,'height':970})
 page.set_default_timeout(6000)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('console',lambda msg:print(msg.text[:240]) if msg.type=='error' else None)
 def snap(name):
  page.screenshot(path=str(out/(name+'.png')),full_page=True)
  assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),name+' overflow'
 def click(sel):page.locator(sel).first.click()
 def tab(name):click('nav [data-id="'+name+'"]')
 try:
  page.goto('http://127.0.0.1:'+str(server.server_port)+'/partnerships/')
  snap('login')
  for pw in ['wrong','demo']:
   page.fill('#password',pw);click('#enter')
   page.wait_for_selector('#warning:not(:empty)' if pw=='wrong' else '#space:visible')
  snap('summary')
  page.fill('#query','estudio');click('.find [data-action=person]')
  snap('profile')
  with page.expect_download() as job:click('[data-action=report]')
  assert 'Estudio de ajedrez' in job.value.path().read_text()
  click('[data-action=back]')
  tab('directory');page.fill('#query','');snap('directory')
  with page.expect_download() as job:click('[data-action=zip]')
  tab('trends');snap('topics');click('[data-id=highlights]');click('[data-id=series]')
  tab('agenda');click('[data-action=reason]');click('[data-id=EN]');click('#closeDialog')
  tab('campaign');click('[data-choose]')
  with page.expect_download() as job:click('[data-action=csv]')
  page.set_viewport_size({'width':390,'height':844})
  for name in ['home','directory','trends','campaign','agenda']:
   tab(name);snap('small-'+name)
  tab('home');click('.find [data-action=person]');snap('small-profile')
  page.select_option('#month','2026-09')
  click('#leave');page.wait_for_selector('#gate:visible')
  assert not errors,errors
  print('All local checks passed')
  page.set_viewport_size({'width':1440,'height':930})
  page.set_default_timeout(18000)
  base='https://chess-creator-intelligence.pages.dev'
  page.goto(base+'/',wait_until='domcontentloaded')
  click('nav#mainNav details:has(a[href="/partnerships/"]) summary')
  click('nav#mainNav a[href="/partnerships/"]')
  page.wait_for_url(base+'/partnerships/')
  page.wait_for_selector('#gate:visible')
  snap('published-gate')
  assert not page.locator('#space').is_visible()
  page.fill('#password','synthetic-negative-test')
  with page.expect_response(base+'/api/partnerships/open') as result:
   click('#enter')
  response=result.value
  print('Live browser login, intentional bad password',response.status,'origin',response.request.headers.get('origin'))
  assert response.status==401 and not response.body()
  page.get_by_text('Contraseña incorrecta.',exact=False).wait_for()
  assert not page.locator('#space').is_visible()
  print('Navigation and live browser denial verified')

 except:
  print('UI errors:',errors)
  page.screenshot(path=str(out/'last.png'))
  raise
 finally:b.close()
