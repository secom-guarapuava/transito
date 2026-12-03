#!/usr/bin/env python3
"""Gera a base local de interdições com um arquivo .osm XML do OpenStreetMap."""
import argparse
import json
import xml.etree.ElementTree as ET
from pathlib import Path

VIAS = set("""
motorway trunk primary secondary tertiary unclassified residential living_street
motorway_link trunk_link primary_link secondary_link tertiary_link service
""".split())
RESTRITO = {"no", "private", "destination", "customers", "delivery", "agricultural", "forestry"}
SAIDA = Path(__file__).resolve().parents[1] / "interdicoes" / "vias-guarapuava.json"


def atributos(elemento):
    return {item.get("k"): item.get("v") for item in elemento.findall("tag")}


def pares(elemento, seletor, atributo):
    return [item.get(atributo) for item in elemento.findall(seletor)]


def acesso(tags):
    return next((tags[chave] for chave in ("motorcar", "motor_vehicle", "vehicle", "access") if chave in tags), "")


def montar(raiz):
    nos = {}
    enderecos = []
    barreiras = []
    for no in raiz.findall("node"):
        identificador = no.get("id")
        coordenada = [round(float(no.get(eixo)), 6) for eixo in ("lon", "lat")]
        nos[identificador] = coordenada
        tags = atributos(no)
        if (tags.get("barrier") in {"gate", "lift_gate", "bollard", "block", "bus_trap"} and
                acesso(tags) not in {"yes", "permissive", "designated"}) or acesso(tags) in RESTRITO:
            barreiras.append(identificador)
        if tags.get("addr:housenumber") and tags.get("addr:street"):
            enderecos.append([tags["addr:street"], tags["addr:housenumber"], coordenada])

    usados = {}
    vias = []
    ids_vias = {}
    for via in raiz.findall("way"):
        tags = atributos(via)
        refs = pares(via, "nd", "ref")
        if tags.get("addr:housenumber") and tags.get("addr:street"):
            pontos = [nos[ref] for ref in set(refs) if ref in nos]
            if pontos:
                centro = [round(sum(p[i] for p in pontos) / len(pontos), 6) for i in range(2)]
                enderecos.append([tags["addr:street"], tags["addr:housenumber"], centro])
        if (tags.get("highway") not in VIAS or tags.get("area") == "yes" or
                tags.get("service") in {"driveway", "parking_aisle", "drive-through", "emergency_access"} or
                acesso(tags) in RESTRITO or len(refs) < 2 or any(ref not in nos for ref in refs)):
            continue
        sentido = tags.get("oneway", "")
        if sentido in {"reversible", "alternating"}:
            continue
        mao = -1 if sentido == "-1" else int(
            sentido in {"yes", "1", "true"} or (not sentido and (
                tags.get("junction") in {"roundabout", "circular"} or tags["highway"] in {"motorway", "motorway_link"})))
        indices = [usados.setdefault(ref, len(usados)) for ref in refs]
        nomes = [tags.get(chave, "") for chave in ("name", "official_name", "alt_name", "ref")]
        principal = next(filter(None, nomes), "")
        ids_vias[via.get("id")] = len(vias)
        vias.append([principal, [nome for nome in nomes if nome and nome != principal], mao, indices])

    restricoes = []
    for rel in raiz.findall("relation"):
        tags = atributos(rel)
        regra = tags.get("restriction:motorcar") or tags.get("restriction:motor_vehicle") or tags.get("restriction", "")
        excecoes = set(tags.get("except", "").replace(" ", "").split(";"))
        if not regra.startswith(("no_", "only_")) or excecoes & {"motorcar", "motor_vehicle", "vehicle"}:
            continue
        membros = rel.findall("member")
        origens = [ids_vias[m.get("ref")] for m in membros if m.get("role") == "from" and m.get("ref") in ids_vias]
        destinos = [ids_vias[m.get("ref")] for m in membros if m.get("role") == "to" and m.get("ref") in ids_vias]
        pontos_via = [m.get("ref") for m in membros if m.get("role") == "via" and m.get("type") == "node"]
        vias_intermediarias = [ids_vias[m.get("ref")] for m in membros if m.get("role") == "via" and m.get("ref") in ids_vias]
        for origem in origens:
            for ponto in pontos_via:
                if ponto in usados:
                    restricoes.append([usados[ponto], origem, destinos, regra])
            if vias_intermediarias:
                # Restringe conservadoramente a entrada para sugestões envolvendo conversões por várias vias.
                intermediaria = vias_intermediarias[0]
                for ponto in set(vias[origem][3]) & set(vias[intermediaria][3]):
                    destinos_complexos = [] if regra.startswith("only_") else [intermediaria]
                    regra_complexa = "only_complex" if regra.startswith("only_") else "no_complex"
                    restricoes.append([ponto, origem, destinos_complexos, regra_complexa])

    return {
        "fonte": "OpenStreetMap e colaboradores",
        "licenca": "ODbL 1.0",
        "atribuicao": "https://www.openstreetmap.org/copyright",
        "nos": [nos[ref] for ref in usados],
        "vias": vias,
        "enderecos": enderecos,
        "barreiras": [usados[ref] for ref in barreiras if ref in usados],
        "restricoes": restricoes,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("arquivo", type=Path)
    args = parser.parse_args()
    dados = montar(ET.parse(args.arquivo).getroot())
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n")
