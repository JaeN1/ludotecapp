"""Salir del modo pantalla: nadie se queda atrapado en la tele de una sala.

El 21 dic. 2026 la cuenta del owner quedó como pantalla activa de una sala y, desde entonces, al iniciar sesión
en cualquier aparato la app lo llevaba a esa pantalla, sin cabecera ni botones.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_salir_pantalla.py http://localhost:4175/ [carpeta_capturas]
"""
import sys, os, re
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
errors = []
MOVIL = {'width': 393, 'height': 760}

def salir(p):
    b = p.locator('[data-act=salir-pantalla]')
    expect(b).to_be_in_viewport(ratio=1)
    b.click(); expect(b).to_have_text('¿Dejar de ser pantalla?'); b.click()

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport=MOVIL)
    # Como en el iPhone: Safari no deja poner una web a pantalla completa y ese botón no sale
    ctx.add_init_script("for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(Document.prototype, k, { get: () => false })")
    org = ctx.new_page(); org.on('pageerror', lambda e: errors.append(f'org: {e}'))
    org.goto(BASE); org.fill('input[name=name]', 'Org'); org.click('button:has-text("Entrar")')
    org.click('text=Iniciar sesión'); org.fill('input[name=user]', 'org'); org.fill('input[name=pass]', 'demo')
    org.click('.dialog button[type=submit]'); expect(org.locator('.badge-admin')).to_be_visible()
    org.click('.game-open[data-juego="smart10"]'); org.click('[data-open="smart10"]')
    code = org.locator('.room .code').inner_text().strip()
    fila = org.locator('.room .screen-row')

    # 1. El organizador toca en su móvil el enlace de la pantalla: puede salir antes de que la activen
    org.click('.screens .hint a')
    expect(org.get_by_text('Esperando a que el organizador active esta pantalla')).to_be_visible()
    salir(org)
    expect(org.locator('.room')).to_be_visible(); expect(fila).to_have_count(0)

    # 2. Vuelve a abrirlo, atrás y se activa a sí mismo: ya no lo lleva a la pantalla, ni ahora ni al entrar de nuevo
    org.click('.screens .hint a'); expect(org.get_by_text('Esperando a que el organizador active esta pantalla')).to_be_visible(); org.go_back()
    fila.locator('button', has_text='Activar').click(); expect(fila).to_contain_text('activa')
    org.wait_for_timeout(500); assert '#/pantalla' not in org.url, org.url
    org.goto('about:blank'); org.goto(BASE); expect(org.locator('.room')).to_be_visible()
    org.wait_for_timeout(500); assert '#/pantalla' not in org.url, org.url

    # 3. La pestaña que se quedó atrapada (…#/pantalla/CODIGO) tiene cómo salir, y deja de ser pantalla
    org.goto(BASE + f'#/pantalla/{code}'); org.reload()
    expect(org.locator('.board-code')).to_have_text(code)
    org.screenshot(path=f'{SHOTS}/salir-1-movil.png')
    salir(org)
    expect(org.locator('.room')).to_be_visible(); expect(fila).to_have_count(0)
    org.reload(); expect(org.locator('.room')).to_be_visible(); assert '#/pantalla' not in org.url, org.url

    # 4. Una tele que ha entrado con la misma cuenta: se empareja y pasa ella, no el móvil
    tv = ctx.new_page(); tv.set_viewport_size({'width': 1280, 'height': 720}); tv.on('pageerror', lambda e: errors.append(f'tv: {e}'))
    tv.goto(BASE); tv.evaluate('(uid) => sessionStorage.setItem("demo-uid", uid)', org.evaluate('sessionStorage.getItem("demo-uid")'))
    tv.goto(BASE + '#/tv'); tv.reload()
    pin = tv.locator('.tele .board-code'); expect(pin).to_have_text(re.compile(r'^[A-HJKMNP-Z2-9]{4}$'))
    org.fill('.room .pair-tv input', pin.inner_text().strip()); org.click('.room [data-act=pair-tv]')
    expect(tv.locator('.board-code')).to_have_text(code); assert tv.url.endswith(f'#/pantalla/{code}/tele'), tv.url
    expect(fila).to_contain_text('activa'); org.wait_for_timeout(500); assert '#/pantalla' not in org.url, org.url
    tv.reload(); expect(tv.locator('.board-code')).to_have_text(code)
    tv.screenshot(path=f'{SHOTS}/salir-2-tele.png')
    # Salir en la tele la devuelve al código, y desde ahí se puede ir a LudotecAPP
    salir(tv); expect(pin).to_have_text(re.compile(r'^[A-HJKMNP-Z2-9]{4}$')); expect(fila).to_have_count(0)
    tv.click('[data-act=no-es-tele]'); expect(tv.locator('.room')).to_be_visible()

    # 5. Un invitado (un uid por aparato) sí vuelve a su pantalla al abrir la web, también con la partida en marcha, y puede salir
    def invitado(nombre):
        p = ctx.new_page(); p.on('pageerror', lambda e: errors.append(f'{nombre}: {e}'))
        p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')"); p.reload()
        p.fill('input[name=name]', nombre); p.click('button:has-text("Entrar")'); return p
    ipad = invitado('iPad'); ipad.click('.room [data-sit]')
    for n in ('Ana', 'Beto'): invitado(n).click('.room [data-sit]')
    li = org.locator('.room .seats li', has_text='iPad')
    li.locator('button', has_text='📺').click(); li.locator('button', has_text='¿Usar como pantalla?').click()
    expect(ipad.locator('.board-code')).to_have_text(code)
    org.click('[data-act=launch]'); expect(ipad.locator('.tele-lienzo')).to_be_visible()
    ipad.goto('about:blank'); ipad.goto(BASE); expect(ipad.locator('.tele-lienzo')).to_be_visible()
    ipad.screenshot(path=f'{SHOTS}/salir-3-partida.png')
    salir(ipad); expect(ipad.locator('.room')).to_be_visible()
    ipad.reload(); expect(ipad.locator('.room')).to_be_visible(); assert '#/pantalla' not in ipad.url, ipad.url
    br.close()
print('ERRORES:', errors or 'ninguno'); print('OK salir de pantalla')
sys.exit(1 if errors else 0)
