"""Partida con un solo móvil por equipo (el resto del equipo juega en persona).

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_dos_moviles.py http://localhost:4175/
"""
import sys, re
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
errors = []

def person(ctx, name):
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')"); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    expect(p.locator('.online-list')).to_contain_text(name)
    return p

def write(p, clues):
    # Móvil compartido: pantalla de paso antes de enseñar la carta
    expect(p.get_by_text('Pasa el móvil a quien vaya a ser el')).to_be_visible()
    expect(p.locator('.message-options')).to_have_count(0)
    p.click('[data-act=soy-insider]')
    p.locator('main .message-options .option').first.click()
    msg = p.locator('.option.selected span').first.inner_text()
    for i, c in enumerate(clues): p.locator('main .clue-input input').nth(i).fill(c)
    p.get_by_role('button', name='Enviar pistas').click(); p.get_by_role('button', name='Sí, enviar').click()
    expect(p.get_by_role('button', name='Sí, enviar')).to_have_count(0)
    return msg

def reveal(p): p.locator('button.clue-pick').first.click()
def guess(p, t):
    inp = p.locator('.answer input'); expect(inp).to_be_visible(); inp.fill(t)
    p.get_by_role('button', name='Bloquear respuesta').click()

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="triangulacion"]'); admin.click('[data-open="triangulacion"]')
    expect(admin.locator('[data-act=launch]')).to_be_disabled()
    a = person(ctx, 'MovilA'); a.click('.room [data-sit=A]')
    expect(admin.locator('[data-act=launch]')).to_be_disabled()   # falta el equipo B
    b = person(ctx, 'MovilB'); b.click('.room [data-sit=B]')
    expect(admin.locator('[data-act=launch]')).to_be_enabled()
    admin.click('[data-act=launch]')
    expect(a.locator('[data-act=soy-insider]')).to_be_visible(); expect(b.locator('[data-act=soy-insider]')).to_be_visible()
    msg_b = write(b, ['Rojo', 'Cuento', 'Bosque'])
    # Tras enviar, el mensaje queda oculto (el móvil pasa al equipo)
    expect(b.locator('.secret-word')).to_have_count(0)
    b.click('[data-act=ver-mensaje]'); expect(b.locator('.secret-word')).to_have_text(msg_b)
    b.get_by_role('button', name='Ocultar').click()
    msg_a = write(a, ['Uno', 'Dos', 'Tres'])
    # Turno del móvil B: el móvil A (rivales) falla dos veces
    reveal(a); guess(a, 'Nada'); b.get_by_role('button', name='✗ Incorrecta').click()
    reveal(a); guess(a, 'Nada 2'); b.get_by_role('button', name='✗ Incorrecta').click()
    # Su propio equipo responde en voz alta: el Insider destapa y decide
    expect(b.get_by_text('Eres el único móvil de tu equipo')).to_be_visible()
    b.get_by_role('button', name='Destapar la última pista').click()
    expect(a.locator('.clue-revealed')).to_have_count(3)
    b.get_by_role('button', name='✓ Han acertado').click()
    expect(a.get_by_text('¡Acertado!')).to_be_visible()
    a.get_by_role('button', name='Siguiente mensaje').click()
    # Turno del móvil A: B intercepta
    reveal(b); guess(b, msg_a); a.get_by_role('button', name='✓ Correcta').click()
    expect(a.locator('.game-score')).to_contain_text('2 B')
    # Mientras, el próximo Insider del A prepara la carta en el móvil A
    expect(a.locator('.prox-carta')).to_contain_text('próximo Insider de tu equipo')
    a.click('[data-act=prox-abrir]'); a.locator('.prox-carta .option').nth(1).click()
    prox = a.locator('.prox-carta .option.selected span').first.inner_text()
    a.locator('.prox-carta .clue-input input').first.fill('Preparada'); a.click('[data-act=prox-cerrar]')
    a.get_by_role('button', name='Siguiente').first.click()
    # Ronda 2: pantalla de paso otra vez y la carta preparada
    expect(a.get_by_text('Ronda 2')).to_be_visible()
    expect(a.get_by_text('Si alguien preparó la carta')).to_be_visible()
    a.screenshot(path='/tmp/dm-paso.png')
    a.click('[data-act=soy-insider]')
    expect(a.locator('main .option.selected span').first).to_have_text(prox)
    expect(a.locator('main .clue-input input').first).to_have_value('Preparada')
    a.screenshot(path='/tmp/dm-ronda2.png')
    br.close()
print('ERRORES:', errors or 'ninguno'); print('OK dos móviles')
