#!/usr/bin/env python3
"""
crear_atleta_ci.py — versión automática (sin preguntas) de crear_atleta.py,
usada por la GitHub Action "Alta de atleta nuevo" (.github/workflows/nuevo-atleta.yml).

Escanea nuevos-atletas-pendientes/*.json. Por cada archivo encontrado:
  - El nombre del atleta es el nombre del archivo, sin el ".json"
    (ej. "Camila Rojas.json" -> nombre = "Camila Rojas").
  - categoria es opcional (clave "_categoria" del JSON). Estatura y WhatsApp
    ya NO se toman del JSON: el panel es público, asi que se completan despues
    en la ficha del panel (quedan en privado/{id}).
  - Da de alta al atleta con atleta_lib.dar_de_alta (misma lógica que el
    script manual).
  - Si todo sale bien, BORRA el JSON procesado (trae nombre y plan del
    atleta y el repo es publico; el plan ya queda en plan-{id}.html y en el
    panel).
  - Si algo sale mal con un archivo, lo deja donde estaba y sigue con los
    demás - no aborta todo el lote por un archivo con problemas.

No hace git add/commit/push - eso lo hace el workflow después de correr esto.
"""
import json, os, sys, shutil

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from atleta_lib import dar_de_alta, ErrorAltaAtleta

PENDIENTES = "nuevos-atletas-pendientes"


def main():
    if not os.path.isdir(PENDIENTES):
        print("No existe la carpeta " + PENDIENTES + ", nada que hacer.")
        return

    pendientes = sorted(
        f for f in os.listdir(PENDIENTES)
        if f.lower().endswith(".json") and os.path.isfile(os.path.join(PENDIENTES, f))
    )
    if not pendientes:
        print("No hay archivos pendientes en " + PENDIENTES + ".")
        return

    hubo_error = False

    for archivo in pendientes:
        ruta = os.path.join(PENDIENTES, archivo)
        nombre = archivo[:-5].strip()  # sin ".json"
        print("--- Procesando: " + archivo + " (nombre: " + nombre + ") ---")

        try:
            with open(ruta, encoding="utf-8") as f:
                exportado = json.load(f)
        except (json.JSONDecodeError, OSError) as e:
            print("  ERROR: no pude leer/parsear el JSON (" + str(e) + "). Lo dejo pendiente.")
            hubo_error = True
            continue

        categoria = exportado.get("_categoria", "")
        estatura, whatsapp = "", ""  # no van al HTML público: se ingresan en el panel

        try:
            info = dar_de_alta(nombre, categoria, estatura, whatsapp, exportado)
        except ErrorAltaAtleta as e:
            print("  ERROR dando de alta: " + str(e) + ". Lo dejo pendiente para revisar a mano.")
            hubo_error = True
            continue

        print("  LISTO. id de panel: " + info["aid"] + " / Firestore: " + info["fb_id_valor"])
        print("  Creados: " + info["destino_app"] + ", " + info["manifest_nombre"])

        # El JSON trae el plan y el nombre del atleta: no se guarda en el repo público.
        os.remove(ruta)

    if hubo_error:
        print("")
        print("Uno o más archivos quedaron pendientes por error - revisa los logs arriba.")
        sys.exit(1)


if __name__ == "__main__":
    main()
