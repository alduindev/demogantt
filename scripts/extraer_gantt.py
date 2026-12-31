"""Extrae las actividades del Gantt de ferias (Excel) a data/actividades.json.

Uso:
    pip install openpyxl
    python scripts/extraer_gantt.py "GANTT DE ACTIVIDADES DE FERIAS 2027.xlsx"

Lee dos hojas:
  - "tecnosalud": columnas semanales (S1..S5 por mes) desde H (diciembre) hasta BO (noviembre),
    y la columna BP "AVANCE". Las franjas celestes FF00B0F0 en BA (1.ª semana de setiembre) y
    BM (feria) cruzan toda la hoja: son marcas, no trabajo programado.
  - "Expodrinks": columnas mensuales desde E (diciembre) hasta Q.
Las fechas salen de las celdas con relleno de color. Diciembre corresponde a 2026 y el resto a 2027.
Una actividad con pausas guarda un tramo por cada grupo de celdas seguidas.
Las filas sin número ni responsable (salvo las que empiezan con "-") son títulos y se omiten.
"""
import calendar
import datetime as dt
import json
import sys
from pathlib import Path

import openpyxl
from openpyxl.utils import column_index_from_string as CI

SALIDA = Path(__file__).resolve().parent.parent / "data" / "actividades.json"


FRANJAS = {CI("BA"), CI("BM")}


def relleno(c):
    return c.fill is not None and c.fill.fill_type == "solid"


def es_titulo(n, nombre, resp):
    return n is None and not resp and not nombre.strip().startswith("-")


def columnas_tecnosalud(ws, r):
    """Columnas con trabajo programado. Una franja solo cuenta si la barra continúa a ambos lados."""
    cols = {i for i in range(CI("H"), CI("BO") + 1) if relleno(ws.cell(r, i))}
    marcas = {i for i in cols & FRANJAS if ws.cell(r, i).fill.fgColor.rgb == "FF00B0F0"}
    trabajo = cols - marcas
    return sorted(trabajo | {i for i in marcas if i - 1 in trabajo and i + 1 in trabajo})


def unir(periodos):
    """Une periodos contiguos en tramos [inicio, fin]."""
    tramos = []
    for ini, fin in periodos:
        if tramos and ini <= tramos[-1][1] + dt.timedelta(days=1):
            tramos[-1][1] = max(tramos[-1][1], fin)
        else:
            tramos.append([ini, fin])
    return tramos


def mes(i):
    """Mes i contado desde diciembre de 2026."""
    return 2026 + (11 + i) // 12, (11 + i) % 12 + 1


def semana(i):
    y, m = mes(i // 5)
    s = i % 5
    ultimo = calendar.monthrange(y, m)[1]
    ini, fin = min(1 + 7 * s, ultimo), min(7 + 7 * s, ultimo)
    if s == 4:
        fin = ultimo
    return dt.date(y, m, ini), dt.date(y, m, fin)


def mes_completo(i):
    y, m = mes(i)
    return dt.date(y, m, 1), dt.date(y, m, calendar.monthrange(y, m)[1])


def leer_tecnosalud(ws):
    filas, sec = [], None
    for r in range(3, ws.max_row + 1):
        n, nombre, obj, resp = (ws.cell(r, i).value for i in range(1, 5))
        if nombre is None:
            continue
        if isinstance(n, int):
            sec = nombre.strip()
            continue
        if es_titulo(n, nombre, resp):
            continue
        filas.append(dict(sec=sec, name=nombre.strip(), obj=(obj or "").strip(), own=resp,
                          tramos=unir(semana(i - CI("H")) for i in columnas_tecnosalud(ws, r)),
                          av=ws.cell(r, CI("BP")).value))
    return filas


def leer_expodrinks(ws):
    filas, sec = [], None
    for r in range(2, ws.max_row + 1):
        n, nombre, obj, resp = (ws.cell(r, i).value for i in range(1, 5))
        if nombre is None:
            continue
        if isinstance(n, int):
            sec = nombre.strip()
            continue
        if es_titulo(n, nombre, resp):
            continue
        meses = [i - CI("E") for i in range(CI("E"), CI("Q") + 1) if relleno(ws.cell(r, i))]
        filas.append(dict(sec=sec, name=nombre.strip(), obj=(obj or "").strip(), own=resp,
                          tramos=unir(mes_completo(i) for i in meses),
                          av=None))
    return filas


def responsable(o):
    o = (o or "").strip()
    return o[0].upper() + o[1:] if o else "Sin asignar"


def main(ruta):
    wb = openpyxl.load_workbook(ruta, data_only=True)
    secs, objs, acts = [], {}, []
    for feria, filas in (("tec", leer_tecnosalud(wb["tecnosalud"])), ("exp", leer_expodrinks(wb["Expodrinks"]))):
        cuenta = {}
        for x in filas:
            s = x["sec"]
            if s not in secs:
                secs.append(s)
            si = secs.index(s)
            cuenta[s] = cuenta.get(s, 0) + 1
            nombre = x["name"]
            if x["obj"]:
                objs[s] = x["obj"]
                if nombre.lower() == s.lower():
                    nombre = f"Coordinación general de {s.lower()}"
            tramos = [[d.isoformat() for d in t] for t in x["tramos"]]
            acts.append([feria, si, f"{si + 1}.{cuenta[s]}", nombre.rstrip(".").strip(), responsable(x["own"]),
                         tramos[0][0] if tramos else "", tramos[-1][1] if tramos else "", x["av"], tramos])
    SALIDA.parent.mkdir(exist_ok=True)
    SALIDA.write_text(json.dumps({"secs": secs, "objs": objs, "acts": acts}, ensure_ascii=False, separators=(",", ":")),
                      encoding="utf-8")
    print(f"{len(acts)} actividades escritas en {SALIDA}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
