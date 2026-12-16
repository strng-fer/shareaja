"""Run against an isolated local production build. See README for setup."""
import base64
import re
import secrets
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:3471"
ICON = Path("public/icon-192.png")
PNG = "data:image/png;base64," + base64.b64encode(ICON.read_bytes()).decode()


def seed(page, **options):
    code = secrets.token_hex(8)
    response = page.request.post(f"{BASE}/api/{code}", data={
        "text": "", "file": {"name": "test.png", "type": "image/png", "data": PNG}, **options
    })
    assert response.ok
    return f"{BASE}/{code}"


def home(page):
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    page.goto(BASE)
    page.wait_for_timeout(6100)
    page.reload()
    assert page.url == BASE + "/"
    assert not any("/api/" in url or url.endswith("/new") for url in requests)
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 760})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.get_by_role("button", name=re.compile("Aktifkan tema")).click()
    page.get_by_label("Buka kode clipboard").fill("api")
    page.get_by_role("button", name="Buka", exact=True).click()
    expect(page.locator("form").get_by_role("alert")).to_be_visible()
    page.get_by_text("Share your text").press("Enter")
    page.wait_for_url(re.compile(r"/[a-f0-9]{8}$"))
    expect(page.get_by_text("Storage: Memory + Local Backup")).to_be_visible()
    page.get_by_text("ShareAja", exact=True).click()
    page.wait_for_url(BASE + "/")
    value = "Rapat & catatan\nTeks dari HP 🌿"
    page.goto(BASE + "/?text=" + quote(value))
    page.get_by_text("Batalkan").click()
    assert page.url == BASE + "/"
    expect(page.get_by_label("Teks yang diterima")).to_have_count(0)
    page.goto(BASE + "/?text=" + quote(value))
    expect(page.get_by_text("Teks siap dibagikan")).to_be_visible()
    page.get_by_text("Share your text").click()
    expect(page.get_by_label("Isi clipboard")).to_have_value(value)
    expect(page.get_by_text(re.compile("SYNCED"))).to_be_visible()
    code = page.url.split("/")[-1]
    assert re.fullmatch(r"[0-9a-f]{8}", code)
    page.goto(BASE)
    page.get_by_label("Buka kode clipboard").fill(code)
    page.get_by_role("button", name="Buka", exact=True).click()
    expect(page.get_by_label("Isi clipboard")).to_have_value(value)
    print("OK home, themes, code, import, reload")


def images(page):
    page.goto(BASE + "/new")
    page.locator("input[type=file]").set_input_files(ICON)
    expect(page.get_by_text("Salin gambar")).to_be_visible()
    expect(page.get_by_text(re.compile("SYNCED"))).to_be_visible()
    expect(page.get_by_role("button", name="Salin Teks")).to_be_disabled()
    page.get_by_text("Salin gambar").click()
    expect(page.get_by_text("Gambar tersalin")).to_be_visible()
    assert page.evaluate("async () => (await navigator.clipboard.read())[0].types.includes('image/png')")
    with page.expect_download() as download:
        page.get_by_role("link", name="Unduh gambar").click()
    assert download.value.suggested_filename == ICON.name
    assert download.value.path().read_bytes() == ICON.read_bytes()
    preview = page.get_by_role("button", name="Perbesar gambar")
    preview.click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    expect(preview).to_be_focused()
    page.set_viewport_size({"width": 320, "height": 680})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_text("Salin tautan").click()
    assert page.evaluate("navigator.clipboard.readText()") == page.url
    page.set_viewport_size({"width": 1280, "height": 800})
    with page.expect_response(lambda r: "/api/" in r.url and r.status == 304):
        page.wait_for_timeout(100)
    qr = page.locator("aside section[aria-labelledby=rail-qr] svg")
    expect(qr).to_be_visible()
    original = qr.inner_html()
    page.locator("#rail-e2ee").click()
    expect(page.get_by_text(re.compile("SYNCED"))).to_be_visible()
    assert "#" in page.url
    expect(qr).to_be_visible()
    assert qr.inner_html() != original
    encrypted = page.url
    page.goto(encrypted.split("#")[0])
    expect(page.get_by_text(re.compile("Kunci enkripsi tidak ada"))).to_be_visible()
    expect(preview).to_have_count(0)
    page.goto(encrypted)
    expect(preview).to_be_visible()
    assert page.get_by_role("link", name="Unduh gambar").get_attribute("href") == PNG
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined, configurable:true})")
    page.get_by_text("Salin gambar").click()
    expect(page.get_by_text(re.compile("tidak mendukung salin"))).to_be_visible()
    expect(page.get_by_role("link", name="Unduh gambar")).to_be_visible()
    print("OK image clipboard, download, preview, mobile, 304, QR, E2EE, fallback")


def formats(page):
    page.goto(BASE + "/new")
    expect(page.get_by_text("Storage: Memory + Local Backup")).to_be_visible()
    page.wait_for_timeout(300)
    for kind,via in (("jpeg", "paste"), ("webp", "drop")):
        data = page.evaluate("""([kind, via]) => {
          const c = document.createElement('canvas');
          c.width = c.height = 40;
          c.getContext('2d').fillRect(0, 0, 20, 20);
          const url = c.toDataURL('image/' + kind);
          const arr = Uint8Array.from(atob(url.split(',')[1]), x=>x.charCodeAt(0));
          const dt = new DataTransfer();
          dt.items.add(new File([arr], 'a'.repeat(128) + '.' + kind, {type:'image/'+kind}));
          document.querySelector('textarea').dispatchEvent(via==='paste'
             ? new ClipboardEvent(via,{bubbles:true, clipboardData:dt})
             : new DragEvent(via,{bubbles:true, dataTransfer:dt}));
          return url;
        }""",[kind,via])
        expect(page.get_by_role("link", name="Unduh gambar")).to_have_attribute("href",data)
        page.get_by_text("Salin gambar").click()
        expect(page.get_by_text("Gambar tersalin")).to_be_visible()
        assert page.evaluate("async () => (await navigator.clipboard.read())[0].types.includes('image/png')")
        expect(page.get_by_text(re.compile("SYNCED"))).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator('input[type=file]').set_input_files({'name':'hello.pdf','mimeType':'application/pdf','buffer':b'%PDF-'})
    expect(page.get_by_text('Unduh lampiran')).to_be_visible()
    expect(page.get_by_text('Salin gambar')).to_have_count(0)
    expect(page.get_by_text(re.compile('SYNCED'))).to_be_visible()
    page.evaluate("""() => { Storage.prototype.setItem = () => { throw new Error('full'); }; }""")
    page.get_by_label("Isi clipboard").fill("backup")
    expect(page.get_by_text(re.compile("Cadangan lokal tidak tersedia"))).to_be_visible()
    expect(page.get_by_text(re.compile("SYNCED"))).to_be_visible()
    print("OK JPEG paste, WebP drop, PNG clipboard, long names, PDF and backup failure")
    other = page.context.browser.new_page()
    other.goto(page.url)
    expect(other.get_by_label("Isi clipboard")).to_have_value("backup")
    page.locator("input[type=file]").set_input_files(ICON)
    expect(other.get_by_text("Unduh gambar")).to_be_visible(timeout=9000)
    assert other.get_by_text("Unduh gambar").get_attribute("href")==PNG
    print("OK cross-context polling and replacement")
    other.close()


def failures(page):
    page.goto(seed(page))
    page.evaluate("""Object.defineProperty(navigator, 'clipboard', {
        value: {write: () => Promise.reject(new DOMException('denied','NotAllowedError'))}
    })""")
    page.get_by_text("Salin gambar").click()
    expect(page.get_by_text(re.compile("Izin clipboard ditolak"))).to_be_visible()
    assert page.get_by_role("link", name="Unduh gambar").get_attribute("href") == PNG
    broken = {"name": "broken.png", "type": "image/png", "data": "data:image/png;base64,AAA="}
    page.goto(seed(page, file=broken))
    expect(page.get_by_text(re.compile("Gambar gagal dimuat"))).to_be_visible()
    expect(page.get_by_role("link", name="Unduh gambar")).to_be_visible()
    page.locator("input[type=file]").set_input_files({
        "name": "large.png", "mimeType": "image/png", "buffer": bytes(5242881)
    })
    expect(page.get_by_text(re.compile("Ukuran file maksimal"))).to_be_visible()
    print("OK permission denied, broken image and file size limit")


def access(page):
    url = seed(page, readOnly=True)
    page.goto(url)
    expect(page.get_by_text("Salin gambar")).to_be_visible()
    expect(page.locator("input[type=file]")).to_have_count(0)
    expect(page.get_by_label("Hapus lampiran")).to_have_count(0)
    for pin in ("", "3456"):
        url = seed(page, pin=pin, burn=True)
        page.goto(url)
        if pin:
            dialog = page.get_by_role("dialog")
            expect(page.get_by_text("Salin gambar")).to_have_count(0)
            dialog.get_by_label("PIN", exact=True).fill("9999")
            dialog.get_by_text("Buka Clipboard").click()
            expect(dialog.get_by_role("alert")).to_be_visible()
            dialog.get_by_label("PIN", exact=True).fill(pin)
            dialog.get_by_text("Buka Clipboard").click()
        expect(page.get_by_text("Salin gambar")).to_be_visible()
        page.wait_for_timeout(6200)
        expect(page.get_by_role("link", name="Unduh gambar")).to_be_visible()
        page.reload()
        expect(page.get_by_role("link", name="Unduh gambar")).to_have_count(0)
        assert not page.request.get(url.replace(BASE, BASE + "/api")).json()["exists"]
    print("OK read-only and single-use images with and without PIN")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    context = browser.new_context(permissions=["clipboard-read", "clipboard-write"])
    page = context.new_page()
    page.set_default_timeout(5500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    home(page)
    images(page)
    formats(page)
    failures(page)
    access(page)
    assert not errors, errors
    browser.close()
