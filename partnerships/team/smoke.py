"""Run against demo.mjs, never against a live team."""
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

# Exercise the exact unattended decoder on the same tiny synthetic fixture used below.
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import capture
import time
assert capture.media_key({'username':'other','media_type':'VIDEO','media_product_type':'REELS','permalink':'https://www.instagram.com/reel/abc123/'}) is None
assert not capture.trusted('https://cdninstagram.com.somewhere.invalid/vid.mp4')
assert capture.trusted('https://scontent.cdninstagram.com/example')
measured=capture.measure(Path('partnerships/team/video-test.webm').read_bytes(),time.monotonic()+25,'video/webm')
assert measured[1:4]==[18,8,0],measured
print('Browser · unattended owner capture and exact local measurement OK')

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    page = browser.new_page(locale='es-ES', viewport={'width': 1360, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: print(m.text[:160]) if m.type == 'error' else None)
    page.set_default_timeout(3500)
    page.goto('http://127.0.0.1:4173/partnerships/')
    assert page.locator('#password').get_attribute('type') == 'password'
    assert page.locator('.teamLink').is_visible()
    page.fill('#password','synthetic-invalid-example')
    with page.expect_response('**/api/partnerships/open') as denied:
        page.click('#enter')
    assert denied.value.status == 401
    page.get_by_text('Contraseña incorrecta.', exact=False).wait_for()
    assert page.input_value('#password') == ''
    assert not page.locator('#space').is_visible()
    page.set_viewport_size({'width':360,'height':800})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('.teamLink')
    page.set_viewport_size({'width':1360,'height':850})
    def click(selector):
        page.locator(selector).first.click()
    def act(name):
        if name in ('contact', 'add', 'approve', 'record', 'adopt'):
            with page.expect_response('**/api/partnerships/team') as response:
                click(f'button[data-a="{name}"]')
            assert response.value.ok
            page.wait_for_timeout(120)
        else:
            click(f'button[data-a="{name}"]')
    def tab(name):
        click(f'nav [data-id="{name}"]')
    def submit(form):
        with page.expect_response('**/api/partnerships/team') as response:
            click(f'#{form} button:not([type=button])')
        assert response.value.ok
        page.wait_for_timeout(120)
    def tasks():
        page.locator('.task').first.wait_for()
        assert page.locator('.task').count() == 5
    tasks()
    act('draft')
    assert page.locator('textarea').input_value().startswith('¡Hola')
    click('.close')
    act('snooze')
    submit('later')
    tasks()
    act('contact')
    tasks()
    act('person')
    click('summary')
    page.fill('#profile [name=owner]','Tester')
    submit('profile')
    page.fill('#log textarea','<img src=x onerror=alert()>')
    submit('log')
    assert not page.locator('article img').count()
    tab('crm')
    assert 'Tester' in page.inner_text('main')
    tab('campaigns')
    act('create')
    page.fill('#create [name=name]','QA Mundial')
    page.fill('#create [name=terms]','#chess')
    click('[value=instagram]')
    submit('create')
    act('add')
    for stage in ('contacted', 'received'):
        act('manage')
        page.select_option('#stage select', stage)
        submit('stage')
    act('manage')
    assert 'Recibido' in page.inner_text('#modal')
    page.select_option('#stage select', 'accepted')
    submit('stage')
    click('[data-a=participantFilter][data-id=pending]')
    act('manage')
    submit('commitment')
    with page.expect_download() as file:
        act('pipelineCSV')
    assert 'QA Mundial' in file.value.path().read_text()
    click('[data-a=participantFilter][data-id=all]')
    act('manage')
    act('approve')
    assert 'Publicaron' in page.inner_text('tbody')
    assert 'Recibido' in page.inner_text('thead')
    tab('advisor')
    assert 'Cinco ideas' in page.inner_text('main')
    with page.expect_download() as file:
        act('downloadPlan')
    content = file.value.path().read_text()
    assert 'Cinco ideas' in content and 'Tester' not in content and 'Seguimiento interno' not in content
    page.select_option('#ideaChoice','2')
    act('record')
    assert 'Resultados de los experimentos' in page.inner_text('main')
    assert not page.locator('[data-a=record]').count()
    tab('impact')
    tab('scout')
    act('adopt')
    act('lang')
    tab('today')
    assert 'Today' in page.inner_text('main')
    page.set_viewport_size({'width':390,'height':844})
    for name in ('today','crm','campaigns','advisor','impact','scout','directory'):
        tab(name)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
    page.select_option('#market','EN')
    page.wait_for_selector('text=DEMO · Viewer',state='attached')
    assert not page.locator('[data-a=contact]').count()
    page.goto('http://127.0.0.1:4173/partnerships/')
    click('.demoLink')
    expect(page.locator('.loginCard h1')).to_have_text('Demo del equipo')
    assert not page.locator('#space').count()
    page.fill('#password','invalid-demo')
    click('#enter')
    page.get_by_text('Contraseña incorrecta.', exact=False).wait_for()
    assert not page.locator('.task').count()
    requests = []
    page.on('request', lambda r: requests.append((r.method,r.url)))
    def trial():
        page.fill('#password','only-local-fake-data')
        click('#enter')
        tasks()
        assert page.locator('.sampleNotice').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    trial()
    tab('campaigns')
    act('campaign')
    act('manage')
    page.select_option('#stage select', 'received')
    click('#stage button')
    assert 'Recibido' in page.inner_text('tbody')
    tab('today')
    click('[data-a=contact]')
    assert page.locator('.task').count() == 4
    page.reload()
    assert page.locator('#password').is_visible()
    trial()
    assert [url for method,url in requests if method=='POST'] == ['http://127.0.0.1:4173/api/partnerships/open']*2
    assert all(url.startswith('http://127.0.0.1:4173/') for method,url in requests)
    print('Browser · demo credentials, isolated state, reload and no external requests OK')
    page.goto('http://127.0.0.1:4173/partnerships/')
    click('.ownerLink')
    expect(page.locator('.loginCard h1')).to_have_text('Mi panel')
    page.fill('#password','only-local-fake-data')
    click('#enter')
    page.get_by_text('Usa tu clave personal.', exact=False).wait_for()
    def owner():
        page.fill('#password','CCI2-'+'z'*43)
        click('#enter')
        tasks()
        assert page.get_by_text('Espacio personal', exact=False).is_visible()
    owner()
    first = page.locator('.task').first.locator('h3').inner_text().split('. ',1)[1]
    with page.expect_response('**/api/partnerships/personal') as contact:
        click('[data-a=contact]')
    assert contact.value.ok
    page.reload()
    owner()
    assert all(first != item.split('. ',1)[1] for item in page.locator('.task h3').all_text_contents())
    tab('crm')
    click('[data-a=person]')
    assert page.locator('textarea[name=note],textarea[name=interests]').count()==0
    tab('campaigns')
    act('create')
    page.fill('#create [name=name]','Temporary smoke test')
    with page.expect_response('**/api/partnerships/personal') as created:
        click('#create button:not([type=button])')
    assert created.value.ok
    page.reload()
    owner()
    tab('campaigns')
    assert 'Temporary smoke test' in page.inner_text('main')
    for name in ('today','crm','campaigns','advisor','impact','scout'):
        tab(name)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
    page.locator('#tools a').click()
    expect(page.locator('.loginCard h1')).to_have_text('Partnerships')
    print('Browser · individual access, contact and campaign persistence, mobile, session exit OK')

    # Read-only monthly reports. The loopback server encrypts a tiny synthetic edition.
    base = 'http://127.0.0.1:4173/partnerships/'
    page.goto(base + '?lang=en')
    assert page.inner_text('#enter') == 'View reports'
    assert page.locator('.teamLink').get_attribute('href').endswith('?lang=en')
    assert page.locator('#reveal').get_attribute('aria-label') == 'Show password'
    page.fill('#password','invalid-demo')
    click('#enter')
    page.get_by_text('Incorrect password.', exact=False).wait_for()
    def language(code):
        click(f'.locale:visible button[lang="{code}"]')
        assert page.locator('html').get_attribute('lang') == code
        assert page.locator(f'.locale:visible button[lang="{code}"]').get_attribute('aria-pressed') == 'true'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    language('es')
    assert 'Contraseña incorrecta.' in page.inner_text('#warning')
    page.fill('#password','only-local-fake-data')
    language('en')
    click('#enter')
    page.wait_for_selector('#space:not([hidden])')
    assert page.inner_text('#page') == 'Monthly overview'
    assert 'November 2026' in page.inner_text('#source')
    assert page.input_value('#market') == 'ES'
    assert page.input_value('#password') == ''
    page.select_option('#market','FR')
    page.select_option('#network','youtube')
    page.select_option('#month','2026-10')
    def section(key):
        click(f'#tabs [data-id="{key}"]')
    section('directory')
    page.fill('#query','Sample FR')
    assert 'Videos' in page.evaluate("""getComputedStyle(document.querySelector('.directory td[data-label]'),'::before').content""")
    click('#result .person')
    click('.profile summary')
    assert 'FR program' in page.inner_text('.profile details')
    assert 'Video ≤3 min' in page.inner_text('main#desk')
    click('.ownStudy summary')
    assert '18 posts with views' in page.inner_text('.ownStudy')
    click('.ownStudy summary')
    language('es')
    assert page.inner_text('#page') == 'Informe individual'
    assert 'Programa FR' in page.inner_text('.profile details')
    assert page.locator('.profile details').evaluate('(e)=>e.open')
    click('[data-action=videoPost]')
    assert 'Análisis audiovisual' in page.inner_text('#avTitle')
    assert 'Sample FR' in page.inner_text('.avContext')
    page.keyboard.press('Escape')
    assert not page.locator('#videoReview').count()
    language('en')
    assert page.inner_text('#page') == 'Creator report'
    assert [page.input_value('#'+k) for k in ('market','network','month')] == ['FR','youtube','2026-10']
    click('[data-action=reason]')
    assert page.input_value('#draft').startswith('Hi user2!')
    assert page.locator('[data-action=angle]').count()==3
    page.fill('#draft','draft kept in this tab')
    click('[data-action=angle][data-id="1"]')
    assert page.input_value('#draft')!='draft kept in this tab'
    click('[data-action=angle][data-id="0"]')
    assert page.input_value('#draft')=='draft kept in this tab'
    click('[data-action=language][data-id=ES]')
    assert page.input_value('#draft').startswith('¡Hola')
    click('[data-action=language][data-id=EN]')
    assert page.input_value('#draft')=='draft kept in this tab'
    # Synthetic five-second VP8/Opus fixture. Solid red changes to blue at 1.8 s.
    # The only HTTP request during analysis is the same-origin static detector.
    before_review = len(requests)
    click('[data-action=videoDraft]')
    assert 'Opening 0' in page.inner_text('.avContext')
    page.set_input_files('#avFile',{'name':'bad.mp4','mimeType':'video/mp4','buffer':b'invalid video'})
    expect(page.locator('#avStatus')).to_contain_text('Could not read')
    page.set_input_files('#avFile','partnerships/team/video-test.webm')
    page.locator('#avIdeas .avItem').first.wait_for(timeout=20000)
    print('Browser · synthetic video measurements',page.inner_text('#avIdeas')[:330])
    assert '00:01.8' in page.inner_text('#avIdeas')
    assert 'Sound from 00:00.8' in page.inner_text('#avIdeas')
    assert page.locator('#avOpening img').count()==4
    click('#avOpening [data-seek="1"]')
    assert page.locator('#avViewer video').evaluate('v=>v.currentTime')==1
    click('#avOpening [data-seek="0"]')
    assert '0 of ' in page.inner_text('#avIdeas')
    click('#avStoryTools summary')
    page.set_input_files('#avSub',{'name':'demo.srt','mimeType':'text/plain','buffer':
        b'1\n00:00:00,000 --> 00:00:01,000\nFirst move\n\n2\n00:00:03,600 --> 00:00:04,900\nBut can the rook win?'})
    page.fill('#avTerms','rook')
    expect(page.locator('#avIdeas')).to_contain_text('First matching caption at 00:03.6')
    click('[data-mark=hook]')
    click('#avViewer [data-seek="3"]')
    click('[data-mark=answer]')
    assert 'Key moment at 00:03.0' in page.inner_text('#avIdeas')
    click('#avCamera summary')
    page.locator('[data-face]').first.select_option('yes')
    assert 'Creator in 1 of 1 reviewed' in page.inner_text('#avIdeas')
    for width in (320,390,1100):
        page.set_viewport_size({'width':width,'height':820})
        assert page.locator('#videoReview').evaluate('(d)=>d.scrollWidth<=d.clientWidth'),width
    with page.expect_download() as file:
        click('#avDownload')
    report=file.value.path().read_text()
    assert 'Sample FR' in report and 'But can the rook win?' in report and 'data:image' not in report
    click('#avIdeas [data-use]')
    assert not page.locator('#videoReview').count()
    assert page.input_value('#draft').startswith('draft kept in this tab\n\n')
    click('[data-action=language][data-id=ES]')
    assert '¿Probamos a llevar el sonido de 00:00.8' in page.input_value('#draft')
    assert 'Sound from 00:00.8' in page.inner_text('.avSource')
    click('[data-action=language][data-id=EN]')
    assert 'Could we bring the sound at 00:00.8' in page.input_value('#draft')
    network=[(m,u) for m,u in requests[before_review:] if u.startswith('http')]
    assert network==[('GET',base+'facefinder.bin')],network
    print('Browser · local video analysis, captions, camera, responsive layout, private export and draft OK')
    click('[data-action=original]')
    assert page.input_value('#draft').startswith('Hi user2!')
    assert 'Sound from' not in page.inner_text('.avSource')
    click('.marketStudy summary')
    assert 'three' in page.inner_text('.marketStudy')
    click('#closeDialog')
    with page.expect_download() as file:
        click('[data-action=report]')
    assert file.value.suggested_filename.endswith('2026-10_EN.html')
    assert 'Your chess month' in file.value.path().read_text()
    click('[data-action=back]')
    assert page.input_value('#query') == 'Sample FR'
    with page.expect_download() as file:
        click('[data-action=zip]')
    import zipfile
    with zipfile.ZipFile(file.value.path()) as archive:
        assert len(archive.namelist()) == 1
        assert b'Your chess month' in archive.read(archive.namelist()[0])
    page.select_option('#month','2026-11')
    section('trends')
    assert 'Openings' in page.inner_text('.topics')
    assert 'Show the first move' in page.inner_text('.topics .idea')
    for key in ('highlights','series'):
        click(f'[data-action=sub][data-id="{key}"]')
        assert 'November' in page.inner_text('#source')
    section('agenda')
    click('.learning summary')
    assert '0 analyzed videos matched' in page.inner_text('.learnStats'),page.inner_text('.learnStats')
    click('.avStandalone')
    assert not page.locator('.avContext').count()
    page.set_input_files('#avFile','partnerships/team/video-test.webm')
    click('#avClose')
    assert not page.locator('#videoReview').count()
    assert 'View suggestion' in page.inner_text('.agendaRow')
    assert page.inner_text('.agendaLead')
    click('[data-action=reason]')
    assert page.input_value('#draft').startswith('Hi user2!')
    for width in (320,390,1100):
        page.set_viewport_size({'width':width,'height':820})
        for i in range(3):
            click(f'[data-action=angle][data-id="{i}"]')
            assert page.locator('dialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth'),(width,i)
            assert len(page.input_value('#draft'))>35
    click('#closeDialog')
    print('Browser · creator-specific outreach, ES/EN edits, reset, method and mobile dialog OK')
    page.set_viewport_size({'width':390,'height':844})
    section('campaign')
    click('[data-choose]')
    language('es')
    language('en')
    assert page.is_checked('[data-choose]')
    with page.expect_download() as file:
        click('[data-action=csv]')
    assert file.value.path().read_text(encoding='utf-8-sig').startswith('"Month","Market","Creator"')
    click('[data-action=method]')
    assert page.inner_text('#modalHeading') == 'How to read the reports'
    click('#closeDialog')
    for width in (320,390,1100,1440):
        page.set_viewport_size({'width':width,'height':830})
        for key in ('home','directory','trends','agenda','campaign'):
            section(key)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,key)
    click('#leave')
    page.wait_for_selector('#gate:visible')
    page.goto(base)
    assert page.inner_text('#enter') == 'View reports'
    assert page.evaluate('Object.values(localStorage)') == ['en']
    assert not page.is_visible('#space')
    page.goto(base+'?lang=es')
    assert page.inner_text('#enter') == 'Ver informes'
    page.goto(base+'?lang=en')
    click('.demoLink')
    expect(page.locator('.loginCard h1')).to_have_text('Team demo')
    trial()
    assert 'Today' in page.inner_text('main')
    page.goto(base)
    click('.ownerLink')
    expect(page.locator('.loginCard h1')).to_have_text('My workspace')
    page.fill('#password','CCI2-'+'z'*43)
    click('#enter')
    tasks()
    assert 'Today' in page.inner_text('main')
    print('Browser · bilingual sign-in, read-only reports, language persistence, drafts, downloads, campaigns, mobile OK')
    tab('directory')
    act('unassigned')
    page.locator('#clue').wait_for(state='visible')
    assert page.input_value('#market') == 'OT'
    page.select_option('#clue','EN')
    page.select_option('#programFilter','unknown')
    assert page.input_value('#clue') == 'EN'
    act('assign')
    page.select_option('#assign select','ES')
    click('#assign button')
    page.get_by_text('Market updated',exact=False).wait_for()
    tab('imports')
    act('learning')
    page.locator('#batch').wait_for()
    assert 'Awaiting capture' in page.inner_text('#ownerStatus')
    page.set_input_files('#batchFiles',[
        {'name':name,'mimeType':'video/webm','buffer':Path('partnerships/team/video-test.webm').read_bytes()}
        for name in ('youtube_clip2026110_0.webm','unknown.webm')])
    expect(page.locator('#matches summary')).to_contain_text('1 ready out of 2')
    assert page.locator('#runBatch').is_disabled()
    page.check('#authorized')
    click('#runBatch')
    expect(page.locator('#batchStatus')).to_contain_text('1 saved',timeout=20000)
    click('#batchClose')
    page.locator('#batch').wait_for(state='detached')
    sample = b'Name,Username,Network,Timestamp,URL,Post Type,Video views,Text\nSample ES,user0,youtube,2026-09-04,https://example.org/news,video,123,Chess news\n'
    page.set_input_files('#exportFile',{'name':'sample.csv','mimeType':'text/csv','buffer':sample})
    page.check('#publish input')
    click('#publish button')
    page.get_by_text('2026-09 published',exact=False).wait_for()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(base+'?lang=en')
    page.fill('#password','only-local-fake-data')
    click('#enter')
    page.wait_for_selector('#month option[value="2026-09"]',state='attached')
    assert not page.locator('#market option[value=OT]').count()
    page.select_option('#market','ES')
    page.select_option('#month','2026-11')
    section('agenda')
    click('.learning summary')
    assert '1 analyzed videos matched' in page.inner_text('.learnStats'),page.inner_text('.learnStats')
    click('[data-action=reason]')
    assert 'Analyzed video' in page.inner_text('.evidence')
    click('#closeDialog')
    print('Browser · authorized batch, exact matching and persisted editorial evidence OK')
    assert all(url.startswith(('http://127.0.0.1:4173/','blob:http://127.0.0.1:4173/')) for method,url in requests)
    print('Browser · identity review, market reassignment, import worker and encrypted monthly update OK')
    page.goto(Path('Partnerships-Demo.html').resolve().as_uri())
    tasks()
    click('[data-a=contact]')
    tab('crm')
    assert 'Dani' in page.inner_text('main')
    tab('campaigns')
    act('campaign')
    act('manage')
    assert page.locator('#modal').is_visible()
    assert not errors, errors
    print('Browser · daily queue, CRM, campaigns, advisor, mobile and language OK')
    browser.close()
