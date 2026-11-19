"""Isolated, deterministic public-signal checks; no live credentials."""
from datetime import date
from growth.engine import classify, build_growth

assert "starter" in classify("Aprende a jugar ajedrez desde cero")
assert "starter" in classify("How To Play Chess For Beginners")
assert "broad" in classify("Magnus Carlsen Drama")
assert classify("Partida comentada de competición") == []
assert "starter" not in classify("No sé si ganará Carlsen")
assert build_growth([], [], market="es")["coverage"]["status"] == "missing"
try:
    build_growth([], [], market="fr")
    assert False, "Unexpected market accepted"
except ValueError:
    pass

video = lambda i,t: {"id": "abcdefghij"+str(i), "publishedAt": "2026-11-18",
                     "kind": "long", "views": 1000, "title": t}
creators = [{"id": "channel-a", "name": "Creator A", "url": "https://youtube.com/example"}]
history = [{"date": "2026-11-19",
            "channels": [{"id": "channel-a", "partial": False, "videos": [
                video(0,"Aprende desde cero"),video(1,"Cómo jugar al ajedrez"),
                video(2,"Magnus Carlsen drama")]}]}]
got = build_growth(creators, history, market="es")
c = got["creators"][0]
assert got["asOf"] == "2026-11-19"
assert c["beginnerIndex"] == 67
assert c["action"] == "pilot_onboarding"
assert c["starterCount"] == 2
assert all(v["url"].startswith("https://www.youtube.com/watch?v=") for v in c["videos"])
assert all(v["outlierRatio"] is None for v in c["videos"])
assert build_growth(creators, [{"date": "2026-11-19", "channels": [
    {"id": "channel-a", "partial": True, "videos": history[0]["channels"][0]["videos"]}
]}])["creators"][0]["beginnerIndex"] is None
assert build_growth([{"id":"other","name":"Other"}],history,market="en")["creators"][0]["status"]=="missing_snapshot"
print("Growth Intelligence engine checks OK")
