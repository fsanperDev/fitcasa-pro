"""End-to-end functional test (Playwright, headless browser).

Requires the app running (e.g. `docker compose up` or backend + `npm run preview`) and an
admin account. Usage:

    pip install playwright pytest && playwright install chromium
    BASE_URL=http://localhost:8080 ADMIN_USERNAME=admin ADMIN_PASSWORD=... pytest e2e -s
"""
import os
import re
import time
import uuid

import pytest
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("BASE_URL", "http://localhost:4173")
ADMIN_USER = os.getenv("ADMIN_USERNAME", "admin")
ADMIN_PASS = os.getenv("ADMIN_PASSWORD", "admin-pass-123")
SHOTS = os.getenv("SCREENSHOTS_DIR", "e2e/screenshots")
CHROME = os.getenv("CHROME_PATH")  # optional system browser


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        kwargs = {"headless": True}
        if CHROME:
            kwargs["executable_path"] = CHROME
        b = p.chromium.launch(**kwargs)
        yield b
        b.close()


def shot(page, name):
    os.makedirs(SHOTS, exist_ok=True)
    page.screenshot(path=f"{SHOTS}/{name}.png", full_page=False)


def test_full_user_journey(browser):
    errors = []
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errors.append(m.text))
    username = "e2e_" + uuid.uuid4().hex[:6]

    # --- auth guard + register
    page.goto(BASE + "/calendario")
    expect(page).to_have_url(re.compile(r"/login$"))
    expect(page.get_by_role("heading", name="Iniciar sesión")).to_be_visible()
    shot(page, "01-login")
    page.get_by_role("button", name=re.compile("Crear una")).click()
    expect(page.get_by_role("heading", name="Crear cuenta")).to_be_visible()
    page.get_by_label("Usuario").fill(username)
    page.get_by_label("Contraseña").fill("secreto123")
    page.get_by_role("button", name="Registrarme").click()

    # --- empty account -> wizard on "Entrenar"
    expect(page.get_by_role("heading", name="Crea tu plan")).to_be_visible()
    page.get_by_role("button", name="Pecho").click()
    page.get_by_role("button", name="Espalda").click()
    shot(page, "02-wizard-grupos")
    nxt = page.get_by_role("button", name="Siguiente")
    nxt.click()                                            # 2 tiempo (30 by default)
    expect(page.get_by_text("Paso 2 de 7 · Tiempo")).to_be_visible()
    nxt.click()                                            # 3 material
    page.get_by_role("button", name="Mancuernas").click()
    nxt.click()                                            # 4 objetivo
    expect(nxt).to_be_disabled()
    page.get_by_role("button", name="Hipertrofia (volumen)").click()
    nxt.click()                                            # 5 periodo
    page.get_by_role("button", name=re.compile("Rutina semanal")).click()
    nxt.click()                                            # 6 nivel (intermedio default)
    nxt.click()                                            # 7 resumen
    expect(page.get_by_text("30 min / sesión")).to_be_visible()
    shot(page, "03-wizard-resumen")
    page.get_by_role("button", name="Generar plan").click()

    # --- plan view
    expect(page.get_by_role("heading", name="Hipertrofia (volumen) · Rutina semanal")).to_be_visible()
    expect(page.get_by_text("¡Plan creado! A entrenar 💪")).to_be_visible()
    expect(page.get_by_text(re.compile(r"Descanso activo")).first).to_be_visible()
    page.get_by_role("button", name="Serie 1").first.click()
    expect(page.get_by_role("button", name="Serie 1").first).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_text("1/4").first).to_be_visible()
    expect(page.get_by_text("Descanso", exact=True)).to_be_visible()  # rest timer
    shot(page, "04-plan-serie-descanso")
    page.get_by_role("button", name="Saltar").click()
    page.get_by_role("button", name=re.compile(r"Ver vídeo de")).first.click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Completar").click()
    expect(page.get_by_text("Primer Paso")).to_be_visible(timeout=8000)
    expect(page.get_by_text("Ya registrado hoy")).to_be_visible()
    shot(page, "05-trofeo")
    time.sleep(0.3)

    # --- checks persisted locally across reloads
    page.reload()
    expect(page.get_by_role("button", name="Serie 1").first).to_have_attribute("aria-pressed", "true")

    # --- calendar & trophies
    page.get_by_role("link", name="Calendario").first.click()
    expect(page.get_by_text("Récord personal · tu mejor semana")).to_be_visible()
    expect(page.get_by_text("1 días", exact=True)).to_be_visible()
    shot(page, "06-calendario")
    page.get_by_role("link", name="Logros").first.click()
    expect(page.get_by_role("heading", name="Sala de trofeos")).to_be_visible()
    expect(page.locator("text=/ 7")).to_be_visible()
    shot(page, "07-logros")

    # --- exercise library -> custom plan
    page.get_by_role("link", name="Ejercicios").first.click()
    page.get_by_label("Buscar ejercicio").fill("burpe")
    expect(page.get_by_text("Burpees")).to_be_visible()
    page.get_by_role("button", name="Añadir").first.click()
    page.get_by_label("Buscar ejercicio").fill("")
    page.get_by_role("button", name="Abdomen / Core").click()
    page.get_by_role("button", name="Añadir").first.click()
    expect(page.get_by_text("2 ejercicios")).to_be_visible()
    shot(page, "08-biblioteca")
    page.get_by_role("button", name="Crear plan").click()
    page.get_by_role("dialog").get_by_role("button", name="Crear plan").click()
    expect(page.get_by_role("heading", name="Mi plan personalizado")).to_be_visible()

    # --- my plans: two plans, delete the custom one
    page.get_by_role("link", name="Mis Planes").first.click()
    expect(page.locator("article")).to_have_count(2)
    page.get_by_role("button", name="Eliminar Mi plan personalizado").click()
    page.get_by_role("dialog").get_by_role("button", name="Eliminar").click()
    expect(page.locator("article")).to_have_count(1)
    shot(page, "09-mis-planes")

    # --- theme toggle persists
    page.get_by_role("button", name="Cambiar tema").click()
    assert "light" in page.evaluate("document.documentElement.className")
    page.reload()
    assert "light" in page.evaluate("document.documentElement.className")
    shot(page, "10-tema-claro")
    page.get_by_role("button", name="Cambiar tema").click()

    # --- non-admin cannot open admin
    page.goto(BASE + "/admin")
    expect(page).to_have_url(BASE + "/")

    # --- logout
    page.get_by_role("button", name="Cerrar sesión").click()
    expect(page).to_have_url(re.compile(r"/login$"))
    page.goto(BASE + "/")
    expect(page).to_have_url(re.compile(r"/login$"))

    # --- wrong password
    page.get_by_label("Usuario").fill(username)
    page.get_by_label("Contraseña").fill("incorrecta")
    page.get_by_role("button", name="Entrar").click()
    expect(page.get_by_role("alert")).to_have_text("Usuario o contraseña incorrectos")

    # --- admin
    page.get_by_label("Usuario").fill(ADMIN_USER)
    page.get_by_label("Contraseña").fill(ADMIN_PASS)
    page.get_by_role("button", name="Entrar").click()
    page.get_by_role("link", name="Admin").first.click()
    expect(page.get_by_role("heading", name="Administración")).to_be_visible()
    row = page.get_by_test_id(f"admin-user-{username}")
    expect(row).to_contain_text("Usuario")
    shot(page, "11-admin-usuarios")

    # create a user with the dialog, promote/demote with the role badge, delete it
    newbie = "nuevo_" + uuid.uuid4().hex[:5]
    page.get_by_role("button", name="Nuevo usuario").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Usuario").fill(newbie)
    dlg.get_by_label("Contraseña").fill("secreto123")
    dlg.get_by_role("button", name="Administrador").click()
    dlg.get_by_role("button", name="Crear").click()
    nrow = page.get_by_test_id(f"admin-user-{newbie}")
    expect(nrow.get_by_role("button", name=re.compile("Rol de .*: Admin"))).to_be_visible()
    nrow.get_by_role("button", name=re.compile("Rol de")).click()
    expect(nrow.get_by_role("button", name=re.compile("Rol de .*: Usuario"))).to_be_visible()
    nrow.get_by_role("button", name=f"Eliminar {newbie}").click()
    page.get_by_role("dialog").get_by_role("button", name="Eliminar").click()
    expect(page.get_by_test_id(f"admin-user-{newbie}")).to_have_count(0)

    # catalog: Full filter, add, edit, delete
    page.get_by_role("button", name="Catálogo").click()
    expect(page.get_by_text("ejercicios en el catálogo")).to_be_visible()
    page.get_by_role("button", name="Full", exact=True).click()
    expect(page.get_by_text("No hay ejercicios en este grupo.")).to_be_visible()
    page.get_by_role("button", name="Añadir ejercicio").click()
    dlg = page.get_by_role("dialog")
    expect(dlg.get_by_role("button", name="Intermedio")).to_have_attribute("aria-pressed", "true")
    dlg.get_by_label("Nombre").fill("Burpee E2E")
    dlg.get_by_role("button", name="Full", exact=True).click()
    shot(page, "12-admin-nuevo-ejercicio")
    dlg.get_by_role("button", name="Añadir", exact=True).click()
    expect(page.get_by_text("Burpee E2E")).to_be_visible()
    page.get_by_role("button", name="Editar Burpee E2E").click()
    dlg = page.get_by_role("dialog")
    dlg.get_by_label("Nombre").fill("Burpee E2E editado")
    dlg.get_by_role("button", name="Guardar cambios").click()
    expect(page.get_by_text("Burpee E2E editado")).to_be_visible()
    shot(page, "13-admin-catalogo")
    page.get_by_role("button", name="Eliminar Burpee E2E editado").click()
    page.get_by_role("dialog").get_by_role("button", name="Eliminar").click()
    expect(page.get_by_text("No hay ejercicios en este grupo.")).to_be_visible()

    assert not errors, errors
    ctx.close()


def test_mobile_layout(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.goto(BASE + "/login")
    shot(page, "14-movil-login")
    page.get_by_label("Usuario").fill(ADMIN_USER)
    page.get_by_label("Contraseña").fill(ADMIN_PASS)
    page.get_by_role("button", name="Entrar").click()
    nav = page.locator("nav").last
    expect(nav.get_by_role("link", name="Calendario")).to_be_visible()
    nav.get_by_role("link", name="Ejercicios").click()
    expect(page.get_by_role("heading", name="Biblioteca de ejercicios")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "horizontal overflow on mobile"
    shot(page, "15-movil-ejercicios")
    ctx.close()
