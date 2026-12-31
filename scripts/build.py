"""Genera dist/index.html insertando data/actividades.json en src/app.html.

Uso:
    python scripts/build.py
"""
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

datos = (RAIZ / "data" / "actividades.json").read_text(encoding="utf-8").replace("</", "<\\/")
plantilla = (RAIZ / "src" / "app.html").read_text(encoding="utf-8")
assert "__DATA__" in plantilla, "src/app.html debe contener el marcador __DATA__"

salida = RAIZ / "dist" / "index.html"
salida.parent.mkdir(exist_ok=True)
salida.write_text(plantilla.replace("__DATA__", datos), encoding="utf-8")
print(f"Generado {salida} ({salida.stat().st_size // 1024} KB)")
