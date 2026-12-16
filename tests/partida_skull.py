"""Skull King: partida completa a 4 con tele, con todas las reglas avanzadas, Bribón con cañón
y el reparto «Escaramuza Rápida» (5 rondas de 5 cartas). Apuestas ocultas, habilidades, Tigresa y final.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_skull.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, random
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []
random.seed(int(os.environ.get('SK_SEED', 3)))

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="skull-king"]'); admin.click('[data-open="skull-king"]')
    code = admin.locator('.room .code').inner_text().strip()

    # Opciones de sala: Bribón con cañón, Escaramuza Rápida y todas las avanzadas
    admin.select_option('select[data-opt=puntuacion]', 'canon')
    admin.select_option('select[data-opt=reparto]', 'rapida')
    for o in ['kraken', 'ballena', 'botin', 'habilidades']:
        admin.check(f'input[data-opt={o}]')
    expect(admin.locator('select[data-opt=puntuacion]')).to_have_value('canon')
    admin.screenshot(path=f'{SHOTS}/sk-00-sala.png', full_page=True)

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n in ['Ana', 'Beto', 'Carla', 'Dani']:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')

    vistos = {'hab': set(), 'tigresa': 0, 'nadie': 0}
    for ronda in range(1, 6):
        # ---- Reparto: 5 cartas cada uno, sin repetir ----
        for p in P.values(): expect(p.locator('.sk-mano .sk-carta')).to_have_count(5)
        cartas = sum((p.locator('.sk-mano .sk-carta').evaluate_all('els => els.map(e => e.dataset.carta)') for p in P.values()), [])
        assert len(set(cartas)) == 20, cartas
        expect(tv.locator('.sk-mano')).to_have_count(0)

        # ---- Apuestas ocultas ----
        nombres = list(P)
        for i, n in enumerate(nombres):
            P[n].click(f'[data-puja-btn="{random.randint(0, 2)}"]')
            if i == 0:
                expect(P['Beto'].locator('.sk-mesa li[data-jugador=Ana]')).to_contain_text('apostó')
                expect(P['Beto'].locator('[data-puja]')).to_have_count(0)   # nadie ve números aún
                if ronda == 1: P['Beto'].screenshot(path=f'{SHOTS}/sk-01-apuesta.png')
        # ---- Metralla o cañón ----
        for p in P.values(): expect(p.locator('[data-canon=c]')).to_be_visible()
        expect(P['Ana'].locator('[data-puja]')).to_have_count(4)              # ya se ven las apuestas
        if ronda == 1: P['Ana'].screenshot(path=f'{SHOTS}/sk-02-canon.png'); tv.screenshot(path=f'{SHOTS}/sk-03-tele-canon.png')
        for p in P.values(): p.click(f'[data-canon={random.choice("mc")}]')

        # ---- Bazas ----
        jugadas = 0
        while jugadas < 20:
            hecho = False
            for _ in range(80):
                hab = next((q for q in P.values() if q.locator('.sk-hab.activa').count()), None)
                if hab:
                    tipo = hab.locator('.sk-hab.activa').get_attribute('data-hab')
                    vistos['hab'].add(tipo)
                    if tipo == 'P4': hab.click('[data-act=visto]')
                    elif tipo == 'P2':
                        hab.screenshot(path=f'{SHOTS}/sk-05-bendt.png')
                        cs = hab.locator('.sk-hab button.sk-carta')
                        cs.nth(0).click(); cs.nth(1).click(); hab.click('[data-act=descartar]')
                    else:
                        hab.locator('.sk-hab [data-hab-dato]:not([disabled])').first.click()
                    expect(hab.locator('.sk-hab.activa')).to_have_count(0)
                    hecho = True; break
                turno = next((q for q in P.values() if q.locator('.sk-mano.activa').count()), None)
                if turno: break
                admin.wait_for_timeout(50)
            if hecho: continue
            assert turno, f'nadie tiene el turno tras {jugadas} cartas (ronda {ronda})'
            ok = turno.locator('.sk-mano button.sk-carta:not([disabled])')
            if not ok.count():
                turno.screenshot(path=f'{SHOTS}/sk-error.png', full_page=True)
                print(turno.locator('main').inner_html()[:3000])
            ok.nth(random.randrange(ok.count())).click()
            antes = turno.locator('.sk-mano .sk-carta').count()
            if turno.locator('[data-act=tigresa-pirata]').count():
                vistos['tigresa'] += 1
                turno.click(random.choice(['[data-act=tigresa-pirata]', '[data-act=tigresa-huida]']))
            else:
                turno.click('[data-act=jugar]')
            jugadas += 1
            if jugadas < 20: expect(turno.locator('.sk-mano .sk-carta')).to_have_count(antes - 1)
            if jugadas == 6 and ronda == 1:
                turno.screenshot(path=f'{SHOTS}/sk-04-mano.png'); tv.screenshot(path=f'{SHOTS}/sk-06-tele.png')
            if jugadas % 4 == 0 and tv.locator('.sk-titular[data-ganador="-"]').count(): vistos['nadie'] += 1

        # Harry el Gigante puede usar su habilidad tras la última baza
        admin.wait_for_timeout(400)
        harry = next((q for q in P.values() if q.locator('.sk-hab.activa[data-hab=P5]').count()), None)
        if harry:
            vistos['hab'].add('P5 (al final)')
            harry.locator('.sk-hab [data-hab-dato]:not([disabled])').last.click()

        # ---- Fin de ronda ----
        if ronda < 5:
            for q in P.values(): expect(q.get_by_text(f'Fin de la ronda {ronda}')).to_be_visible()
            filas = P['Ana'].locator('.sk-puntos tbody tr')
            expect(filas).to_have_count(4)
            bazas = sum(int(t) for t in filas.locator('td:nth-child(3)').all_inner_texts())
            assert bazas <= 5, bazas
            expect(tv.locator('.sk-puntos')).to_be_visible()
            if ronda == 1: P['Ana'].screenshot(path=f'{SHOTS}/sk-07-fin-ronda.png'); tv.screenshot(path=f'{SHOTS}/sk-08-tele-fin.png')
            print(f'Ronda {ronda}:', ' · '.join(filas.all_inner_texts()).replace('\t', ' '))
            P['Beto'].click('[data-act=siguiente]')

    # ---- Fin de la partida ----
    for q in P.values(): expect(q.locator('.card.winner')).to_be_visible()
    expect(tv.locator('.board-winner')).to_be_visible()
    P['Ana'].screenshot(path=f'{SHOTS}/sk-09-final.png', full_page=True)
    tv.screenshot(path=f'{SHOTS}/sk-10-tele-final.png')
    print('Final:', ' · '.join(P['Ana'].locator('.sk-puntos tbody tr').all_inner_texts()).replace('\t', ' '))
    print('Visto:', vistos)
    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Skull King: partida OK')
