# Dos "teléfonos" contra un Supabase simulado. Uso: levantar vite en :5173 con
# VITE_SUPABASE_URL=http://fake.test VITE_SUPABASE_ANON_KEY=x y ejecutar.
from playwright.sync_api import sync_playwright
rooms = {}
def rpc(route):
    r = route.request
    if r.method == "OPTIONS":
        return route.fulfill(status=200, headers={"access-control-allow-origin":"*","access-control-allow-headers":"*"})
    if "/rest/v1/rpc/" not in r.url:
        return route.fulfill(status=202, headers={"access-control-allow-origin":"*"})
    name, b = r.url.split("/")[-1], r.post_data_json
    c = b["p_code"]
    if name == "create_room":
        out = c not in rooms; rooms.setdefault(c, {"state": b["p_state"], "version": 1})
    elif name == "get_room":
        out = [rooms[c]] if c in rooms else []
    else:
        out = None
        if rooms[c]["version"] == b["p_version"]:
            out = b["p_version"] + 1; rooms[c] = {"state": b["p_state"], "version": out}
    route.fulfill(json=out, headers={"access-control-allow-origin":"*"})
with sync_playwright() as p:
    br = p.chromium.launch(); errors = []
    def phone():
        ctx = br.new_context(viewport={"width":390,"height":844}, service_workers="block")
        ctx.route("http://fake.test/**", rpc); g = ctx.new_page(); g.on("pageerror", lambda e: errors.append(str(e)))
        g.goto("http://localhost:5173"); return g
    wake = lambda g: (g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"), g.wait_for_timeout(300))
    nav = lambda g, t: g.locator(".bottom-nav").get_by_text(t).click()
    a, b = phone(), phone()
    a.get_by_text("Crear sala nueva").click(); a.wait_for_timeout(300)
    code = next(iter(rooms)); rooms[code]["state"]["gems"] = 40
    b.get_by_placeholder("Código de invitación").fill(code); b.get_by_text("Unirse").click(); b.wait_for_timeout(300)
    assert rooms[code]["state"]["gems"] == 40 and rooms[code]["version"] == 1, "unirse no debe escribir"
    for g in (a, b): nav(g, "Juegos"); g.get_by_text("Jugar partida").click()
    wake(a); wake(b)
    assert b.locator(".cell").nth(0).is_disabled(), "O no puede jugar primero"
    a.locator(".cell").nth(0).click(); a.wait_for_timeout(300); wake(b)
    assert b.locator(".cell").nth(0).inner_text() == "X"
    b.locator(".cell").nth(4).click(); b.wait_for_timeout(300); wake(a)
    assert a.locator(".cell").nth(4).inner_text() == "O"
    nav(b, "Equipo"); b.locator(".avatar-choice").nth(2).click(); b.wait_for_timeout(300)
    s = rooms[code]["state"]
    assert s["players"][1]["avatar"] == "🐉" and s["players"][0]["avatar"] == "🧙" and s["gems"] == 25
    nav(a, "Isla"); wake(a); a.get_by_text("Mejorar").click(); a.wait_for_timeout(300)
    assert rooms[code]["state"]["islandLevel"] == 2 and rooms[code]["state"]["game"]["moves"] == 2
    b.reload(); b.wait_for_timeout(500); assert code in b.content(), "la sala se recuerda"
    b.screenshot(path="/tmp/b.png", full_page=True)
    assert not errors, errors
    print("OK")
