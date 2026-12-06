"""
backend/routers/meta.py
=======================
Read-only lookups for the web frontend: station and train search (autocomplete), a train's route,
and a station's details. Everything comes from the real network loaded by core/network.py.
"""

from __future__ import annotations

import math
import re
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException, Query

from core.network import CITY_ALIASES, network

router = APIRouter(prefix="/meta", tags=["Lookups for the web frontend"])


def _clean(v: Any) -> Any:
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    if hasattr(v, "item"):
        v = v.item()
    return v


def _station_row(code: str) -> Dict[str, Any]:
    s = network.station(code)
    if s is None:
        return {"code": code, "name": code}
    return {
        "code": code,
        "name": str(s["station_name"]),
        "state": _clean(s.get("state")),
        "zone": _clean(s.get("zone")),
        "lat": _clean(s.get("latitude")),
        "lon": _clean(s.get("longitude")),
        "trains_halting": int(_clean(s.get("trains_halting")) or 0),
    }


@router.get("/stations", summary="Search stations by code, name or city (autocomplete)")
def search_stations(q: str = Query("", max_length=60), limit: int = Query(8, ge=1, le=50)) -> List[Dict[str, Any]]:
    network._load()
    st = network.stations
    if not len(st):
        return []
    t = re.sub(r"\s+", " ", q.strip().lower())
    if not t:
        top = st.sort_values("trains_halting", ascending=False).head(limit)
        return [_station_row(c) for c in top["station_code"]]

    codes: List[str] = []
    alias = CITY_ALIASES.get(t)
    if alias:
        codes.append(alias)
    up = t.upper()
    if up in set(st["station_code"]):
        codes.append(up)
    if len(t) >= 3:                       # 'del' → New Delhi before Delhi Cantt
        codes += [c for a, c in CITY_ALIASES.items() if a.startswith(t)]
    names = st["station_name"].str.lower()
    prefix = st[st["station_code"].str.startswith(up) | names.str.startswith(t)]
    contains = st[names.str.contains(re.escape(t), regex=True)]
    for df in (prefix, contains):
        for c in df.sort_values("trains_halting", ascending=False)["station_code"]:
            codes.append(c)
    out, seen = [], set()
    for c in codes:
        if c not in seen:
            seen.add(c)
            out.append(_station_row(c))
        if len(out) >= limit:
            break
    return out


@router.get("/trains", summary="Search trains by number or name (autocomplete)")
def search_trains(q: str = Query("", max_length=60), limit: int = Query(8, ge=1, le=50)) -> List[Dict[str, Any]]:
    network._load()
    tr = network.trains
    if not len(tr):
        return []
    t = q.strip().lower()
    if t:
        m = tr[tr["train_number"].str.startswith(t) | tr["train_name"].str.lower().str.contains(re.escape(t), regex=True)]
    else:
        m = tr[tr["train_type"].isin(["Rajdhani", "Shatabdi", "Vande Bharat", "Duronto"])] if "train_type" in tr else tr
    m = m.sort_values("train_number").head(limit)
    return [
        {
            "number": r.train_number,
            "name": r.train_name,
            "source": r.source,
            "destination": r.destination,
            "departure": r.departure_time,
            "arrival": r.arrival_time,
            "type": getattr(r, "train_type", ""),
            "classes": str(r.classes).split("|"),
            "punctuality_pct": _clean(getattr(r, "punctuality_pct", None)),
        }
        for r in m.itertuples()
    ]


@router.get("/trains/{number}/route", summary="Every halt of a train with coordinates")
def train_route(number: str) -> Dict[str, Any]:
    t = network.train(number)
    if t is None:
        raise HTTPException(status_code=404, detail=f"Train {number} is not in the timetable.")
    stops = network.stops_of(number)
    halts = []
    for r in stops.itertuples():
        s = _station_row(r.station_code)
        halts.append({
            **s,
            "seq": int(r.seq),
            "arrival": _clean(r.arrival) if isinstance(r.arrival, str) else None,
            "departure": _clean(r.departure) if isinstance(r.departure, str) else None,
            "day": int(r.day),
            "km": float(r.km_from_origin),
        })
    return {
        "number": str(number),
        "name": str(t["train_name"]),
        "source": str(t["source"]),
        "destination": str(t["destination"]),
        "classes": str(t["classes"]).split("|"),
        "halts": halts,
    }


@router.get("/stations/map", summary="Every station's coordinates (compact) for drawing the network map")
def station_map() -> Dict[str, Any]:
    network._load()
    st = network.stations.dropna(subset=["latitude", "longitude"])
    st = st[(st["latitude"].between(6, 37.5)) & (st["longitude"].between(68, 98))]
    return {
        "fields": ["code", "lat", "lon", "trains_halting"],
        "rows": [[r.station_code, round(float(r.latitude), 3), round(float(r.longitude), 3), int(r.trains_halting)]
                 for r in st.itertuples()],
    }
