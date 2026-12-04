"""E2E test of the serverless GitHub Pages build (VITE_STORAGE=local), served exactly
like GitHub Pages (subpath + 404.html fallback) with NO backend running.

    cd frontend && VITE_STORAGE=local VITE_BASE=/fitcasa/ npm run build && cp dist/index.html dist/404.html && cd ..
    python e2e/pages_server.py --dir frontend/dist --base /fitcasa/ --port 4180 &
    PAGES_URL=http://127.0.0.1:4180/fitcasa pytest e2e/test_pages_local.py -s
"""
import os
import re

import pytest
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("PAGES_URL", "http://127.0.0.1:4180/fitcasa")
CHROME = os.getenv("CHROME_PATH")
SHOTS = os.getenv("SCREENSHOTS_DIR", "e2e/screenshots")


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, **({"executable_path": CHROME} if CHROME else {}))
        yield b
        b.close()


def register(page, user, pw="secreto123"):
    page.get_by_role("button", name=re.compile("Crear una")).click()
    page.get_by_label("Usuario").fill(user)
    page.get_by_label("Contraseña").fill(pw)
    page.get_by_role("button", name="Registrarme").click()


def test_serverless_pages_build(browser):
    ctx = browser.new_context(viewport={"width": 1366, "height": 860})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    api_calls = []
    page.on("request", lambda r: "/api/" in r.url and api_calls.append(r.url))

    # deep link on a static host -> 404.html boots the SPA -> login
    page.goto(BASE + "/calendario")
    expect(page.get_by_role("heading", name="Iniciar sesión")).to_be_visible()
    expect(page.get_by_text("Versión sin servidor")).to_be_visible()
    os.makedirs(SHOTS, exist_ok=True)
    page.screenshot(path=f"{SHOTS}/pages-01-login.png")

    # first account on the device becomes admin
    register(page, "dueno")
    expect(page.get_by_role("heading", name="Crea tu plan")).to_be_visible()
    expect(page.get_by_role("link", name="Admin").first).to_be_visible()

    # wizard -> plan generated in the browser
    page.get_by_role("button", name="Pecho").click()
    page.get_by_role("button", name="Espalda").click()
    nxt = page.get_by_role("button", name="Siguiente")
    nxt.click(); nxt.click()
    page.get_by_role("button", name="Mancuernas").click()
    nxt.click()
    page.get_by_role("button", name="Hipertrofia (volumen)").click()
    nxt.click()
    page.get_by_role("button", name=re.compile("Rutina semanal")).click()
    nxt.click(); nxt.click()
    page.get_by_role("button", name="Generar plan").click()
    expect(page.get_by_role("heading", name="Hipertrofia (volumen) · Rutina semanal")).to_be_visible()
    # same result as the original for this configuration
    for name in ["Flexiones diamante", "Flexiones clásicas", "Flexiones inclinadas"]:
        expect(page.get_by_role("heading", name=name)).to_be_visible()
    page.get_by_role("button", name="Serie 1").first.click()
    page.get_by_role("button", name="Saltar").click()
    page.get_by_role("button", name="Completar").click()
    expect(page.get_by_text("Primer Paso")).to_be_visible(timeout=8000)
    page.screenshot(path=f"{SHOTS}/pages-02-plan.png")

    # everything persists after a full reload (IndexedDB)
    page.reload()
    expect(page.get_by_role("heading", name="Hipertrofia (volumen) · Rutina semanal")).to_be_visible()
    expect(page.get_by_role("button", name="Serie 1").first).to_have_attribute("aria-pressed", "true")
    page.get_by_role("link", name="Calendario").first.click()
    expect(page.get_by_text("1 días", exact=True)).to_be_visible()
    page.get_by_role("link", name="Logros").first.click()
    expect(page.locator("text=/ 7")).to_be_visible()

    # admin: create a second user, catalog add
    page.get_by_role("link", name="Admin").first.click()
    page.get_by_role("button", name="Nuevo usuario").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Usuario").fill("invitado")
    dlg.get_by_label("Contraseña").fill("secreto123")
    dlg.get_by_role("button", name="Crear").click()
    expect(page.get_by_test_id("admin-user-invitado")).to_be_visible()
    page.get_by_role("button", name="Catálogo").click()
    expect(page.get_by_text("ejercicios en el catálogo")).to_be_visible()
    page.get_by_role("button", name="Añadir ejercicio").click()
    page.get_by_role("dialog").get_by_label("Nombre").fill("Plancha con toque de hombro")
    page.get_by_role("dialog").get_by_role("button", name="Añadir", exact=True).click()
    expect(page.get_by_text("Plancha con toque de hombro")).to_be_visible()
    page.screenshot(path=f"{SHOTS}/pages-03-admin.png")

    # second user: own empty data, no admin, wrong password rejected
    page.get_by_role("button", name="Cerrar sesión").click()
    page.get_by_label("Usuario").fill("invitado")
    page.get_by_label("Contraseña").fill("mala-clave")
    page.get_by_role("button", name="Entrar").click()
    expect(page.get_by_role("alert")).to_have_text("Usuario o contraseña incorrectos")
    page.get_by_label("Contraseña").fill("secreto123")
    page.get_by_role("button", name="Entrar").click()
    expect(page.get_by_role("heading", name="Crea tu plan")).to_be_visible()
    expect(page.get_by_role("link", name="Admin")).to_have_count(0)
    page.get_by_role("link", name="Mis Planes").first.click()
    expect(page.get_by_text("Aún no tienes planes")).to_be_visible()
    page.goto(BASE + "/admin")
    expect(page).to_have_url(re.compile(r"/fitcasa/?$"))

    assert not api_calls, f"the serverless build must not call any API: {api_calls[:3]}"
    assert not errors, errors
    ctx.close()
