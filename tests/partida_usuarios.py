"""Usuarios y roles: el owner crea un admin y un usuario; el usuario abre salas y gestiona solo las suyas;
el admin da de alta usuarios (no admins); al desactivar a alguien pierde los permisos al momento.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_usuarios.py http://localhost:4175/ [carpeta_capturas]
Con los emuladores de Firebase (reglas de verdad): EMU=1 python tests/partida_usuarios.py …
(necesita una cuenta org@biblioteca.local / demo123 dada de alta en members).
"""
import os, sys
from playwright.sync_api import sync_playwright, expect

EMU = os.environ.get('EMU')
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + ('?emu&pestana' if EMU else '?demo')
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
CLAVE = 'demo123' if EMU else 'demo'
os.makedirs(SHOTS, exist_ok=True)
errors = []

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 844})

    def abrir(nombre):
        p = ctx.new_page(); p.on('pageerror', lambda e: errors.append(f'{nombre}: {e}'))
        p.goto(BASE); p.evaluate("localStorage.clear()"); p.reload()
        p.fill('input[name=name]', nombre); p.click('button:has-text("Entrar")')
        expect(p.get_by_role('button', name='Iniciar sesión')).to_be_visible()
        return p

    def entrar(p, usuario, clave, rol):
        p.click('.who >> text=Iniciar sesión'); p.fill('input[name=user]', usuario); p.fill('input[name=pass]', clave)
        p.click('.dialog button[type=submit]')
        if rol: expect(p.locator('[data-act=cuenta]')).to_contain_text(rol)

    def crear(p, nombre, usuario, rol=None):
        p.click('[data-act=nuevo-usuario]')
        p.fill('input[name=nombre]', nombre); p.fill('input[name=usuario]', usuario)
        if rol: p.select_option('select[name=rol]', rol)
        clave = p.input_value('input[name=clave]')
        p.click('.dialog button[type=submit]')
        return clave

    def abrir_sala(p, juego='triangulacion'):
        antes = p.locator('.room').count()
        p.click(f'.game-open[data-juego="{juego}"]'); p.click(f'[data-open="{juego}"]')
        expect(p.locator('.room')).to_have_count(antes + 1)

    # Owner: crea un admin y un usuario sin perder su sesión
    owner = abrir('Org'); entrar(owner, 'org', CLAVE, 'owner')
    owner.screenshot(path=f'{SHOTS}/usuarios-0-portada.png')
    owner.click('.who >> text=Usuarios')
    expect(owner.get_by_role('heading', name='Usuarios')).to_be_visible()
    expect(owner.get_by_text('Todavía no hay usuarios')).to_be_visible()
    clave_adan = crear(owner, 'Adan', 'Adan', 'admin')
    expect(owner.locator('[data-dato=clave]')).to_have_text(clave_adan)
    expect(owner.locator('[data-dato=usuario]')).to_have_text('adan')
    owner.screenshot(path=f'{SHOTS}/usuarios-1-creado.png')
    owner.click('[data-act=hecho]')
    owner.click('[data-act=nuevo-usuario]'); owner.screenshot(path=f'{SHOTS}/usuarios-2-nuevo.png'); owner.click('.dialog .close')
    clave_uma = crear(owner, 'Uma', 'uma@example.com'); owner.click('[data-act=hecho]')
    expect(owner.locator('.usuario')).to_have_count(2)
    expect(owner.locator('[data-act=cuenta]')).to_contain_text('owner')
    # Errores: usuario repetido y usuario no válido
    crear(owner, 'Otro', 'adan'); expect(owner.locator('.dialog .error')).to_contain_text('ya existe')
    owner.fill('input[name=usuario]', 'con ñ'); owner.click('.dialog button[type=submit]')
    expect(owner.locator('.dialog .error')).to_contain_text('sin tilde')
    owner.click('.dialog .close')
    expect(owner.locator('.usuario')).to_have_count(2)
    owner.screenshot(path=f'{SHOTS}/usuarios-3-lista.png')
    owner.click('text=← LudotecAPP'); abrir_sala(owner)
    sala_owner = owner.locator('.room .code').inner_text().strip()

    # Usuario: contraseña mala, luego buena; abre su sala y solo gestiona la suya
    uma = abrir('Uma')
    expect(uma.locator('[data-open]')).to_have_count(0)
    entrar(uma, 'uma@example.com', 'mala-clave', None)
    expect(uma.locator('.dialog .error')).to_contain_text('incorrectos')
    uma.fill('input[name=pass]', clave_uma); uma.click('.dialog button[type=submit]')
    expect(uma.locator('[data-act=cuenta]')).to_contain_text('usuario')
    expect(uma.locator('.who >> text=Usuarios')).to_have_count(0)
    abrir_sala(uma, 'the-mind')
    ajena = uma.locator('.room', has_text=sala_owner)
    suya = uma.locator('.room', has_not_text=sala_owner)
    expect(ajena.locator('button:has-text("Cerrar sala")')).to_have_count(0)
    expect(ajena.locator('[data-act=cambiar-juego]')).to_have_count(0)
    expect(ajena.locator('[data-sit]').first).to_be_visible()
    expect(suya.locator('button:has-text("Cerrar sala")')).to_be_visible()
    sala_uma = suya.locator('.code').inner_text().strip()
    uma.screenshot(path=f'{SHOTS}/usuarios-4-usuario.png', full_page=True)
    uma.evaluate("location.hash = '#/usuarios'")
    expect(uma.get_by_text('solo para el owner y los admins')).to_be_visible()
    uma.evaluate("location.hash = '#/'")

    # En su sala conecta una tele, expulsa y lanza
    tv = ctx.new_page(); tv.on('pageerror', lambda e: errors.append(f'tv: {e}'))
    tv.goto(BASE + '#/tv'); pin = tv.locator('.tele .board-code')
    expect(pin).to_have_text(__import__('re').compile(r'^[A-HJKMNP-Z2-9]{4}$'))
    suya.locator('.pair-tv input').fill(pin.inner_text().strip()); suya.locator('[data-act=pair-tv]').click()
    expect(tv.locator('.board-code')).to_have_text(sala_uma)
    inv = [abrir('Ines'), abrir('Ivan')]
    for p in inv: p.locator('.room', has_text=sala_uma).locator('[data-sit]').click()
    ivan = suya.locator('li', has_text='Ivan')
    ivan.locator('text=Expulsar').click(); ivan.locator('text=¿Expulsar?').click()
    expect(inv[1].get_by_text('Te han expulsado de esta sala')).to_be_visible()
    suya.locator('[data-sit]').click(); suya.locator('[data-act=launch]').click()
    expect(inv[0]).to_have_url(__import__('re').compile(f'#/sala/{sala_uma}'))
    uma.evaluate("location.hash = '#/'"); uma.wait_for_timeout(300); uma.evaluate("location.hash = '#/'")
    # Cambia a un juego distinto con la partida en marcha y cierra la sala
    suya.locator('[data-act=cambiar-juego]').click(); suya.locator('[data-juego-sala="artista-falso"]').click()
    suya.locator('[data-act=terminar-y-cambiar]').click()
    expect(suya.locator('.phase')).to_contain_text('Artista falso')
    suya.locator('button:has-text("Cerrar sala")').click(); suya.locator('button:has-text("¿Cerrar para todos?")').click()
    expect(uma.locator('.room')).to_have_count(1)
    expect(uma.locator('.error')).to_have_count(0)

    # Cambia su contraseña
    uma.click('[data-act=cuenta]'); uma.click('.cambiar-clave summary')
    uma.fill('input[name=actual]', 'no-es-esta'); uma.fill('input[name=nueva]', 'nueva-clave'); uma.click('.dialog button[type=submit]')
    expect(uma.locator('.dialog .error')).to_contain_text('actual no es correcta')
    uma.fill('input[name=actual]', clave_uma); uma.click('.dialog button[type=submit]')
    expect(uma.get_by_text('Contraseña cambiada')).to_be_visible()
    uma.screenshot(path=f'{SHOTS}/usuarios-5-cuenta.png')
    uma.click('[data-act=cerrar-sesion]'); expect(uma.locator('.who >> text=Iniciar sesión')).to_be_visible()
    entrar(uma, 'uma@example.com', 'nueva-clave', 'usuario')

    # Admin: ve todas las salas como gestor, crea usuarios (sin elegir rol) y no toca a otros admins
    adan = abrir('Adan'); entrar(adan, 'adan', clave_adan, 'admin')
    expect(adan.locator('.room button:has-text("Cerrar sala")')).to_be_visible()
    adan.click('.who >> text=Usuarios')
    expect(adan.locator('[data-usuario="adan"] button')).to_have_count(0)
    expect(adan.locator('button:has-text("Hacer admin")')).to_have_count(0)
    adan.click('[data-act=nuevo-usuario]'); expect(adan.locator('select[name=rol]')).to_have_count(0); adan.click('.dialog .close')
    crear(adan, 'Ugo', 'ugo'); adan.click('[data-act=hecho]')
    expect(adan.locator('.usuario')).to_have_count(3)

    # Desactivar: Uma pierde los permisos sin recargar; y al activarla los recupera
    fila = adan.locator('[data-usuario="uma@example.com"]')
    fila.locator('text=Desactivar').click(); fila.locator('text=¿Quitarle los permisos?').click()
    expect(uma.locator('[data-act=cuenta]')).to_contain_text('sin permisos')
    expect(uma.locator('[data-open]')).to_have_count(0)
    expect(fila.locator('.badge-admin')).to_have_text('desactivado')
    adan.screenshot(path=f'{SHOTS}/usuarios-6-admin.png')
    fila.get_by_role('button', name='Activar').click()
    expect(uma.locator('[data-act=cuenta]')).to_contain_text('usuario')

    # El owner asciende a Uma y degrada a Adan, que sale de la pantalla de usuarios
    owner.click('.who >> text=Usuarios')
    f = owner.locator('[data-usuario="uma@example.com"]')
    f.locator('text=Hacer admin').click(); f.locator('text=¿Dar permisos de admin?').click()
    expect(uma.locator('.who >> text=Usuarios')).to_be_visible()
    f = owner.locator('[data-usuario="adan"]')
    f.locator('text=Quitar admin').click(); f.locator('text=¿Dejar como usuario?').click()
    expect(adan.get_by_text('solo para el owner y los admins')).to_be_visible()
    ancho = owner.evaluate('document.documentElement.scrollWidth')
    assert ancho <= 390, f'scroll horizontal: {ancho}'
    br.close()
print('ERRORES:', errors or 'ninguno'); assert not errors; print('OK usuarios')
