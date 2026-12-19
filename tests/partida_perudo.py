"""Perudo: partida entera a 4 con tele (con Calza) y otra a 3 con los dados restantes ocultos.
Comprueba que nadie ve dados ajenos antes de destapar (ni en los móviles ni en la tele), que la app solo deja apuestas
válidas, que se destapa aunque haya móviles apagados, que en la tele nunca hay scroll, que se puede echar a alguien o
volver a tirar la ronda, y que si se cuelga el móvil que tiraba los dados lo hace otro.

Uso:  npm run build && npx vite preview --port 4175
      python tests/partida_perudo.py http://localhost:4175/ [carpeta_capturas]      (PE_SEED=n para variar)
"""
import sys, os, random
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/') + '?demo'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else 'tests/capturas'
os.makedirs(SHOTS, exist_ok=True)
random.seed(int(os.environ.get('PE_SEED', 3)))
errors = []
visto = {'rondas': 0, 'palifico': 0, 'calza': 0, 'apagados': 0, 'eliminados': 0}
TAMANOS = [(960, 540), (1280, 720), (1366, 768), (1920, 1080), (1920, 1200), (1024, 768)]

# Lo que no cabe en la tele: scroll, lienzo fuera de la pantalla o un recuadro con contenido cortado
MEDIR = """() => {
  const d = document.scrollingElement, r = [];
  if (d.scrollHeight > innerHeight + 1 || d.scrollWidth > innerWidth + 1) r.push(`scroll ${d.scrollWidth}x${d.scrollHeight}`);
  const b = document.querySelector('.tele-lienzo').getBoundingClientRect();
  if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) r.push('lienzo fuera');
  for (const el of document.querySelectorAll('.pe-tapete, .pe-puesto, .pe-lado, .pe-tele-top, .pe-tele-top > span')) {
    if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) r.push(`cortado ${el.className || el.textContent} ${el.scrollWidth}x${el.scrollHeight} > ${el.clientWidth}x${el.clientHeight}`);
  }
  const t = document.querySelector('.pe-tapete').getBoundingClientRect();
  for (const el of document.querySelectorAll('.pe-tapete p, .pe-tapete h1, .pe-tapete small, .pe-tapete .pe-x')) {
    const c = el.getBoundingClientRect();
    if (c.top < t.top - 1 || c.bottom > t.bottom + 1 || c.left < t.left || c.right > t.right) r.push(`se sale del tapete: ${el.textContent}`);
  }
  return r;
}"""

# Deja la ronda a medio tirar, como si el móvil que se lo había pedido se hubiera apagado justo entonces
COLGAR = """async (code) => {
  const db = await new Promise((r) => { const q = indexedDB.open('biblioteca-demo', 1); q.onsuccess = () => r(q.result); });
  await new Promise((r) => {
    const tx = db.transaction('kv', 'readwrite'), st = tx.objectStore('kv'), q = st.get('tree');
    q.onsuccess = () => {
      const t = q.result, sala = t.rooms[code];
      const { turn, apuestas, ...s } = sala.state;
      sala.state = { ...s, phase: 'tirar', dealer: 'movil-apagado', retry: 9 };
      st.put(t, 'tree');
    };
    tx.oncomplete = r;
  });
  new BroadcastChannel('biblioteca-demo').postMessage('change');
}"""

def mirar(tv, nombre, captura=False):
    for w, h in TAMANOS:
        tv.set_viewport_size({'width': w, 'height': h})
        tv.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))))')
        fallos = tv.evaluate(MEDIR)
        if fallos: errors.append(f'tele {nombre} {w}x{h}: {fallos}')
        if captura: tv.screenshot(path=f'{SHOTS}/pe-tele-{nombre}-{w}x{h}.png')
    tv.set_viewport_size({'width': 1280, 'height': 720}); tv.wait_for_timeout(60)

def person(ctx, name, url=BASE, vp=None):
    p = ctx.new_page()
    if vp: p.set_viewport_size(vp)
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.on('console', lambda m: errors.append(f'{name} (consola): {m.text}') if m.type == 'error' else None)
    p.goto(BASE); p.evaluate("localStorage.removeItem('biblioteca-nombre')")
    p.goto(url); p.reload()
    p.fill('input[name=name]', name); p.click('button:has-text("Entrar")')
    return p

def abrir(ctx, admin, opciones, nombres):
    admin.goto(BASE)
    admin.click('.game-open[data-juego="perudo"]'); admin.click('[data-open="perudo"]')
    sala = admin.locator('.room.room-open').first  # en espera y la más nueva, arriba
    code = sala.locator('.code').inner_text().strip()
    for o in opciones: sala.locator(f'[data-opt={o}]').click()
    tv = person(ctx, 'TV', BASE + f'#/pantalla/{code}', vp={'width': 1280, 'height': 720})
    sala.locator('.screen-row button', has_text='Activar').click()
    expect(tv.locator('.board-code')).to_have_text(code)
    P = {}
    for n in nombres:
        P[n] = person(ctx, n, BASE + f'#/sala/{code}'); P[n].click('[data-sit=J]')
        expect(P[n].locator('.seat-J')).to_contain_text(n)
    admin.goto(BASE + f'#/sala/{code}')
    admin.click('[data-act=launch]')
    return code, tv, P

valores = lambda loc: [int(x) for x in loc.evaluate_all('els => els.map((e) => e.dataset.v)')]
turno = lambda tv: tv.locator('.pe-puesto.turno').get_attribute('data-puesto')

def mirar_dados(p):
    """Levanto el cubilete, miro mis dados y lo vuelvo a tapar"""
    expect(p.locator('button.pe-mios .pe-cubilete')).to_be_visible()
    assert p.locator('.pe-mios .pe-dado').count() == 0, 'tapado no se ven los dados'
    p.click('[data-act=cubilete]')
    ds = valores(p.locator('.pe-mios .pe-dado'))
    assert ds, 'levantado se ven'
    return ds

def minimos(p):
    return {int(b.get_attribute('data-v')): (b.locator('small').inner_text().rstrip('+') if b.is_enabled() else None) for b in p.locator('.pe-valores button').all()}

def legales(previa, palifico, cambia):
    """Las mismas reglas, escritas aparte, para comparar con lo que ofrece la app"""
    r = {}
    for v in range(1, 7):
        if not previa: r[v] = None if v == 1 and not palifico else 1
        elif palifico: r[v] = previa[0] + 1 if v == previa[1] else (previa[0] + (v < previa[1]) if cambia else None)
        elif previa[1] == 1: r[v] = previa[0] + 1 if v == 1 else previa[0] * 2 + 1
        elif v == 1: r[v] = -(-previa[0] // 2)
        else: r[v] = previa[0] + (v <= previa[1])
    return r

def jugar_ronda(tv, P, dados, estado, opciones, n_ronda, animada=False):
    """Una ronda: mirar, apostar, dudar (o calza) y destapar. `dados` = los que tiene cada uno. Devuelve True si acaba la partida"""
    vivos = [n for n in P if dados[n]]
    total = sum(dados.values())
    tope = 5 * len(P) if 'ocultar' in opciones else total
    expect(tv.locator('.pe-tele-ronda')).to_have_text(f'Ronda {n_ronda}')
    expect(tv.locator('.pe-puesto.turno')).to_have_count(1)
    manos = {n: mirar_dados(P[n]) for n in vivos}
    for n in vivos: assert len(manos[n]) == dados[n], (n, manos[n], dados[n])
    pal = None
    if tv.locator('.pe-tele-top .pe-pal').count():
        pal = turno(tv); visto['palifico'] += 1
        assert dados[pal] == 1 and len(vivos) > 2 and pal not in estado['fue'], (pal, dados)
        if visto['palifico'] == 1: mirar(tv, 'palifico'); tv.screenshot(path=f'{SHOTS}/pe-07-tele-palifico.png'); P[pal].screenshot(path=f'{SHOTS}/pe-08-palifico.png')
    previa = None; autor = None
    if n_ronda > 1: assert turno(tv) == estado['abre'], 'abre quien toca'
    while True:
        n = turno(tv); p = P[n]
        expect(p.locator('.pe-selector')).to_be_visible()
        # La tele no enseña ningún dado de nadie mientras se apuesta
        assert tv.locator('.pe-puesto .pe-dados .pe-dado:not(.tapado)').count() == 0, 'la tele enseña dados'
        if 'ocultar' in opciones:
            assert tv.locator('.pe-puesto .pe-dados .pe-dado').count() == 0 and 'dados en la mesa' not in tv.locator('.pe-tele').inner_text()
            assert p.locator('.pe-cuantos').count() == 0 and 'en la mesa' not in p.locator('.pe-cab').inner_text()
        esperado = {v: (str(m) if m and m <= tope else None) for v, m in legales(previa, pal, n in estado['fue'] and n != pal).items()}
        assert minimos(p) == esperado if any(esperado.values()) else p.locator('.pe-valores').count() == 0, (previa, pal, minimos(p), esperado)
        otros = [x for x in vivos if x != autor]
        puede_calza = 'calza' in opciones and previa and not pal and len(vivos) > 2
        assert (P[otros[-1]].locator('.pe-calza').count() == 1) == bool(puede_calza), 'calza cuando toca'
        if autor: assert P[autor].locator('.pe-calza').count() == 0, 'quien apuesta no puede decir calza'
        # ¿Subo, dudo o calza?
        hay = sum(1 for m in manos.values() for d in m if previa and (d == previa[1] or (d == 1 and not pal)))
        quiere_calza = puede_calza and (hay == previa[0] or random.random() < .03)
        if previa and (quiere_calza or not any(esperado.values()) or previa[0] > total / 3 + 1 or random.random() < .25):
            tipo = 'calza' if quiere_calza else 'dudo'
            quien = random.choice(otros) if quiere_calza else n
            # Móviles apagados: basta con dos encendidos (quien duda y otro cualquiera)
            apagados = random.sample([x for x in P if x != quien], len(P) - 2) if random.random() < .5 else []
            for x in apagados: P[x].goto('about:blank')
            visto['apagados'] += bool(apagados)
            b = P[quien].locator('.pe-calza' if tipo == 'calza' else '.pe-dudo')
            b.click(); expect(b).to_contain_text('Seguro')
            if animada: P[quien].screenshot(path=f'{SHOTS}/pe-03-seguro.png')
            b.click()
            break
        v = random.choice([x for x, m in esperado.items() if m])
        m = int(esperado[v]); c = min(tope, m + (random.random() < .2))
        p.click(f'.pe-valores [data-v="{v}"]')
        p.click(f'.pe-cantidades [data-n="{c}"]')
        if animada and previa: p.screenshot(path=f'{SHOTS}/pe-01-apostar.png'); tv.screenshot(path=f'{SHOTS}/pe-02-tele-apuesta.png')
        p.click('[data-act=apostar]')
        expect(tv.locator('.pe-centro .pe-x')).to_have_attribute('data-apuesta', f'{c}x{v}')
        previa, autor = (c, v), n
    # ---- destape ----
    if animada:
        expect(tv.locator('.pe-grito')).to_be_visible(); tv.wait_for_timeout(500); mirar(tv, 'dudo'); tv.screenshot(path=f'{SHOTS}/pe-04-tele-dudo.png')
        expect(tv.locator('.pe-van')).to_be_visible(); mirar(tv, 'contando')
    ver = tv.locator('.pe-veredicto, .pe-tele-fin')
    expect(ver).to_be_visible(timeout=15000)
    for x in apagados: P[x].go_back(); expect(P[x].locator('.pe-destape')).to_be_visible(timeout=15000)
    # Lo que enseña la tele es lo que cada uno tenía en su móvil
    for x in vivos: assert sorted(valores(tv.locator(f'.pe-puesto[data-puesto="{x}"] .pe-dados .pe-dado'))) == sorted(manos[x]), x
    assert tv.locator('.pe-puesto .pe-dado.vale').count() == hay
    pierde = (None if hay == previa[0] else quien) if tipo == 'calza' else (quien if hay >= previa[0] else autor)
    fila = P[quien].locator('.pe-veredicto'); expect(fila).to_be_visible(timeout=15000)
    assert fila.get_attribute('data-hay') == str(hay) and fila.get_attribute('data-pierde') == (pierde or ''), (hay, previa, tipo, pierde, fila.inner_text())
    if tipo == 'calza': visto['calza'] += 1
    if tipo == 'calza' and not pierde and dados[quien] < 5: dados[quien] += 1
    if pierde: dados[pierde] -= 1
    quedan = [x for x in P if dados[x]]
    visto['rondas'] += 1; visto['eliminados'] += bool(pierde and not dados[pierde])
    if pal: estado['fue'].add(pal)
    if pierde:
        o = list(P); i = o.index(pierde)
        estado['abre'] = next(o[(i + k) % len(o)] for k in range(len(o)) if dados[o[(i + k) % len(o)]])
    elif n_ronda == 1: estado['abre'] = estado['primero']
    mirar(tv, 'veredicto', captura=animada)
    if animada: tv.screenshot(path=f'{SHOTS}/pe-05-tele-veredicto.png'); P[quien].screenshot(path=f'{SHOTS}/pe-06-veredicto.png', full_page=True)
    return len(quedan) == 1

def partida(ctx, admin, opciones, nombres):
    code, tv, P = abrir(ctx, admin, opciones, nombres)
    dados = {n: 5 for n in nombres}
    estado = {'abre': None, 'fue': set()}
    expect(tv.locator('.pe-puesto.turno')).to_have_count(1)
    estado['primero'] = turno(tv)
    for ronda in range(1, 80):
        if ronda == 2:
            for q in [tv, *P.values()]: q.emulate_media(reduced_motion='reduce')
        fin = jugar_ronda(tv, P, dados, estado, opciones, ronda, animada=ronda == 1)
        if fin: break
        # Dos pulsan a la vez: solo se pasa una ronda
        a, b = random.sample(nombres, 2)
        for q in (P[a], P[b]): expect(q.locator('[data-act=siguiente]')).to_be_visible(timeout=15000)
        P[a].evaluate("document.querySelector('[data-act=siguiente]').click()")
        P[b].evaluate("document.querySelector('[data-act=siguiente]')?.click()")
        for n in nombres:
            expect(P[n].locator('.pe-mesa')).to_be_visible()
            if not dados[n]: expect(P[n].locator('.pe-fuera')).to_be_visible(); assert P[n].locator('.pe-mios, .pe-selector').count() == 0
    gana = next(n for n in nombres if dados[n])
    expect(tv.locator('.board-winner')).to_have_text(f'¡Gana {gana}!')
    expect(P[gana].locator('.card.winner h1')).to_have_text('¡Has ganado!')
    mirar(tv, 'final')
    tv.screenshot(path=f'{SHOTS}/pe-09-tele-final.png'); P[gana].screenshot(path=f'{SHOTS}/pe-10-final.png', full_page=True)
    print(f'Partida a {len(nombres)} {opciones or ""}: gana {gana} en {ronda} rondas')
    return code, tv, P

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 390, 'height': 664})
    admin = person(ctx, 'Org')
    admin.click('text=Iniciar sesión'); admin.fill('input[name=user]', 'org'); admin.fill('input[name=pass]', 'demo')
    admin.click('.dialog button[type=submit]'); expect(admin.locator('.badge-admin')).to_be_visible()

    # ---- 1. A 4 con Calza, hasta el final ----
    code, tv, P = partida(ctx, admin, ['calza'], ['Alia', 'Ben', 'María del Carmen Lz.', 'Dori'])

    # ---- 2. Otra en la misma sala: volver a tirar, echar a alguien y que siga la partida ----
    P['Alia'].click('[data-act=volver]')
    admin.goto(BASE + f'#/sala/{code}'); admin.click('[data-act=launch]')
    expect(tv.locator('.pe-puesto.turno')).to_have_count(1)
    antes = {n: mirar_dados(p) for n, p in P.items()}
    P[turno(tv)].click('.pe-valores [data-v="5"]'); P[turno(tv)].click('[data-act=apostar]')
    expect(tv.locator('.pe-centro .pe-x')).to_have_attribute('data-apuesta', '1x5')
    abre = turno(tv)
    admin.reload()
    admin.locator('.seat-J li', has_text=abre).locator('button', has_text='Expulsar').click()
    admin.locator('.seat-J li', has_text=abre).locator('button', has_text='¿Expulsar?').click()
    expect(tv.locator('.pe-puesto')).to_have_count(3); expect(tv.locator('.pe-puesto.turno')).to_have_count(1)
    expect(tv.locator('.pe-tele-top')).to_contain_text('15 dados'); expect(tv.locator('.pe-centro .pe-x')).to_have_count(0)
    ahora = {n: mirar_dados(p) for n, p in P.items() if n != abre}
    assert any(ahora[n] != antes[n] for n in ahora), 'se ha vuelto a tirar'
    for q in [tv, *P.values()]: q.close()

    # ---- 3. A 3 con los dados restantes ocultos ----
    code, tv, P = partida(ctx, admin, ['ocultar'], ['Francisco José Rguez', 'Eva', 'Gema'])
    for q in [tv, *P.values()]: q.close()

    # ---- 4. El organizador también juega: vuelve a tirar la ronda. Y si se cuelga el móvil que tiraba, tira otro ----
    admin.goto(BASE); admin.click('.game-open[data-juego="perudo"]'); admin.click('[data-open="perudo"]')
    code = admin.locator('.room.room-open .code').first.inner_text().strip()
    hugo = person(ctx, 'Hugo', BASE + f'#/sala/{code}'); hugo.click('[data-sit=J]')
    admin.goto(BASE + f'#/sala/{code}'); admin.click('[data-sit=J]')
    expect(admin.locator('.seat-J')).to_contain_text('Hugo'); admin.click('[data-act=launch]')
    antes = [mirar_dados(admin), mirar_dados(hugo)]
    admin.click('text=Volver a tirar esta ronda'); admin.click('text=¿Volver a tirar?')
    expect(hugo.locator('button.pe-mios .pe-cubilete')).to_be_visible(); expect(admin.locator('button.pe-mios .pe-cubilete')).to_be_visible()
    ahora = [mirar_dados(admin), mirar_dados(hugo)]
    assert ahora != antes and [len(x) for x in ahora] == [5, 5], (antes, ahora)
    hugo.evaluate(COLGAR, code)
    for q in (admin, hugo): expect(q.locator('.pe-actual')).to_contain_text('Agitando')
    for q in (admin, hugo): expect(q.locator('button.pe-mios .pe-cubilete')).to_be_visible(timeout=15000)
    assert [len(mirar_dados(q)) for q in (admin, hugo)] == [5, 5]
    assert admin.locator('.pe-selector').count() + hugo.locator('.pe-selector').count() == 1, 'le toca a uno'
    br.close()

print('Visto:', visto)
assert visto['palifico'] and visto['calza'] and visto['apagados'] > 3 and visto['eliminados'] >= 5, 'faltan casos: prueba otra PE_SEED'
if errors:
    print('\n'.join(errors)); sys.exit(1)
print('partida_perudo: OK')
