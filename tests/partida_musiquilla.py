"""Musiquilla: partida a 4 con tele (DJ que rota, robo, saltar, comprar, otro DJ, llegar tarde), 2 equipos con un móvil cada uno,
DJ fijo, y la tele llena con 10 jugadores.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_musiquilla.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, json, subprocess, urllib.parse
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAZO = {c['id']: c for c in json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e', "import('./src/juegos/musiquilla/canciones.js').then((m) => console.log(JSON.stringify(m.CANCIONES)))"], cwd=RAIZ))}
errors = []

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' and 'musiquilla' in m.text else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

# Lee o cambia la sala directamente en la base de datos del modo demo
def base(p, code, js='', x=None):
    return p.evaluate('''([c, js, x]) => new Promise((ok) => { const q = indexedDB.open('biblioteca-demo', 1); q.onsuccess = () => {
      const t = q.result.transaction('kv', 'readwrite'); const s = t.objectStore('kv'); const g = s.get('tree'); let r;
      g.onsuccess = () => { const a = g.result; if (js) { new Function('r', 'x', js)(a.rooms[c], x); s.put(a, 'tree'); } r = JSON.parse(JSON.stringify(a.rooms[c])); };
      t.oncomplete = () => { if (js) new BroadcastChannel('biblioteca-demo').postMessage('change'); ok(r); }; }; })''', [code, js, x])

def hueco(linea, anio):  # primer hueco bueno y uno malo (o None)
    a = [MAZO[i]['anio'] for i in linea]
    bien = [i for i in range(len(a) + 1) if (i == 0 or a[i - 1] <= anio) and (i == len(a) or anio <= a[i])]
    mal = [i for i in range(len(a) + 1) if i not in bien]
    return bien, mal

import atexit; atexit.register(lambda: errors and print('Errores:', errors[:5]))

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    # Uso privado: un invitado no la ve en el catálogo
    inv = person(ctx, 'Invitado'); expect(inv.locator('.game-open[data-juego="perudo"]')).to_have_count(1); expect(inv.locator('.game-open[data-juego="musiquilla"]')).to_have_count(0); inv.close()
    admin = person(ctx, 'Antonio')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="musiquilla"]'); admin.click('[data-open="musiquilla"]')
    code = admin.locator('.room .code').inner_text().strip(); sala = BASE + f'#/sala/{code}'
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 960, 'height': 540})
    admin.goto(sala); admin.locator('.screen-row button', has_text='Activar').click()
    admin.click('[data-sit=J]'); expect(admin.locator('.seat-J')).to_contain_text('Antonio')
    gente = {'Antonio': admin}
    for n in ['Beto', 'Carla', 'Dani']:
        gente[n] = person(ctx, n, sala); gente[n].click('[data-sit=J]'); expect(admin.locator('.seat-J')).to_contain_text(n)
    admin.screenshot(path=f'{SHOTS}/mq-00-sala.png', full_page=True)
    admin.select_option('[data-opt=meta]', '5'); admin.click('[data-act=launch]')

    def st(): r = base(tv, code); return r, r['state']
    def movil(b):  # quien maneja ese bando
        r = base(tv, code); return gente[next(p['name'] for u, p in r['players'].items() if u == b or p['team'] == b)]
    def dj(): r, s = st(); return gente[r['players'][s['dj']]['name']]
    def en(fase):
        for _ in range(60):
            r, s = st()
            if s['phase'] == fase: return r, s
            tv.wait_for_timeout(50)
        raise AssertionError(f"fase {s['phase']}, esperaba {fase}")
    def cabe(p): assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'el móvil se sale por la derecha'
    def confirmar(p, texto): b = p.locator('button', has_text=texto); b.click(); p.locator('button.danger').click()

    # ---------- Turno 1: el DJ abre Spotify; quien juega coloca mal y le roban ----------
    r, s = en('sonando')
    D, J = dj(), movil(s['turno'])
    assert D != J
    c = MAZO[s['carta']]
    expect(D.locator('.mq-dj h1')).to_have_text(c['titulo'])
    enlace = D.locator('[data-act=spotify]').get_attribute('href')
    assert enlace.startswith('https://open.spotify.com/search/') and c['titulo'].split('/')[0] in urllib.parse.unquote(enlace), enlace
    for p in [x for x in gente.values() if x != D] + [tv]: assert c['titulo'] not in p.locator('body').inner_text() , 'se ve el título'
    expect(J.locator('[data-act=colocar]')).to_be_disabled()
    D.screenshot(path=f'{SHOTS}/mq-01-dj.png', full_page=True)
    # Línea conocida para poder fallar a propósito: 1970 y 1990 con una canción de 1985
    ids = {a: next(i for i, x in MAZO.items() if x['anio'] == a) for a in (1970, 1985, 1990, 2005, 1960)}
    base(tv, code, 'r.state.lineas[r.state.turno] = x[0]; r.state.carta = x[1];', [f"{ids[1970]},{ids[1990]}", ids[1985]])
    expect(J.locator('.mq-hueco')).to_have_count(3)
    J.click('.mq-hueco[data-hueco="2"]'); J.screenshot(path=f'{SHOTS}/mq-02-colocar.png'); cabe(J); tv.screenshot(path=f'{SHOTS}/mq-02-tele.png')
    J.click('[data-act=colocar]'); en('robos')
    otros = [p for p in gente.values() if p not in (D, J)]
    expect(D.locator('[data-act=robar]')).to_have_count(0)  # ha visto la canción
    X, Y = otros
    expect(X.locator('.mq-hueco')).to_have_count(2)  # el hueco ya puesto no se ofrece
    Y.click('.mq-hueco[data-hueco="1"]'); X.click('.mq-hueco[data-hueco="1"]'); X.screenshot(path=f'{SHOTS}/mq-03-robar.png', full_page=True); X.click('[data-act=robar]')
    expect(Y.locator('.mq-marca')).to_have_count(2); expect(Y.locator('[data-act=robar]')).to_be_disabled()  # X ha llegado antes a ese hueco
    expect(J.locator('[data-act=mover]')).to_have_count(0)
    expect(D.locator('.mq-destapar')).to_contain_text('Decidiendo si roban')
    Y.click('[data-act=no-robar]'); expect(D.locator('.mq-destapar')).to_contain_text('Puedes destapar')
    D.screenshot(path=f'{SHOTS}/mq-04-destapar.png', full_page=True); tv.set_viewport_size({'width': 1920, 'height': 1080}); tv.wait_for_timeout(200); tv.screenshot(path=f'{SHOTS}/mq-04-tele-robos.png')
    D.click('[data-act=destapar-si]'); r, s = en('destapada')
    assert s['result']['ladron'] and not s['result']['bien'] and s['fichas'][s['turno']] == 3 and s['fichas'][s['result']['ladron']] == 1
    assert ids[1985] in s['lineas'][s['result']['ladron']]
    expect(J.locator('.mq-frase')).to_contain_text('se la roba'); X.screenshot(path=f'{SHOTS}/mq-05-destapada.png', full_page=True); tv.screenshot(path=f'{SHOTS}/mq-05-tele.png')
    D.click('[data-act=corregir]'); expect(D.locator('[data-act=corregir]')).to_contain_text('sí dijo'); assert st()[1]['fichas'][s['turno']] == 2; D.click('[data-act=corregir]'); expect(D.locator('[data-act=corregir]')).to_contain_text('no lo ha dicho')
    # Con 3 fichas se puede comprar una carta
    confirmar(J, 'Comprar una canción'); expect(J.locator('.mq-aviso')).to_contain_text('compra'); assert len(st()[1]['lineas'][s['turno']].split(',')) == 3
    X.click('[data-act=siguiente]')

    # ---------- Turno 2: saltar, canción que no aparece y otro DJ ----------
    r, s = en('sonando'); J = movil(s['turno']); D = dj(); antes = s['carta']
    confirmar(J, 'Saltar esta canción'); expect(J.locator('.mq-turno')).to_be_visible(); J.wait_for_timeout(200)
    r, s2 = st(); assert s2['carta'] != antes and s2['fichas'].get(s['turno'], 0) == s['fichas'][s['turno']] - 1 and s2['dj'] == s['dj']
    D.click('[data-act=otra]'); D.wait_for_timeout(200); assert st()[1]['carta'] != s2['carta']
    D.click('[data-act=no-puedo]'); expect(D.locator('.mq-dj')).to_have_count(0); r, s3 = st(); assert s3['dj'] != s['dj'] and s3['turno'] == s['turno'] and s3['sinMusica'][s['dj']]
    # Llega Eva con la partida empezada: entra en el turno siguiente
    gente['Eva'] = person(ctx, 'Eva', sala); gente['Eva'].click('[data-sit=J]'); expect(gente['Eva'].locator('.mq-aviso')).to_contain_text('Entras en el próximo turno')

    # ---------- Hasta el final, con aciertos y algún fallo ----------
    vuelta = 0
    while True:
        r, s = st()
        if s['phase'] == 'gameEnd': break
        vuelta += 1; assert vuelta < 80
        if s['phase'] == 'destapada': admin.click('[data-act=siguiente]'); en('sonando'); continue
        J, D = movil(s['turno']), dj(); bien, mal = hueco(s['lineas'][s['turno']].split(','), MAZO[s['carta']]['anio'])
        i = (mal or bien)[0] if vuelta % 5 == 0 else bien[0]
        J.click(f'.mq-hueco[data-hueco="{i}"]'); J.click('[data-act=colocar]'); expect(D.locator('[data-act=destapar-no]')).to_be_visible(); D.click('[data-act=destapar-no]')
        expect(D.locator('.mq-destapada, .mq-ganador').first).to_be_visible()
    assert 'Eva' in [p['name'] for u, p in r['players'].items() if u in s['orden']]
    expect(admin.locator('.mq-ganador')).to_be_visible(); admin.screenshot(path=f'{SHOTS}/mq-06-final.png', full_page=True); tv.screenshot(path=f'{SHOTS}/mq-06-tele-final.png')
    admin.click('[data-act=volver-sala]')

    # ---------- 2 equipos con un móvil cada uno: el móvil del DJ también roba para su equipo ----------
    for n in ['Carla', 'Dani', 'Eva']: gente[n].click('[data-act=stand]'); expect(gente[n].locator('[data-act=stand]')).to_have_count(0); gente.pop(n).close()
    admin.select_option('[data-opt=modo]', 'equipos2'); expect(admin.locator('.seat-col')).to_have_count(2)
    expect(admin.locator('[data-act=launch]')).to_be_enabled(); admin.click('[data-act=launch]')
    r, s = en('sonando'); J, D = movil(s['turno']), dj(); assert J != D
    bien, mal = hueco(s['lineas'][s['turno']].split(','), MAZO[s['carta']]['anio'])
    J.click(f'.mq-hueco[data-hueco="{(mal or bien)[0]}"]'); J.click('[data-act=colocar]')
    libre = bien[0] if mal else 1 - bien[0] if len(bien) == 1 else bien[1]
    D.click(f'.mq-hueco[data-hueco="{libre}"]'); D.screenshot(path=f'{SHOTS}/mq-07-equipos-dj.png', full_page=True); D.click('[data-act=robar]')
    D.click('[data-act=destapar-no]'); r, s = en('destapada')
    if mal: assert s['result']['ladron']
    tv.screenshot(path=f'{SHOTS}/mq-07-tele-equipos.png')
    # Se desconecta el DJ: otro móvil puede cambiarlo
    admin.click('[data-act=siguiente]'); r, s = en('sonando')

    # ---------- Aparato de la música: una tableta conectada como pantalla; nadie más necesita Spotify ----------
    tab = person(ctx, 'Tablet', BASE + f'#/pantalla/{code}', vp={'width': 820, 'height': 1180})
    uid = None
    for _ in range(60):
        uid = next((u for u, x in base(tv, code).get('screens', {}).items() if x['name'] == 'Tablet'), None)
        if uid: break
        tv.wait_for_timeout(50)
    base(tv, code, 'r.screens[x].approved = true;', uid)
    tab.click('[data-act=ser-musica]'); expect(tab.locator('.mq-repro h1')).to_contain_text('Canción'); expect(tv.locator('[data-act=ser-musica]')).to_have_count(0)
    r, s = en('sonando'); c = MAZO[s['carta']]; D, J = dj(), movil(s['turno'])
    assert c['titulo'] not in tab.locator('body').inner_text(), 'el aparato enseña el título antes de tiempo'
    assert urllib.parse.unquote(tab.locator('[data-act=spotify]').get_attribute('href')).endswith(D.evaluate('decodeURIComponent(document.querySelector("[data-act=spotify]").href)').split('/')[-1])
    expect(D.locator('.mq-dj')).to_contain_text('Ponla en el aparato de la música'); expect(D.locator('[data-act=no-puedo]')).to_have_count(0)
    tab.screenshot(path=f'{SHOTS}/mq-10-aparato.png'); D.screenshot(path=f'{SHOTS}/mq-10-dj-con-aparato.png', full_page=True)
    tab.set_viewport_size({'width': 360, 'height': 640}); cabe(tab); tab.screenshot(path=f'{SHOTS}/mq-10-aparato-movil.png')
    J.click('.mq-hueco[data-hueco="0"]'); J.click('[data-act=colocar]'); D.click('[data-act=destapar-no]'); en('destapada'); expect(tab.locator('.mq-repro')).to_contain_text(c['titulo'])
    D.click('[data-act=siguiente]'); en('sonando'); expect(tab.locator('.mq-repro')).to_have_attribute('data-carta', st()[1]['carta'])
    tab.click('[data-act=dejar-musica]'); expect(tab.locator('.mq-tele')).to_be_visible(); expect(dj().locator('[data-act=no-puedo]')).to_be_visible()
    tab.close()

    # ---------- DJ fijo: tiene su asiento y no compite ----------
    base(tv, code, 'r.state = { phase: "lobby" };')
    admin.select_option('[data-opt=modo]', 'individual'); admin.select_option('[data-opt=dj]', 'fijo'); admin.select_option('[data-opt=canciones]', 'a80')
    expect(admin.locator('.seat-DJ')).to_be_visible(); expect(admin.locator('.seat-J li')).to_have_count(2)
    expect(admin.locator('[data-act=launch]')).to_be_disabled()
    admin.click('[data-sit=DJ]'); expect(admin.locator('.seat-DJ')).to_contain_text('Antonio')
    gente['Carla'] = person(ctx, 'Carla', sala); gente['Carla'].click('[data-sit=J]')
    cabe(admin); admin.screenshot(path=f'{SHOTS}/mq-08-sala-dj.png', full_page=True); admin.click('[data-act=launch]')
    for _ in range(3):
        r, s = en('sonando'); assert r['players'][s['dj']]['name'] == 'Antonio' and len(s['orden'].split(',')) == 2
        assert all(1980 <= MAZO[i]['anio'] <= 1989 for i in s['usadas']), 'solo años 80'; expect(tv.locator('.mq-tele-titulo')).to_contain_text('Años 80')
        J = movil(s['turno']); bien, _m = hueco(s['lineas'][s['turno']].split(','), MAZO[s['carta']]['anio'])
        J.click(f'.mq-hueco[data-hueco="{bien[0]}"]'); J.click('[data-act=colocar]'); admin.click('[data-act=destapar-si]'); en('destapada'); admin.click('[data-act=siguiente]')
    en('sonando')

    # ---------- La tele llena: 10 jugadores, líneas de 9 canciones y los títulos más largos ----------
    largas = sorted(MAZO, key=lambda i: -len(MAZO[i]['titulo']) - len(MAZO[i]['artista']))[:9]
    largas.sort(key=lambda i: MAZO[i]['anio'])
    prepara = '''const us = Array.from({ length: 10 }, (_, i) => 'x' + i); r.settings = { modo: 'individual', dj: 'rota', meta: 10 };
      us.forEach((u, i) => { r.players[u] = { name: 'Maximiliano José ' + i, team: 'J', joinedAt: i, online: true }; });
      const c = r.state.carta; r.state = { phase: x.fase, gameId: 'g', cfg: r.settings, orden: us.join(','), turno: 'x0', dj: 'x1', carta: x.carta, ronda: 9, mov: 99, usadas: { a: true },
        fichas: Object.fromEntries(us.map((u) => [u, 5])), lineas: Object.fromEntries(us.map((u) => [u, x.linea])), antes: x.linea };
      if (x.fase !== 'sonando') { r.state.hueco = 4; r.state.robos = { x2: { i: 0, n: 1 }, x3: { i: 5, n: 2 }, x4: { i: 9, n: 3 } }; }
      if (x.fase === 'destapada') r.state.result = { bien: false, ladron: 'x3', sabe: true, suma: true };'''
    for tam in [(1920, 1080), (960, 540), (1280, 720)]:
        tv.set_viewport_size({'width': tam[0], 'height': tam[1]})
        for fase in ['sonando', 'robos', 'destapada']:
            carta = max((i for i in MAZO if i not in largas), key=lambda i: len(MAZO[i]['titulo']))
            base(tv, code, prepara, {'fase': fase, 'linea': ','.join(largas), 'carta': carta}); expect(tv.locator(f'.fase-{fase} .mq-tele-todos li')).to_have_count(10); tv.wait_for_timeout(150)
            fuera = tv.evaluate('''() => { const L = document.querySelector('.tele-lienzo').getBoundingClientRect(); const k = Number(document.querySelector('.tele-lienzo').dataset.escala); const m = [];
              for (const e of document.querySelectorAll('.mq-tele header, .mq-tele-linea > *, .mq-tele-todos li, .mq-anios i')) { const b = e.getBoundingClientRect(); if (b.left < L.left - 1 || b.right > L.right + 1 || b.bottom > L.bottom - 60 * k) m.push(e.className + ' ' + e.innerText.slice(0, 20)); }
              for (const e of document.querySelectorAll('.mq-anios')) if (e.scrollWidth > e.clientWidth + 1) m.push('años: ' + e.scrollWidth + '>' + e.clientWidth);
              for (const e of document.querySelectorAll('.mq-tele .mq-carta')) if (e.scrollHeight > e.clientHeight + 1) m.push('carta: ' + e.innerText.slice(0, 30));
              return m; }''')
            tv.screenshot(path=f'{SHOTS}/mq-09-tele-llena-{tam[0]}-{fase}.png'); assert not fuera, (tam, fase, fuera[:4])
    print('Errores de página:', errors or 'ninguno'); assert not errors
    br.close()
print('Musiquilla: partida OK')
