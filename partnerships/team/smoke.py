"""Run against demo.mjs, never against a live team."""
from pathlib import Path
from playwright.sync_api import sync_playwright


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
    act('manage')
    act('approve')
    assert 'Publicaron' in page.inner_text('tbody')
    assert 'Recibido' in page.inner_text('thead')
    tab('advisor')
    assert 'Cinco ideas' in page.inner_text('main')
    act('record')
    tab('impact')
    tab('scout')
    act('adopt')
    act('lang')
    tab('today')
    assert 'Today' in page.inner_text('main')
    page.set_viewport_size({'width':390,'height':844})
    for name in ('today','crm','campaigns','advisor','impact','scout'):
        tab(name)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
    page.select_option('#market','EN')
    page.wait_for_selector('text=DEMO · Viewer',state='attached')
    assert not page.locator('[data-a=contact]').count()
    page.goto('http://127.0.0.1:4173/partnerships/')
    click('.demoLink')
    assert 'Demo del equipo' in page.inner_text('h1')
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
    assert 'Mi panel' in page.inner_text('h1')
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
    assert 'Partnerships' in page.inner_text('h1')
    print('Browser · individual access, contact and campaign persistence, mobile, session exit OK')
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
