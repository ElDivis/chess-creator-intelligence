"""Synthetic browser smoke test on localhost, with no external API or private seed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from openpyxl import Workbook
from playwright.sync_api import sync_playwright, expect
from build import read_payload
from web import stage

def sample(path, views):
    book = Workbook()
    summary = book.active
    summary.title = "Summary"
    for pair in (("Influencers", 1), ("Posts", 1), ("Video views", views), ("Engagements", 10)):
        summary.append(pair)
    roster = book.create_sheet("Influencers")
    roster.append(["Name", "Labels", "Posts", "Video views", "Engagements", "Reach"])
    roster.append(["Test Creator", "Spanish Program Streamer", 1, views, 10, 5000])
    posts = book.create_sheet("Posts")
    posts.append(["Name", "Username", "Network", "Timestamp", "URL", "Post Type",
                  "Media Type", "Video views", "Engagements", "Hours watched",
                  "Avg Viewers", "Max Viewers", "Games", "Text", "Duration"])
    posts.append(["Test Creator", "example", "youtube", 46034, "https://youtu.be/example",
                  "video", "video", views, 10, None, None, None, "", "Estudio de Réti", "59 seconds"])
    book.save(path)

def test(browser, site, origin):
    tmp = site.parent
    page = browser.new_page(accept_downloads=True)
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def route(request):
        if request.request.url.startswith(origin + "/"):
            return request.continue_()
        external.append(request.request.url)
        request.abort()
    page.route("**/*", route)
    page.goto(origin + "/sideqik/es/")
    frame = page.frame_locator("iframe")
    expect(frame.locator("#welcome")).to_be_visible()
    original = tmp / "sample.xlsx"
    sample(original, 1200)
    files = frame.locator("#files")
    files.set_input_files(original)
    expect(frame.locator("#status")).to_contain_text("registros validados")
    expect(frame.locator("#market")).to_have_value("ES")
    files.set_input_files(original)
    expect(frame.locator("#status")).to_contain_text("idéntica")
    sample(original, 3500)
    files.set_input_files(original)
    frame.locator("#cancelMonth").click()
    expect(frame.locator("#status")).to_contain_text("Sin cambios")
    files.set_input_files(original)
    frame.locator("#acceptMonth").click()
    expect(frame.locator("#status")).to_contain_text("registros validados")
    for label in ["Creadores", "Agenda", "Informes", "Selección", "Creadores"]:
        frame.get_by_role("button", name=label, exact=True).first.click()
    expect(frame.locator("#body")).to_contain_text("Test Creator")
    with page.expect_download() as save:
        frame.locator("#save").click()
    copy = tmp / "saved.html"
    save.value.save_as(copy)
    month, = read_payload(copy)["months"].values()
    assert month["posts"][0][6] == 3500
    page.goto(origin + "/sideqik/en/")
    expect(frame.locator("#welcome")).to_be_visible()
    frame.locator("#restore").set_input_files(copy)
    expect(frame.locator("#status")).to_contain_text("meses recuperados")
    expect(frame.locator("#market")).to_have_value("EN")
    frame.locator("#market").select_option("ES")
    frame.get_by_role("button", name="Creadores", exact=True).first.click()
    expect(frame.locator("#body")).to_contain_text("Test Creator")
    assert not errors and not external, (errors, external)
    page.close()

if __name__ == "__main__":
    with TemporaryDirectory() as work, sync_playwright() as pw:
        site = Path(work) / "site"
        (site / "markets").mkdir(parents=True)
        (site / "markets/switch.js").write_bytes((Path(__file__).resolve().parents[1] / "markets/switch.js").read_bytes())
        stage(site)
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(site))) as srv:
            Thread(target=srv.serve_forever, daemon=True).start()
            try:
                browser = pw.chromium.launch(channel="chrome")
                test(browser, site, "http://127.0.0.1:" + str(srv.server_port))
                browser.close()
            finally:
                srv.shutdown()
    print("Chrome passed ES/EN, Excel, replacement, local backup and restore")
