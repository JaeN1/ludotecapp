"""Prueba completa en modo demo: admin + 4 jugadores (una pestaña cada uno).

Uso:  npm run build && npx vite preview --port 4175   (en otra terminal)
      pip install playwright && playwright install chromium
      python tests/partida_demo.py http://localhost:4175/
"""
import re, sys, re, os
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []

def shot(p, name): p.screenshot(path=f'{SHOTS}/{name}.png', full_page=True)

def person(ctx, name):
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' else None)
    p.goto(BASE)
    # En el mismo navegador las pestañas comparten el nombre guardado: se borra para esta persona
    p.evaluate("localStorage.removeItem('biblioteca-nombre')"); p.reload()
    p.fill('input[name=name]', name)
    p.click('button:has-text("Entrar")')
    expect(p.locator('.online-list')).to_contain_text(name)
    return p

def write_clues(p, clues):
    # Si el equipo tiene un solo móvil, primero sale la pantalla de paso
    p.locator('main .message-options, [data-act=soy-insider]').first.wait_for()
    if p.locator('[data-act=soy-insider]').count(): p.click('[data-act=soy-insider]')
    p.locator('.message-options .option').first.click()
    expect(p.locator('.option.selected')).to_have_count(1)
    msg = p.locator('.option.selected span').first.inner_text()
    for i, c in enumerate(clues): p.locator('.clue-input input').nth(i).fill(c)
    p.get_by_role('button', name='Enviar pistas').click()
    p.get_by_role('button', name='Sí, enviar').click()
    expect(p.get_by_role('button', name='Sí, enviar')).to_have_count(0)
    return msg

def reveal(p): p.locator('button.clue-pick').first.click()
def guess(p, text):
    inp = p.locator('.answer input'); expect(inp).to_be_visible(); inp.fill(text)
    p.get_by_role('button', name='Bloquear respuesta').click()
def verdict(p, ok): p.get_by_role('button', name='✓ Correcta' if ok else '✗ Incorrecta').click()

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)

    admin = person(ctx, 'Antonio')
    expect(admin.locator('.online-list li .status').first).to_have_text('en espera')
    admin.click('.game-open'); admin.click('.slide-menu >> text=Ver reglas')
    expect(admin.locator('.dialog')).to_contain_text('Cómo se juega')
    expect(admin.locator('.online-list')).to_contain_text('mirando Triangulación')
    shot(admin, '01-reglas'); admin.click('.dialog .close')
    admin.click('text=Iniciar sesión')
    admin.fill('input[name=user]', 'antonio'); admin.fill('input[name=pass]', 'mal'); admin.click('.dialog button[type=submit]')
    expect(admin.locator('.dialog .error')).to_contain_text('incorrectos')
    admin.fill('input[name=pass]', 'demo'); admin.click('.dialog button[type=submit]')
    expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="triangulacion"]'); admin.click('[data-open="triangulacion"]')
    expect(admin.locator('.room')).to_have_count(1)
    code = admin.locator('.room .code').inner_text().strip(); print('sala', code)

    players = {}
    for name, team in [('Ana', 'A'), ('Beto', 'B'), ('Carla', 'A'), ('Dani', 'B')]:
        p = person(ctx, name)
        expect(p.locator('.room')).to_have_count(1)
        expect(p.locator('[data-act=launch]')).to_have_count(0)
        p.click(f'.room [data-sit={team}]')
        expect(p.locator(f'.room .seat-{team}')).to_contain_text(name)
        expect(p.locator('.online-list')).to_contain_text(f'sentado en {code}')
        players[name] = p
    ana, beto, carla, dani = players['Ana'], players['Beto'], players['Carla'], players['Dani']
    # Dani se cambia y vuelve
    dani.click('.room [data-sit=A]'); expect(dani.locator('.room .seat-A')).to_contain_text('Dani')
    expect(dani.locator('.room [data-sit]')).to_have_count(1)
    dani.click('.room [data-sit=B]'); expect(dani.locator('.room .seat-B')).to_contain_text('Dani')
    admin.select_option('.room select[data-opt=target]', '2')
    expect(ana.locator('.room select[data-opt=target]')).to_have_count(0)
    shot(admin, '02-biblioteca-admin'); shot(beto, '03-biblioteca-jugador')
    admin.click('[data-act=launch]')

    # Todos los sentados pasan al juego
    for p in (ana, beto, carla, dani):
        expect(p).to_have_url(re.compile(f'#/sala/{code}$'))
    expect(ana.get_by_text(re.compile('Eres el Insider|Soy el Insider'))).to_be_visible()
    expect(beto.get_by_text(re.compile('Eres el Insider|Soy el Insider'))).to_be_visible()
    expect(admin.locator('.room .phase')).to_contain_text('Ronda 1')
    expect(admin.locator('.online-list')).to_contain_text(f'jugando en {code}')
    shot(ana, '04-insider')

    msg_b = write_clues(beto, ['Rojo', 'Cuento', 'Bosque'])
    msg_a = write_clues(ana, ['Uno', 'Dos', 'Tres'])
    # Turno de Beto (B): A intercepta a la segunda
    reveal(carla); guess(carla, 'Nada'); verdict(beto, False)
    reveal(ana); guess(ana, msg_b)
    shot(beto, '05-insider-juzga'); verdict(beto, True)
    expect(dani.get_by_text('¡Interceptado!')).to_be_visible()
    dani.get_by_role('button', name='Siguiente mensaje').click()
    # Turno de Ana (A): el admin expulsa a Ana (Insider) → la ronda se reinicia con Carla
    expect(beto.locator('button.clue-pick')).to_have_count(3)
    admin.locator('.room .seat-A li', has_text='Ana').locator('button', has_text='Expulsar').click()
    admin.locator('.room .seat-A li', has_text='Ana').locator('button', has_text='¿Expulsar').click()
    expect(ana.get_by_text('Te han expulsado')).to_be_visible()
    expect(carla.get_by_text(re.compile('Eres el Insider|Soy el Insider'))).to_be_visible()
    expect(carla.locator('.game-score')).to_contain_text('A 1')
    # Ana no puede volver a sentarse
    ana.goto(BASE + f'#/sala/{code}'); expect(ana.get_by_text('Te han expulsado')).to_be_visible()

    # Ronda reiniciada: Carla (A) y Beto (B) — Beto termina antes
    m_b = write_clues(beto, ['Siete', 'Ocho', 'Nueve'])
    write_clues(carla, ['Diez', 'Once', 'Doce'])
    reveal(carla); guess(carla, m_b); verdict(beto, True)   # A llega a 2 → gana
    expect(dani.locator('.winner h1')).to_have_text('¡Gana el Equipo A!')
    shot(dani, '06-fin')
    dani.get_by_role('button', name='Volver a la sala para otra partida').click()
    expect(carla.locator('.big-code')).to_have_text(code)
    # El admin cierra la sala: todos lo ven
    admin.locator('.room button', has_text='Cerrar sala').click()
    admin.locator('.room button', has_text='¿Cerrar para todos?').click()
    expect(carla.get_by_text('Sala cerrada')).to_be_visible()
    expect(admin.locator('.room')).to_have_count(0)
    br.close()

print('ERRORES:', errors if errors else 'ninguno')
print('OK recorrido completo')
