"""Lookup endpoints used by the web frontend (backend/routers/meta.py)."""

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_station_search_prefers_city_aliases():
    res = client.get("/api/v1/meta/stations", params={"q": "del"})
    assert res.status_code == 200
    rows = res.json()
    assert rows and rows[0]["code"] == "NDLS"
    assert {"code", "name", "lat", "lon"} <= set(rows[0])


def test_station_search_by_code_and_empty_query():
    assert client.get("/api/v1/meta/stations", params={"q": "PUNE"}).json()[0]["code"] == "PUNE"
    top = client.get("/api/v1/meta/stations", params={"limit": 5}).json()
    assert len(top) == 5


def test_train_search_and_route():
    trains = client.get("/api/v1/meta/trains", params={"q": "12951"}).json()
    assert trains and trains[0]["number"] == "12951"
    route = client.get("/api/v1/meta/trains/12951/route").json()
    assert route["halts"][0]["code"] == route["source"]
    kms = [h["km"] for h in route["halts"]]
    assert kms == sorted(kms)


def test_unknown_train_route_is_404():
    assert client.get("/api/v1/meta/trains/00000/route").status_code == 404


def test_station_map_is_compact_and_inside_india():
    body = client.get("/api/v1/meta/stations/map").json()
    assert body["fields"] == ["code", "lat", "lon", "trains_halting"]
    assert len(body["rows"]) > 1000
    assert all(6 <= r[1] <= 37.5 and 68 <= r[2] <= 98 for r in body["rows"])
