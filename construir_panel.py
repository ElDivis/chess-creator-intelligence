"""Regenera index.html con el histórico vidIQ y las capturas oficiales."""
import json
from pathlib import Path
P = Path(__file__).resolve().parent
template = (P / "dashboard_template.html").read_text(encoding="utf-8")
data = json.loads((P / "datos_dashboard.json").read_text(encoding="utf-8"))
file = P / "data" / "api_rolling.json"
api = json.loads(file.read_text(encoding="utf-8")) if file.exists() else []
if "/*__DATA__*/" not in template or "/*__API_ROLLING__*/" not in template:
    raise SystemExit("La plantilla no contiene los marcadores de datos.")
def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
template = template.replace("/*__DATA__*/", encode(data))
template = template.replace("/*__API_ROLLING__*/", encode(api))
(P / "index.html").write_text(template, encoding="utf-8")
print(f"Panel listo: {len(data['creators'])} canales y {len(api)} capturas.")
