"""Stage data-free, self-contained Sideqik workspaces in a clean Pages build."""
import argparse
from html import escape
from pathlib import Path
from build import assemble

def empty_shell(market):
    # Never call refresh() here: it reads channel metadata from the repository.
    blank = {"months": {}, "edits": {}, "map": {
        "video": {}, "titles": {}, "channels": {}, "ytStats": {}, "igStats": {}, "ig": []}}
    return assemble(blank).replace('<html lang="es">', f'<html lang="es" data-market="{market}">', 1)

def page(market):
    label = "English" if market == "EN" else "Español"
    back = "/markets/en/" if market == "EN" else "/"
    return f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; frame-src 'self'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>Creator Intelligence · Sideqik · {label}</title>
<style>body{{margin:0;display:grid;grid-template-rows:auto minmax(0,1fr);height:100vh;height:100dvh;background:#10233f;font:600 13px system-ui}}a{{color:#a7e4f8;text-decoration:none;padding:10px 4%;width:fit-content}}a:hover{{text-decoration:underline}}iframe{{width:100%;height:100%;border:0;background:#f2f5fa}}</style>
</head><body>
<a href="{back}" target="_blank" rel="noopener noreferrer">↗ Panel general · {label}</a>
<iframe title="Sideqik · Sesión local" referrerpolicy="no-referrer"
 sandbox="allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox"
 srcdoc="{escape(empty_shell(market), quote=True)}"></iframe>
</body></html>"""

def stage(site):
    switch = site / "markets/switch.js"
    original = switch.read_text(encoding="utf-8")
    marker = "bar.append(label,select,small);"
    if original.count(marker) != 1 or "ciSideqikLink" in original:
        raise ValueError("Expected one unmodified market selector")
    target = site / "sideqik"
    if target.exists():
        raise ValueError("Use a fresh staging directory")
    for market in ("ES", "EN"):
        path = target / market.lower() / "index.html"
        path.parent.mkdir(parents=True)
        path.write_text(page(market), encoding="utf-8")
    nav = """
 const ciSideqikLink=document.createElement("a");
 ciSideqikLink.href=isEnglish?"/sideqik/en/":"/sideqik/es/";
 ciSideqikLink.target="_blank";
 ciSideqikLink.rel="noopener noreferrer";
 ciSideqikLink.textContent=isEnglish?"Sideqik · Local session ↗":"Sideqik · Sesión local ↗";
 ciSideqikLink.style.cssText="color:#a7e4f8;text-decoration:underline;text-underline-offset:3px";
 bar.append(ciSideqikLink);"""
    switch.write_text(original.replace(marker, marker + nav), encoding="utf-8")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    stage(parser.parse_args().site)
