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
server=subprocess.Popen(['node','partnerships/demo.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
server.stdin.write(json.dumps(db));server.stdin.close()
port,code=json.loads(server.stdout.readline())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which("google-chrome"),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1400,'height':970})
 page.set_default_timeout(5000)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 def snap(name):
  page.screenshot(path=str(out/(name+'.png')),full_page=True)
  assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),name+' overflow'
 def click(sel):page.locator(sel).first.click()
 def cmd(name):click('[data-do="'+name+'"]')
 def tab(name):
  if not page.locator('nav [data-id="'+name+'"]').is_visible(): click('nav summary')
  click('nav [data-id="'+name+'"]')
 def save():click('#opsform button[type=submit]');page.locator('#dialog').wait_for(state='hidden')
 try:
  page.goto('http://127.0.0.1:'+str(port)+'/partnerships/')
  page.fill('#password',code);click('#enter');page.wait_for_selector('.task')
  snap('today')
  cmd('draft');click('#closeDialog')
  cmd('later');save()
  tab('crm');snap('crm')
  cmd('record');cmd('log');page.fill('[name=note]','Test');save()
  tab('projects');cmd('newProject');page.fill('[name=title]','World Championship');save()
  cmd('join');cmd('step');save()
  cmd('step');page.select_option('[name=kind]','published');page.fill('[name=views]','1284');page.fill('[name=url]','https://example.org/article');save()
  snap('campaign')
  click('#lang');tab('directory');snap('en');page.fill('#query','estudio');click('.directory [data-action=person]')
  snap('profile')
  with page.expect_download() as job:click('[data-action=report]')
  assert 'Estudio de ajedrez' in job.value.path().read_text()
  tab('trends');snap('topics');click('[data-id=highlights]');click('[data-id=series]')
  tab('agenda');click('[data-action=reason]');click('[data-id=EN]');click('#closeDialog')
  tab('campaign');click('[data-choose]')
  with page.expect_download() as job:click('[data-action=csv]')
  cmd('assignPicks');save()
  tab('team');cmd('invite');page.fill('[name=name]','Test');click('#opsform button[type=submit]');page.wait_for_selector('#officeText')
  click('#closeDialog');cmd('members');page.wait_for_selector('[data-do=revoke]');cmd('revoke');save()
  page.set_viewport_size({'width':390,'height':844})
  for name in ['today','home','directory','trends','campaign','agenda','crm','projects']:
   tab(name);snap('small-'+name)
  tab('home');click('.find [data-action=person]');snap('small-profile')
  page.select_option('#month','2026-09')
  click('#leave');page.wait_for_selector('#gate:visible')
  assert not errors,errors
  print('All checks passed')
 except:
  print('UI errors:',errors)
  if page.locator('#password').count():page.evaluate("document.getElementById('password').value=''")
  if not page.locator('#officeText').count():page.screenshot(path=str(out/'last.png'))
  raise
 finally:b.close();server.terminate()
