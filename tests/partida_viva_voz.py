"""Partida en modo «A viva voz»: nadie escribe respuestas; el Insider marca Correcta/Incorrecta.
Equipo A con un móvil y equipo B con dos.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_viva_voz.py http://localhost:4175/
"""
import re, sys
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
    # Si el equipo tiene un solo móvil, primero sale la pantalla de paso
    p.locator('main .message-options, [data-act=soy-insider]').first.wait_for()
    if p.locator('[data-act=soy-insider]').count(): p.click('[data-act=soy-insider]')
    p.locator('.message-options .option').first.click()
    for i, c in enumerate(clues): p.locator('.clue-input input').nth(i).fill(c)
    p.get_by_role('button', name='Enviar pistas').click(); p.get_by_role('button', name='Sí, enviar').click()
    expect(p.get_by_role('button', name='Sí, enviar')).to_have_count(0)

def reveal(p): p.locator('button.clue-pick').first.click()
def aloud_prompt(p): expect(p.get_by_text('Decid vuestra respuesta en voz alta')).to_be_visible(); expect(p.locator('.answer input')).to_have_count(0)

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()
    admin.click('.game-open[data-juego="triangulacion"]'); admin.click('[data-open="triangulacion"]')
    admin.check('.room input[data-opt=vivaVoz]'); expect(admin.locator('.room input[data-opt=vivaVoz]')).to_be_checked()
    a = person(ctx, 'A1'); a.click('.room [data-sit=A]')
    b = person(ctx, 'B1'); b.click('.room [data-sit=B]')
    b2 = person(ctx, 'B2'); b2.click('.room [data-sit=B]')
    admin.click('[data-act=launch]')
    expect(a.get_by_text(re.compile('Eres el Insider|Soy el Insider'))).to_be_visible(); expect(b.get_by_text(re.compile('Eres el Insider|Soy el Insider'))).to_be_visible()
    write(b, ['Rojo', 'Cuento', 'Bosque']); write(a, ['Uno', 'Dos', 'Tres'])
    # Turno de B1: el equipo A (móvil A1) falla dos veces en voz alta
    reveal(a); aloud_prompt(a)
    expect(b.get_by_text('responde en voz alta')).to_be_visible()
    b.get_by_role('button', name='✗ Incorrecta').click()
    reveal(a); aloud_prompt(a); b.get_by_role('button', name='✗ Incorrecta').click()
    # Su equipo (B2 tiene móvil) destapa la última y lo dice en voz alta
    reveal(b2); aloud_prompt(b2); b.get_by_role('button', name='✓ Correcta').click()
    expect(a.get_by_text('¡Acertado!')).to_be_visible()
    expect(a.locator('.result .guess-log')).to_contain_text('(en voz alta)')
    a.get_by_role('button', name='Siguiente mensaje').click()
    # Turno de A1: el equipo B lo intercepta en voz alta a la primera
    reveal(b2); aloud_prompt(b)
    a.get_by_role('button', name='✓ Correcta').click()
    expect(b.get_by_text('¡Interceptado!')).to_be_visible()
    expect(b.locator('.game-score')).to_contain_text('2 B')
    br.close()
print('ERRORES:', errors or 'ninguno'); print('OK a viva voz')
