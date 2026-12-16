"""Secret Hitler: 6 jugadores con la tele de máster, identidades, votos (con caos), sesiones legislativas,
poderes, veto y final con roles desvelados. Después, otra partida sin tele: el máster es un móvil.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_secret.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, json
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def arbol(p):
    return p.evaluate('''() => new Promise((ok) => {
      const req = indexedDB.open('biblioteca-demo', 1);
      req.onsuccess = () => { const g = req.result.transaction('kv').objectStore('kv').get('tree'); g.onsuccess = () => ok(g.result); };
    })''')

def uid(p): return p.evaluate("sessionStorage.getItem('demo-uid')")

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="secret-hitler"]'); admin.click('[data-open="secret-hitler"]')
    code = admin.locator('.room .code').inner_text().strip()
    expect(admin.locator('.room .seat-J h4 small')).to_have_text('0/10')

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    # SH_N=9 prueba el tablero grande (investigar y elecciones especiales)
    nombres = ['Ana', 'Beto', 'Carla', 'Dani', 'Eva', 'Fede', 'Gema', 'Hugo', 'Inés', 'Juan'][:int(os.environ.get('SH_N', 6))]
    P = {}
    for n in nombres:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    U = {uid(p): n for n, p in P.items()}
    tv_uid = uid(tv)
    admin.click('[data-act=launch]')

    # ---- Identidades: la tele es el máster; cada uno ve solo lo suyo ----
    # Sobre cerrado: nadie ve su rol hasta pulsar «Revelar rol»
    for p in P.values(): expect(p.locator('[data-sobre=cerrado]')).to_be_visible()
    for p in P.values(): expect(p.locator('[data-identidad]')).to_have_count(0)
    P['Ana'].screenshot(path=f'{SHOTS}/sh-00-sobre.png')
    for p in P.values(): p.click('[data-act=revelar]')
    for p in P.values(): expect(p.locator('[data-identidad]')).to_be_visible()
    expect(tv.locator('[data-master]')).to_be_visible()
    t = arbol(P['Ana']); s = t['rooms'][code]['state']
    assert s['dealer'] == tv_uid and s['phase'] == 'nominar', s
    m = t['secrets'][code][tv_uid]['m']
    orden = s['order'].split(',')
    rol = {U[u]: m['roles'][i] for i, u in enumerate(orden)}
    print('Roles:', rol)
    nf = {5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 10: 3}[len(nombres)]
    assert sorted(rol.values()) == sorted('H' + 'F' * nf + 'L' * (len(nombres) - nf - 1))
    for n, p in P.items():
        assert p.locator('[data-identidad]').get_attribute('data-identidad') == rol[n]
        txt = p.locator('[data-identidad]').inner_text()
        fas = [k for k, r in rol.items() if r == 'F'][0]; hit = [k for k, r in rol.items() if r == 'H'][0]
        if rol[n] == 'F': assert hit in txt, txt
        if rol[n] == 'H' and len(nombres) <= 6: assert fas in txt, txt   # a 5 y 6, Hitler conoce al fascista
        if rol[n] == 'H' and len(nombres) > 6: assert fas not in txt, txt
        if rol[n] == 'L': assert fas not in txt and hit not in txt
    hitler = [k for k, r in rol.items() if r == 'H'][0]
    P[hitler].screenshot(path=f'{SHOTS}/sh-01-identidad.png')
    for p in P.values(): p.click('[data-act=cerrar-sobre]')
    for p in P.values(): expect(p.locator('[data-sobre]')).to_have_count(0)
    P['Ana'].click('[data-act=mi-rol]')
    expect(P['Ana'].locator('[data-act=mi-rol]')).to_have_attribute('data-rol', rol['Ana'])
    P['Ana'].click('[data-act=mi-rol]')
    tv.screenshot(path=f'{SHOTS}/sh-02-tele-inicio.png')

    def st():
        return arbol(P['Ana'])['rooms'][code]['state']

    def pag(u): return P[U[u]]

    # ---- Bucle de partida ----
    rechazos = 3          # las 3 primeras votaciones salen «Nein»: caos
    vetado = False
    vistos = set()
    for paso in range(400):
        s = st()
        ph = s['phase']
        if ph == 'gameEnd': break
        if ph in ('reparto', 'gobierno', 'caos', 'ejecutando'):
            P['Ana'].wait_for_timeout(150); continue
        pres = pag(s['pres'])
        if ph == 'nominar':
            expect(pres.locator('.sh-elegir button').first).to_be_visible()
            if 'nominar' not in vistos: pres.screenshot(path=f'{SHOTS}/sh-03-nominar.png')
            # Con 3+ fascistas, nunca proponer a Hitler (para jugar más)
            botones = pres.locator('.sh-elegir button')
            elegido = None
            for i in range(botones.count()):
                nm = botones.nth(i).get_attribute('data-jugador')
                if s.get('fas', 0) < 3 or rol.get(nm) != 'H': elegido = botones.nth(i); break
            elegido.click(); pres.click('[data-act=confirmar]')
            expect(pres.locator('[data-act=confirmar]')).to_have_count(0)
        elif ph == 'votar':
            vivos = [u for u in s['order'].split(',') if u not in (s.get('muertos') or '').split(',')]
            ja = rechazos <= 0
            for u in vivos:
                if (s.get('votos') or {}).get(u): continue
                p = pag(u)
                expect(p.locator('[data-act=ja]')).to_be_visible()
                if 'votar' not in vistos: p.screenshot(path=f'{SHOTS}/sh-04-votar.png'); tv.screenshot(path=f'{SHOTS}/sh-05-tele-votar.png'); vistos.add('votar')
                p.click('[data-act=ja]' if ja else '[data-act=nein]')
            if not ja: rechazos -= 1
            P['Ana'].wait_for_timeout(200)
        elif ph == 'legPres':
            expect(pres.locator('.sh-mano .sh-pol')).to_have_count(3)
            if 'legPres' not in vistos: pres.screenshot(path=f'{SHOTS}/sh-06-presidente.png'); vistos.add('legPres')
            # Para que salgan poderes: descartar una liberal si hay
            pols = pres.locator('.sh-mano .sh-pol')
            tipos = [pols.nth(i).get_attribute('data-pol') for i in range(3)]
            pols.nth(tipos.index('L') if 'L' in tipos else 0).click()
            pres.click('[data-act=descartar]')
            expect(pres.locator('[data-act=descartar]')).to_have_count(0)
        elif ph == 'legCanc':
            canc = pag(s['canc'])
            expect(canc.locator('.sh-mano .sh-pol')).to_have_count(2)
            if canc.locator('[data-act=veto]').count() and not vetado:
                canc.screenshot(path=f'{SHOTS}/sh-08-veto.png')
                canc.click('[data-act=veto]'); vetado = True
                expect(canc.locator('[data-act=veto]')).to_have_count(0)
                continue
            pols = canc.locator('.sh-mano .sh-pol')
            tipos = [pols.nth(i).get_attribute('data-pol') for i in range(2)]
            if 'legCanc' not in vistos: canc.screenshot(path=f'{SHOTS}/sh-07-canciller.png'); vistos.add('legCanc')
            pols.nth(tipos.index('F') if 'F' in tipos else 0).click()
            canc.click('[data-act=aprobar]')
            expect(canc.locator('[data-act=aprobar]')).to_have_count(0)
        elif ph == 'veto':
            expect(pres.locator('[data-act=veto-si]')).to_be_visible()
            pres.click('[data-act=veto-si]')
            expect(pres.locator('[data-act=veto-si]')).to_have_count(0)
        elif ph == 'poder':
            pd = s['poder']
            if pd not in vistos: vistos.add(pd)
            hecho = pres.locator('[data-act=hecho]')
            if s.get('objetivo') or pd == 'ver':
                expect(hecho).to_be_visible()
                if pd == 'ver':
                    ver = pres.locator('[data-ver]').get_attribute('data-ver')
                    m = arbol(P['Ana'])['secrets'][code][tv_uid]['m']
                    assert ver == m['mazo'][:3], (ver, m['mazo'])
                    pres.screenshot(path=f'{SHOTS}/sh-09-prever.png')
                else:
                    part = pres.locator('[data-partido]').get_attribute('data-partido')
                    assert part == ('L' if rol[U[s['objetivo']]] == 'L' else 'F')
                hecho.click(); expect(hecho).to_have_count(0)
            else:
                botones = pres.locator('.sh-elegir button')
                expect(botones.first).to_be_visible()
                # Ejecutar: a un liberal (si no, se acaba enseguida)
                elegido = botones.first
                for i in range(botones.count()):
                    nm = botones.nth(i).get_attribute('data-jugador')
                    if pd != 'ejecutar' or rol[nm] == 'L': elegido = botones.nth(i); break
                elegido.click()
                if pd == 'ejecutar': pres.screenshot(path=f'{SHOTS}/sh-10-ejecutar.png')
                pres.click('[data-act=confirmar]')
                expect(pres.locator('[data-act=confirmar]')).to_have_count(0)
        if s.get('hist', '').count('c.') == 1 and 'caos' not in vistos:
            vistos.add('caos'); P['Ana'].screenshot(path=f'{SHOTS}/sh-11-caos.png')

    s = st()
    print('Final:', s['ganador'], s['motivo'], 'lib', s['lib'], 'fas', s['fas'], 'hist', s.get('hist'))
    assert s['phase'] == 'gameEnd'
    assert 'c.' in s.get('hist', ''), 'hubo caos'
    for p in P.values(): expect(p.locator('[data-roles]')).to_be_visible()
    expect(tv.locator('[data-roles]')).to_be_visible()
    roles_pub = P['Ana'].locator('[data-roles]').get_attribute('data-roles')
    assert roles_pub == ''.join(rol[U[u]] for u in orden)
    P['Ana'].screenshot(path=f'{SHOTS}/sh-12-fin.png', full_page=True)
    tv.screenshot(path=f'{SHOTS}/sh-13-tele-fin.png')
    print('Poderes vistos:', sorted(vistos))

    # ---- Otra partida sin tele: el máster es el primer móvil ----
    admin.goto(BASE + f'#/sala/{code}')
    admin.locator('.screen-row').get_by_text('Quitar').click(); admin.locator('.screen-row').get_by_text('¿Quitar?').click()
    P['Ana'].get_by_text('Volver a la sala para otra partida').click()
    expect(admin.locator('[data-act=launch]')).to_be_enabled()
    admin.click('[data-act=launch]')
    for p in P.values(): expect(p.locator('[data-sobre=cerrado]')).to_be_visible()
    s2 = st()
    assert s2['dealer'] in orden and s2['phase'] == 'nominar', s2
    print('Máster sin tele:', U[s2['dealer']])

    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Secret Hitler: partida OK')
