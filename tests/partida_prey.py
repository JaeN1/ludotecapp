"""Prey Another Day: partida completa a 4 con tele. Elección secreta, llamadas automáticas, cazas y final.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_prey.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, random
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []
random.seed(int(os.environ.get('PAD_SEED', 5)))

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
    admin.click('.game-open[data-juego="prey-another-day"]'); admin.click('[data-open="prey-another-day"]')
    code = admin.locator('.room .code').inner_text().strip()

    tv = person(ctx, 'TV salón', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    admin.locator('.room .screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)

    P = {}
    for n in ['Alia', 'Ben', 'Carmen', 'Dori']:
        P[n] = person(ctx, n); P[n].click('.room [data-sit=J]')
        expect(P[n].locator('.room .seat-J')).to_contain_text(n)
    admin.click('[data-act=launch]')

    vistos = {'cazas': 0, 'comidos': 0, 'solo': 0, 'puntos': 0}
    shot = 0
    for ronda in range(1, 40):
        cacerias = 0
        for q in P.values(): expect(q.locator('.pad-elegir')).to_be_visible()
        while True:
            # ---- elegir: cada vivo esconde un animal de los que le quedan ----
            vivos = [n for n, p in P.items() if p.locator('[data-act=elegir]').count() or p.locator('.pad-elegir').count()]
            if not vivos: break
            cacerias += 1
            for i, n in enumerate(vivos):
                p = P[n]
                libres = p.locator('.pad-elegir button.pad-carta')
                expect(libres).to_have_count(6 - cacerias)
                libres.nth(random.randrange(libres.count())).click()
                p.click('[data-act=elegir]')
                if i == 0:
                    # nadie más ve qué ha escondido
                    otro = P[vivos[1]]
                    expect(otro.locator(f'.pad-mesa li[data-jugador={n}]')).to_contain_text('escondido')
                    expect(tv.locator('.pad-jugada .pad-carta.dorso')).to_have_count(1)
                    if shot == 0: otro.screenshot(path=f'{SHOTS}/pad-01-elegir.png'); tv.screenshot(path=f'{SHOTS}/pad-02-tele-elegir.png')
            expect(P[vivos[-1]].locator('.pad-elegir')).to_have_count(0)
            # ---- llamadas y cazas hasta que acabe la cacería ----
            for _ in range(400):
                cazador = next((q for q in P.values() if q.locator('.pad-cazar').count()), None)
                if cazador:
                    vistos['cazas'] += 1
                    if shot == 0: cazador.screenshot(path=f'{SHOTS}/pad-03-cazar.png'); tv.screenshot(path=f'{SHOTS}/pad-04-tele-cazar.png'); shot = 1
                    ps = cazador.locator('.pad-cazar button.pad-carta')
                    ps.nth(random.randrange(ps.count())).click()
                    expect(cazador.locator('.pad-cazar')).to_have_count(0)
                    continue
                if any(q.locator('.pad-elegir').count() for q in P.values()) or P['Alia'].locator('[data-act=siguiente]').count() or P['Alia'].locator('.card.winner').count():
                    break
                admin.wait_for_timeout(100)
            else:
                raise AssertionError('la cacería no avanza')
            if P['Alia'].locator('[data-act=siguiente]').count() or P['Alia'].locator('.card.winner').count(): break
            assert cacerias < 3, 'más de 3 cacerías'
            vistos['comidos'] += P['Alia'].locator('.pad-mesa li.comido').count()

        fin = P['Alia'].locator('.card.winner').count()
        filas = P['Alia'].locator('.pad-comida tbody tr')
        expect(filas).to_have_count(4)
        reparto = [int(x or 0) for x in filas.locator('td[data-ronda]').evaluate_all('els => els.map(e => e.dataset.ronda)')]
        assert 2 in reparto and sum(1 for x in reparto if x) >= 1, reparto
        if P['Alia'].get_by_text('único superviviente').count(): vistos['solo'] += 1
        else: vistos['puntos'] += 1
        print(f'Ronda {ronda} ({cacerias} cacerías):', ' · '.join(filas.all_inner_texts()).replace('\t', ' '))
        if ronda == 1:
            P['Alia'].screenshot(path=f'{SHOTS}/pad-05-fin-ronda.png', full_page=True); tv.screenshot(path=f'{SHOTS}/pad-06-tele-fin.png')
        if fin: break
        expect(tv.locator('.pad-comida')).to_be_visible()
        P['Ben'].click('[data-act=siguiente]')

    for q in P.values(): expect(q.locator('.card.winner')).to_be_visible()
    expect(tv.locator('.board-winner')).to_be_visible()
    P['Alia'].screenshot(path=f'{SHOTS}/pad-07-final.png', full_page=True)
    tv.screenshot(path=f'{SHOTS}/pad-08-tele-final.png')
    print('Visto:', vistos)
    print('Errores de página:', errors or 'ninguno')
    assert not errors
    br.close()
print('Prey Another Day: partida OK')
