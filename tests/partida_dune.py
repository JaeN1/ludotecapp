"""Dune: La guerra de Arrakis (compañero de mesa): 2 contra 2 con tele, un móvil por persona.
Preparación con Objetivo secreto, una ronda completa (dados, acciones, cosecha), un móvil Atreides que
se queda sin batería (su compañero sigue y entra otro móvil, que recibe el objetivo solo) y victoria
Atreides al tomar Arrakeen.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_dune.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.on('console', lambda m: m.type == 'error' and errors.append(f'{name} consola: {m.text}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def tirada(p, caras):
    for c in caras: p.click(f'[data-sumar={c}]')
    p.click('[data-act=tirada]')

def gastar_uno(p):
    p.locator('.dn-acciones .dn-tablero.mio .dn-dado:not([disabled])').first.click()
    p.click('[data-gastar=accion]')

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="dune"]'); admin.click('[data-open="dune"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1600, 'height': 900})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n, t in [('Ana', 'A'), ('Beto', 'A'), ('Carla', 'H'), ('Dani', 'H')]:
        P[n] = person(ctx, n); P[n].click(f'.room [data-sit={t}]')
        expect(P[n].locator(f'.room .seat-{t}')).to_contain_text(n)
    expect(admin.locator('[data-opt=jugA]')).to_have_value('2')
    admin.click('[data-act=launch]')
    ana, beto, carla, dani = P['Ana'], P['Beto'], P['Carla'], P['Dani']

    # ---- Preparación: los Atreides apuntan el objetivo; los Harkonnen no lo ven ----
    expect(ana.locator('[data-act=objetivo]')).to_be_visible()
    expect(carla.locator('[data-act=objetivo]')).to_have_count(0)
    for m, v in [('k', 4), ('s', 3), ('j', 3)]:
        for _ in range(v): ana.click(f'[data-mas=obj-{m}]')
    ana.click('[data-act=objetivo]')
    expect(ana.locator('[data-objetivo]')).to_contain_text('0/4')
    expect(beto.locator('[data-objetivo]')).to_be_visible()
    expect(carla.locator('.dn-ronda')).to_contain_text('ya han apuntado')
    ana.screenshot(path=f'{SHOTS}/dn-01-prep.png', full_page=True)
    ana.click('[data-act=ronda]')

    # ---- Inicio y vehículos ----
    expect(carla.locator('.dn-cab h1')).to_have_text('Ronda 1')
    carla.click('[data-act=siguiente]')
    expect(carla.locator('.dn-info')).to_contain_text('tiran 8')
    carla.click('[data-act=siguiente]')

    # ---- Dados: el ejemplo del reglamento para los Harkonnen ----
    tirada(dani, ['est', 'est', 'est', 'des', 'des', 'lid', 'men', 'men'])
    tirada(beto, ['lid', 'lid', 'est', 'men'])
    expect(carla.locator('.dn-tirada-H .dn-dado')).to_have_count(8)
    expect(carla.locator('.dn-tirada-H .dn-dado[data-cara=cas]')).to_have_count(1)
    expect(ana.locator('.dn-tirada-A .dn-dado')).to_have_count(4)
    # Ana usa su token Bene Gesserit
    ana.click('[data-act=bg]'); ana.locator('[data-bg]').first.click()
    expect(ana.locator('.dn-tirada-A .dn-dado')).to_have_count(5)
    tv.screenshot(path=f'{SHOTS}/dn-02-tele-dados.png')
    ana.screenshot(path=f'{SHOTS}/dn-03-dados.png', full_page=True)
    ana.click('[data-act=siguiente]')

    # ---- Acciones: turnos alternos, Tanque y Poder del desierto ----
    expect(ana.locator('.dn-turno')).to_contain_text('Atreides')
    ana.click('[data-tab=lideres]')
    ana.locator('[data-lider=paul] button', has_text='Al Tanque').click()
    ana.locator('[data-lider=paul] button', has_text='¿Eliminado?').click()
    expect(ana.locator('[data-lider=paul]')).to_contain_text('faltan 4')
    ana.click('[data-tab=ronda]')
    gastar_uno(ana)
    expect(carla.locator('.dn-aviso')).to_contain_text('Os toca')
    expect(ana.locator('.dn-aviso')).to_contain_text('Turno de los Harkonnen')
    carla.screenshot(path=f'{SHOTS}/dn-04-acciones.png', full_page=True)
    tv.screenshot(path=f'{SHOTS}/dn-05-tele-acciones.png')
    gastar_uno(carla)
    expect(beto.locator('[data-act=poder]')).to_be_enabled()
    beto.click('[data-act=poder]')
    expect(tv.locator('.dn-tele-top .dn-turno')).to_contain_text('Harkonnen')
    def turno_tele():
        t = tv.locator('.dn-tele-top .dn-turno').all_inner_texts()
        return t[0] if t else ''
    for i in range(40):
        antes = turno_tele()
        if not antes: break
        if 'Atreides' in antes:
            q = ana if ana.locator('.dn-tablero.mio .dn-dado:not([disabled])').count() else beto
            if q.locator('.dn-tablero.mio .dn-dado:not([disabled])').count(): gastar_uno(q)
            elif q.locator('[data-act=pasar]').count(): q.click('[data-act=pasar]')
            else: q.click('[data-act=poder]')
        else:
            q = carla if carla.locator('.dn-tablero.mio .dn-dado:not([disabled])').count() else dani
            gastar_uno(q)
        for _ in range(50):
            if turno_tele() != antes: break
            tv.wait_for_timeout(50)
    expect(ana.locator('.dn-ronda h2')).to_have_text('3. Peligros del desierto')
    ana.click('[data-tab=lideres]')
    expect(ana.locator('[data-lider=paul] small')).to_contain_text('boca arriba')
    ana.click('[data-tab=ronda]')
    beto.click('[data-act=siguiente]')

    # ---- Cosecha: 1 en desierto, 1 en profundo → CHOAM se mantiene, el resto baja ----
    carla.click('[data-mas=desierto]'); carla.click('[data-mas=profundo]')
    carla.click('[data-dec=choam-m]')
    carla.screenshot(path=f'{SHOTS}/dn-06-cosecha.png', full_page=True)
    carla.locator('.dn-cosecha button', has_text='Aplicar la cosecha').click()
    carla.locator('.dn-cosecha button', has_text='¿Aplicar?').click()
    expect(ana.locator('.dn-vetos')).to_contain_text('Cofradía')
    expect(ana.locator('.dn-vetos')).to_contain_text('Landsraad')
    expect(ana.locator('.dn-ronda h2')).to_have_text('Final de la ronda')
    # ---- Ana se queda sin batería: Beto lleva todo el bando y entra otro móvil Atreides ----
    # (con Firebase, onDisconnect marca el móvil «sin conexión» en la tele; el modo demo no llega a escribirlo al cerrar)
    ana.close(run_before_unload=True)
    beto.click('[data-act=ronda]')
    expect(carla.locator('.dn-cab h1')).to_have_text('Ronda 2')
    carla.click('[data-act=siguiente]')
    expect(carla.locator('.dn-info')).to_contain_text('tiran 7')
    ana = person(ctx, 'Ana tablet', BASE + f'#/sala/{code}'); ana.click('[data-sit=A]')
    ana.click('[data-tab=marcadores]')
    expect(ana.locator('[data-objetivo]')).to_contain_text('/4', timeout=10000)
    ana.screenshot(path=f'{SHOTS}/dn-09-movil-nuevo.png', full_page=True)

    # ---- Presciencia y victoria al tomar Arrakeen ----
    ana.click('[data-mas=rec-k]'); ana.click('[data-act=reclamar]')
    expect(tv.locator('.dn-tele-log')).to_contain_text('Carta de Presciencia')
    ana.locator('.dn-eventos button', has_text='Arrakeen').click()
    ana.locator('.dn-eventos button', has_text='¿Arrakeen destruido?').click()
    expect(carla.locator('.dn-fin')).to_contain_text('Ganan los Atreides')
    expect(tv.locator('.dn-tele-fin')).to_contain_text('Objetivo Atreides')
    tv.screenshot(path=f'{SHOTS}/dn-07-tele-fin.png')
    carla.screenshot(path=f'{SHOTS}/dn-08-fin.png', full_page=True)

    # Las cuatro pestañas abren
    for t in ['lideres', 'batalla', 'reglas', 'marcadores']:
        dani.click(f'[data-tab={t}]')
    dani.click('[data-tab=reglas]'); dani.fill('.dn-buscar', 'gusano')
    expect(dani.locator('.dn-chuleta').first).to_be_visible()

    br.close()

if errors:
    print('\n'.join(errors)); sys.exit(1)
print('partida_dune: OK')
