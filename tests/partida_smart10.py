"""Smart10: por equipos (2 móviles contra 1, con tele, uno llega tarde y elige equipo) e individual (uno llega tarde).

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_smart10.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, re, json, subprocess
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAZO = {p['id']: p for p in json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e', "import('./src/juegos/smart10/preguntas.js').then((m) => console.log(JSON.stringify(m.PREGUNTAS)))"], cwd=RAIZ))}
errors = []

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' and 'smart10' in m.text else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

# Todas «vistas» menos una: la próxima pregunta será esa
def preparar(p, q): p.evaluate('v => localStorage.setItem("smart10-vistas", JSON.stringify(v))', [k for k in MAZO if k != q])
def idx(q, f): return next(i for i, r in enumerate(MAZO[q]['respuestas']) if f(r))
def responder(p, q, i, valor=None, juez=None):
    p.click(f'.s10-casilla[data-i="{i}"]')
    t = MAZO[q]['tipo']
    if t in ('numero', 'abierta'):  # en voz alta: se destapa y juzga cualquiera
        expect(p.locator('.s10-responder input')).to_have_count(0)
        p.click('[data-act=responder]'); (juez or p).click(f'[data-act={"correcto" if valor else "incorrecto"}]'); return
    elif t != 'vf': p.click(f'[data-op="{valor}"]')
    p.click('[data-act=responder]')
def puntos(p, bando): return int(p.locator(f'.s10-marcador [data-bando="{bando}"] .s10-pts b').inner_text())
def sin_scroll_horizontal(p): assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'se sale por la derecha'

import atexit; atexit.register(lambda: errors and print('Errores:', errors[:5]))
# Cambia la sala directamente en la base de datos del modo demo
def editar(p, code, js, x=None):
    p.evaluate('''([c, js, x]) => new Promise((ok) => { const q = indexedDB.open('biblioteca-demo', 1); q.onsuccess = () => {
      const t = q.result.transaction('kv', 'readwrite'); const s = t.objectStore('kv'); const g = s.get('tree');
      g.onsuccess = () => { const a = g.result; new Function('r', 'x', js)(a.rooms[c], x); s.put(a, 'tree'); };
      t.oncomplete = () => { new BroadcastChannel('biblioteca-demo').postMessage('change'); ok(); }; }; })''', [code, js, x])

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="smart10"]'); admin.click('[data-open="smart10"]')
    code = admin.locator('.room .code').inner_text().strip()
    sala = BASE + f'#/sala/{code}'
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 960, 'height': 540})
    admin.goto(sala)
    admin.locator('.screen-row button', has_text='Activar').click()

    # ---------- Equipos: cada uno elige el suyo ----------
    ana = person(ctx, 'Ana', sala); ana.click('[data-sit=J]'); expect(ana.locator('.seat-J')).to_contain_text('Ana')
    admin.select_option('[data-opt=modo]', 'equipos3')
    expect(ana.locator('.seat-col')).to_have_count(3)
    expect(ana.locator('.seat-A')).to_contain_text('Ana')  # se recoloca sola al pasar a equipos
    beto = person(ctx, 'Beto', sala); beto.click('[data-sit=A]')
    carla = person(ctx, 'Carla', sala); carla.click('[data-sit=B]')
    dani = person(ctx, 'Dani', sala); dani.click('[data-sit=C]')
    admin.select_option('[data-opt=meta]', '15')
    expect(admin.locator('[data-act=launch]')).to_be_enabled()
    admin.screenshot(path=f'{SHOTS}/s10-00-sala.png', full_page=True)
    Q = 'capitales'; preparar(admin, Q)
    admin.click('[data-act=launch]')
    eq = {'A': ana, 'B': carla, 'C': dani}
    expect(ana.locator('.s10-pregunta h1')).to_have_text(MAZO[Q]['pregunta'])
    def turno():  # a quién le toca, cuando la tele y su móvil están de acuerdo
        for _ in range(50):
            t = tv.locator('.s10-tele-puntos .turno').get_attribute('data-bando').split()[-1]
            if eq[t].locator('[data-act=pasar]').is_visible(): return t
            tv.wait_for_timeout(100)
        raise AssertionError('nadie tiene el turno')
    si = [i for i, r in enumerate(MAZO[Q]['respuestas']) if r['v']]
    no = [i for i, r in enumerate(MAZO[Q]['respuestas']) if not r['v']]
    for k in range(3):  # cada equipo acierta una
        t = turno()
        if t == 'A':  # en el A puede responder cualquiera de los dos móviles
            expect(ana.locator('[data-act=pasar]')).to_be_visible(); expect(beto.locator('[data-act=pasar]')).to_be_visible()
            beto.click(f'.s10-casilla[data-i="{si[k]}"]'); beto.screenshot(path=f'{SHOTS}/s10-01-vf.png'); beto.click('[data-act=responder]')
        else: responder(eq[t], Q, si[k])
        expect(tv.locator(f'.s10-tele-casilla.ok[data-i="{si[k]}"]')).to_be_visible()
    # Llega Eva tarde: elige el equipo B y juega al momento
    eva = person(ctx, 'Eva', sala)
    expect(eva.locator('[data-sit]')).to_have_count(3); eva.screenshot(path=f'{SHOTS}/s10-02-tarde.png', full_page=True)
    eva.click('[data-sit=B]'); expect(eva.locator('.s10-pregunta h1')).to_be_visible()
    expect(tv.locator('[data-bando="Equipo B"]')).to_contain_text('Eva')
    eq['B'] = eva
    fallo = turno(); responder(eq[fallo], Q, no[0])
    expect(eq[fallo].locator('.espera small')).to_contain_text('Has fallado')
    tv.screenshot(path=f'{SHOTS}/s10-03-tele-960.png')
    tv.set_viewport_size({'width': 1920, 'height': 1080}); tv.wait_for_timeout(200); tv.screenshot(path=f'{SHOTS}/s10-03-tele.png')
    for _ in range(2):
        t = turno(); eq[t].click('[data-act=pasar]'); expect(eq[t].locator('.espera, [data-act=siguiente]').first).to_be_visible()
    expect(ana.locator('[data-act=siguiente]')).to_be_visible()
    assert {b: puntos(ana, f'Equipo {b}') for b in 'ABC'} == {b: 0 if b == fallo else 1 for b in 'ABC'}
    ana.screenshot(path=f'{SHOTS}/s10-04-fin-pregunta.png', full_page=True); tv.screenshot(path=f'{SHOTS}/s10-04-tele-fin.png')

    # ---------- Todos los demás tipos, con su panel ----------
    for q in ['poker', 'siglo-libros', 'decada-cine', 'banderas-color', 'calculo']:
        preparar(ana, q); ana.click('[data-act=siguiente]')
        expect(ana.locator('.s10-pregunta h1')).to_have_text(MAZO[q]['pregunta'])
        t = turno(); r = MAZO[q]['respuestas']
        eq[t].click('.s10-casilla[data-i="0"]'); eq[t].wait_for_timeout(100)
        eq[t].screenshot(path=f'{SHOTS}/s10-05-{q}.png'); sin_scroll_horizontal(eq[t]); eq[t].click('[data-act=cancelar]')
        for i in range(2):
            t = turno(); responder(eq[t], q, i, r[i]['v'], juez=ana); expect(tv.locator(f'.s10-tele-casilla.ok[data-i="{i}"]')).to_be_visible()
        if q == 'poker':  # un puesto ya destapado no se puede repetir
            t = turno(); eq[t].click('.s10-casilla[data-i="5"]'); expect(eq[t].locator(f'[data-op="{r[0]["v"]}"]')).to_be_disabled(); eq[t].click('[data-act=cancelar]')
        for _ in range(3):
            t = turno(); eq[t].click('[data-act=pasar]')
            expect(eq[t].locator('.espera, [data-act=siguiente]').first).to_be_visible()

    # ---------- Abierta: en voz alta, se destapa para todos, juzga cualquiera y se puede corregir ----------
    q = 'directores'; r = MAZO[q]['respuestas']; preparar(ana, q); ana.click('[data-act=siguiente]')
    expect(ana.locator('.s10-pregunta h1')).to_have_text(MAZO[q]['pregunta'])
    i = idx(q, lambda x: x['t'] == 'El resplandor'); t1 = turno(); eq[t1].click(f'.s10-casilla[data-i="{i}"]')
    eq[t1].screenshot(path=f'{SHOTS}/s10-06-abierta.png'); expect(tv.get_by_text('Stanley Kubrick')).to_have_count(0)
    eq[t1].click('[data-act=responder]')
    expect(tv.locator(f'.s10-tele-casilla.juicio[data-i="{i}"]')).to_contain_text('Stanley Kubrick')
    for p in (ana, beto, carla, dani, eva): expect(p.locator('.s10-solucion')).to_have_text('Stanley Kubrick')
    eq[t1].wait_for_timeout(300); eq[t1].screenshot(path=f'{SHOTS}/s10-07-juzgar.png'); tv.screenshot(path=f'{SHOTS}/s10-07-tele-juzgar.png'); sin_scroll_horizontal(eq[t1])
    otro = next(p for b, p in eq.items() if b != t1); otro.click('[data-act=correcto]')
    expect(tv.locator(f'.s10-tele-casilla.ok[data-i="{i}"]')).to_be_visible()
    i = idx(q, lambda x: x['t'] == 'Volver'); t2 = turno(); responder(eq[t2], q, i, None)
    expect(tv.locator(f'.s10-tele-casilla.mal[data-i="{i}"]')).to_be_visible()
    eq[t2].screenshot(path=f'{SHOTS}/s10-07-corregir.png')
    b = eq[t2].locator('.s10-ultima .link'); b.click(); b.click()
    expect(tv.locator(f'.s10-tele-casilla.ok[data-i="{i}"]')).to_be_visible()
    for _ in range(3):
        t = turno(); eq[t].click('[data-act=pasar]'); expect(eq[t].locator('.espera, [data-act=siguiente]').first).to_be_visible()

    # ---------- Hasta el final: un equipo se lleva cada pregunta de orden ----------
    for q in ['sistema-solar', 'alfabeto-griego', 'disney']:
        if ana.locator('.s10-ganador').count(): break
        preparar(ana, q); ana.click('[data-act=siguiente]'); expect(ana.locator('.s10-pregunta h1')).to_have_text(MAZO[q]['pregunta'])
        for _ in range(2):
            t = turno(); eq[t].click('[data-act=pasar]'); expect(eq[t].locator('.espera')).to_be_visible()
        t = turno()
        for k in range(10):
            responder(eq[t], q, k, MAZO[q]['respuestas'][k]['v']); expect(tv.locator(f'.s10-tele-casilla.ok[data-i="{k}"]')).to_be_visible()
        expect(ana.locator('[data-act=siguiente], .s10-ganador').first).to_be_visible()
    expect(ana.locator('.s10-ganador')).to_be_visible()
    ana.screenshot(path=f'{SHOTS}/s10-08-final.png', full_page=True); tv.screenshot(path=f'{SHOTS}/s10-08-tele-final.png')

    # ---------- Individual, con la misma gente: se recolocan solos; uno llega tarde ----------
    ana.click('[data-act=volver-sala]')
    admin.select_option('[data-opt=modo]', 'individual')
    expect(admin.locator('.seat-J li')).to_have_count(5)
    preparar(admin, 'sin-mar'); admin.click('[data-act=launch]')
    expect(ana.locator('.s10-pregunta h1')).to_have_text(MAZO['sin-mar']['pregunta'])
    fran = person(ctx, 'Fran', sala); fran.click('[data-sit=J]')
    expect(fran.get_by_text('Entras en la siguiente pregunta')).to_be_visible()
    gente = {'Ana': ana, 'Beto': beto, 'Carla': carla, 'Dani': dani, 'Eva': eva}
    # Se desconecta a quien le toca: otro puede pasar por él
    fuera = tv.locator('.s10-tele-puntos .turno').get_attribute('data-bando')
    gente.pop(fuera).close(); editar(tv, code, 'for (const p of Object.values(r.players)) if (p.name === x) p.online = false;', fuera)
    uno = next(iter(gente.values())); boton = uno.locator('.espera .link')
    expect(boton).to_contain_text('no está conectado'); boton.click(); boton.click()
    expect(tv.locator(f'.s10-tele-puntos li.fuera[data-bando="{fuera}"]')).to_be_visible()
    eq = gente
    for _ in range(4):
        n = turno(); assert n != fuera
        gente[n].click('[data-act=pasar]'); expect(gente[n].locator('.espera, [data-act=siguiente]').first).to_be_visible()
    tv.screenshot(path=f'{SHOTS}/s10-09-tele-individual.png')
    uno.click('[data-act=siguiente]')
    expect(tv.locator('.s10-tele-puntos li')).to_have_count(6)
    expect(tv.locator('[data-bando="Fran"]')).to_be_visible()

    # Mesa llena (8 nombres largos) en una tele pequeña: todo cabe
    tv.set_viewport_size({'width': 960, 'height': 540})
    for k in (6, 7): person(ctx, f'Maximiliano José {k}', sala).click('[data-sit=J]')
    for _ in range(6):
        if uno.locator('[data-act=siguiente]').count(): break
        if uno.locator('.espera .link').count(): uno.locator('.espera .link').click(); uno.locator('.espera .link').click(); uno.wait_for_timeout(300); continue
        eq = {**gente, 'Fran': fran}; n = turno(); eq[n].click('[data-act=pasar]'); expect(eq[n].locator('.espera, [data-act=siguiente]').first).to_be_visible()
    uno.click('[data-act=siguiente]'); expect(tv.locator('.s10-tele-puntos li')).to_have_count(8)
    tv.wait_for_timeout(300); tv.screenshot(path=f'{SHOTS}/s10-10-tele-8.png'); uno.screenshot(path=f'{SHOTS}/s10-10-movil-8.png')
    assert tv.evaluate('(() => { const e = document.querySelector(".s10-tele-lado"); return e.scrollHeight <= e.clientHeight + 1; })()'), 'la columna de la tele se sale'

    # ---------- La tele: ninguna pregunta se sale de su sitio ----------
    malas = []
    tv.set_viewport_size({'width': 1920, 'height': 1080})
    for q in (list(MAZO) if os.environ.get('S10_TODAS') else []):
        editar(tv, code, 'r.state.preg = x; r.state.phase = "fin"; r.state.result = { suma: {}, antes: r.state.puntos }; delete r.state.abiertas; delete r.state.ultima;', q)
        expect(tv.locator('.s10-tele-centro h1')).to_have_text(MAZO[q]['pregunta'])
        malas += tv.evaluate('''(q) => [...document.querySelectorAll('.s10-tele-casilla, .s10-tele-centro')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('.s10-texto, h1')].some((x) => x.offsetHeight > e.clientHeight - 12)).map((e) => q + ': ' + e.innerText.replace(/\\n/g, ' '))''', q)
        ancha = uno.evaluate('document.documentElement.scrollWidth > innerWidth')
        if ancha: malas.append(f'{q}: el móvil se sale')
    print('Textos que no caben:', malas or 'ninguno'); assert not malas
    print('Errores de página:', errors or 'ninguno'); assert not errors
    br.close()
print('Smart10: partida OK')
