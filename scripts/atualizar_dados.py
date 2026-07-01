#!/usr/bin/env python3
"""Gera data/fazenda_data.js a partir dos módulos XLSM da Fazenda São Domingos.
Usa apenas a biblioteca padrão do Python e não altera os arquivos Excel.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}


def norm(text: Any) -> str:
    value = unicodedata.normalize("NFKD", str(text or ""))
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", value).strip().casefold()


def col_number(reference: str) -> int:
    match = re.match(r"([A-Z]+)", reference)
    if not match:
        return 0
    result = 0
    for char in match.group(1):
        result = result * 26 + ord(char) - 64
    return result


def excel_date(raw: str) -> str:
    try:
        value = float(raw)
        converted = datetime(1899, 12, 30) + timedelta(days=value)
        return converted.date().isoformat()
    except (TypeError, ValueError, OverflowError):
        return raw


def read_workbook(path: Path) -> dict[str, list[list[Any]]]:
    with zipfile.ZipFile(path) as archive:
        names = set(archive.namelist())
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in names:
            root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared_strings = [
                "".join(node.text or "" for node in item.iter(f"{{{NS['m']}}}t"))
                for item in root.findall("m:si", NS)
            ]

        date_styles: set[int] = set()
        if "xl/styles.xml" in names:
            root = ET.fromstring(archive.read("xl/styles.xml"))
            custom_formats = {
                int(node.attrib["numFmtId"]): node.attrib.get("formatCode", "").lower()
                for node in root.findall("m:numFmts/m:numFmt", NS)
            }
            built_in_dates = {14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 30, 36, 45, 46, 47, 50, 57}
            cell_xfs = root.find("m:cellXfs", NS)
            if cell_xfs is not None:
                for index, xf in enumerate(cell_xfs.findall("m:xf", NS)):
                    number_format = int(xf.attrib.get("numFmtId", "0"))
                    format_code = custom_formats.get(number_format, "")
                    if number_format in built_in_dates or any(token in format_code for token in ("dd", "yy", "hh", "ss")):
                        date_styles.add(index)

        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        targets = {item.attrib["Id"]: item.attrib["Target"] for item in relationships}
        output: dict[str, list[list[Any]]] = {}

        for sheet in workbook.find("m:sheets", NS):
            sheet_name = sheet.attrib["name"]
            relation_id = sheet.attrib[f"{{{NS['r']}}}id"]
            target = targets[relation_id]
            sheet_path = target.lstrip("/") if target.startswith("/") else os.path.normpath(f"xl/{target}").replace("\\", "/")
            root = ET.fromstring(archive.read(sheet_path))
            rows: list[list[Any]] = []
            sheet_data = root.find("m:sheetData", NS)
            if sheet_data is None:
                output[sheet_name] = rows
                continue

            for row in sheet_data.findall("m:row", NS):
                cells: dict[int, Any] = {}
                for cell in row.findall("m:c", NS):
                    reference = cell.attrib.get("r", "")
                    column = col_number(reference)
                    cell_type = cell.attrib.get("t")
                    style = int(cell.attrib.get("s", "0"))
                    value_node = cell.find("m:v", NS)
                    inline_node = cell.find("m:is", NS)
                    raw = value_node.text if value_node is not None else None

                    if cell_type == "s" and raw is not None:
                        try:
                            value: Any = shared_strings[int(raw)]
                        except (ValueError, IndexError):
                            value = raw
                    elif cell_type == "inlineStr" and inline_node is not None:
                        value = "".join(node.text or "" for node in inline_node.iter(f"{{{NS['m']}}}t"))
                    elif cell_type == "b":
                        value = raw == "1"
                    else:
                        value = raw if raw is not None else ""

                    if raw is not None and style in date_styles:
                        value = excel_date(raw)
                    if value != "":
                        cells[column] = value

                if cells:
                    rows.append([cells.get(index, "") for index in range(1, max(cells) + 1)])
            output[sheet_name] = rows
        return output


def records(rows: list[list[Any]], header_row: int = 0) -> list[dict[str, Any]]:
    if not rows or len(rows) <= header_row:
        return []
    headers = [str(item or "").strip() for item in rows[header_row]]
    normalized_headers: list[str] = []
    for index, header in enumerate(headers, start=1):
        normalized_headers.append(header or f"_coluna_{index}")
    result = []
    for row in rows[header_row + 1 :]:
        padded = list(row) + [""] * max(0, len(normalized_headers) - len(row))
        if len(padded) > len(normalized_headers):
            for index in range(len(normalized_headers) + 1, len(padded) + 1):
                normalized_headers.append(f"_coluna_{index}")
        item = {normalized_headers[index]: padded[index] if index < len(padded) else "" for index in range(len(normalized_headers))}
        if any(str(value).strip() for value in item.values()):
            result.append(item)
    return result


def number(value: Any) -> float | None:
    if value in (None, "", "N/A", "n/a", "-"):
        return None
    try:
        return float(str(value).replace("R$", "").replace(" ", "").replace(".", "").replace(",", ".")) if "," in str(value) else float(value)
    except (TypeError, ValueError):
        return None


def parse_iso(value: Any) -> date | None:
    try:
        return date.fromisoformat(str(value)[:10])
    except (TypeError, ValueError):
        return None


def canonical_dimensions(observation_book: dict[str, list[list[Any]]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    rocas_raw = records(observation_book.get("08_Cad_Rocas", []))
    partners_raw = records(observation_book.get("09_Cad_Parceiros", []))
    rocas = [
        {
            "roca_id": item.get("Código da roça", ""),
            "roca": item.get("Quadra-Roça", ""),
            "partner": item.get("Parceiro", ""),
            "management_type": item.get("Tipo de gestão", ""),
            "status": item.get("Situação", ""),
        }
        for item in rocas_raw
    ]
    partners = [
        {
            "partner_id": item.get("Código do parceiro", ""),
            "partner": item.get("Nome", ""),
            "status": item.get("Situação", ""),
            "note": item.get("Observação", ""),
        }
        for item in partners_raw
    ]
    return rocas, partners


def build_roca_lookup(rocas: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    lookup: dict[str, dict[str, Any]] = {}
    for roca in rocas:
        name = roca["roca"]
        lookup[norm(name)] = roca
        if "-" in name:
            lookup[norm(name.split("-", 1)[1])] = roca
    return lookup


def resolve_roca(value: Any, lookup: dict[str, dict[str, Any]]) -> dict[str, Any] | None:
    key = norm(value)
    if key in lookup:
        return lookup[key]
    if "-" in str(value):
        name_only = norm(str(value).split("-", 1)[1])
        return lookup.get(name_only)
    return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--production", required=True)
    parser.add_argument("--services", required=True)
    parser.add_argument("--observations", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--as-of", default=date.today().isoformat())
    args = parser.parse_args()

    production_path = Path(args.production).resolve()
    services_path = Path(args.services).resolve()
    observations_path = Path(args.observations).resolve()
    output_path = Path(args.output).resolve()
    as_of = date.fromisoformat(args.as_of)

    production_book = read_workbook(production_path)
    services_book = read_workbook(services_path)
    observations_book = read_workbook(observations_path)
    rocas, partners = canonical_dimensions(observations_book)
    roca_lookup = build_roca_lookup(rocas)

    mole_raw = records(production_book.get("02_Base_Cacau_Mole", []))
    dry_raw = records(production_book.get("03_Base_Cacau_Seco", []))
    services_raw = records(services_book.get("02_Base_Diarias", []))
    visits_raw = records(observations_book.get("02_Base_Visitas", []))
    actions_raw = records(observations_book.get("04_Base_Acoes", []))

    mole = []
    for item in mole_raw:
        roca = resolve_roca(item.get("Quadra-Roça"), roca_lookup)
        entry_date = parse_iso(item.get("Data entrada"))
        note = str(item.get("Observação", ""))
        mole.append({
            "lot_id": item.get("ID lote", ""),
            "entry_date": item.get("Data entrada", ""),
            "roca_id": roca["roca_id"] if roca else "",
            "roca": roca["roca"] if roca else item.get("Quadra-Roça", ""),
            "partner": roca["partner"] if roca else item.get("Parceiro", ""),
            "boxes": number(item.get("Caixas mole (M)")) or 0,
            "note": note,
            "status": item.get("Status", ""),
            "registered_at": item.get("Data cadastro", ""),
            "is_simulated": "simulad" in norm(note),
            "is_future": bool(entry_date and entry_date > as_of),
        })

    simulated_lots = {item["lot_id"] for item in mole if item["is_simulated"]}

    dry = []
    for item in dry_raw:
        roca = resolve_roca(item.get("Quadra-Roça"), roca_lookup)
        drying_date = parse_iso(item.get("Data secagem"))
        dry.append({
            "lot_id": item.get("ID lote", ""),
            "drying_date": item.get("Data secagem", ""),
            "roca_id": roca["roca_id"] if roca else "",
            "roca": roca["roca"] if roca else item.get("Quadra-Roça", ""),
            "partner": roca["partner"] if roca else item.get("Parceiro", ""),
            "source_boxes": number(item.get("Caixas mole origem")) or 0,
            "dry_kg": number(item.get("Kg seco")) or 0,
            "yield_kg_box": number(item.get("Rendimento kg/caixa")),
            "drying_days": number(item.get("Dias até secagem")),
            "note": item.get("Observação", ""),
            "extra_date": item.get("_coluna_10", ""),
            "is_simulated": item.get("ID lote", "") in simulated_lots,
            "is_future": bool(drying_date and drying_date > as_of),
        })

    services = []
    unmatched_services: Counter[str] = Counter()
    for item in services_raw:
        original_roca = item.get("Quadra-Roça", "")
        roca = resolve_roca(original_roca, roca_lookup)
        if not roca:
            unmatched_services[str(original_roca)] += 1
        service_date = parse_iso(item.get("Data"))
        services.append({
            "service_id": item.get("ID", ""),
            "date": item.get("Data", ""),
            "service": item.get("Serviço", ""),
            "type": item.get("Tipo", ""),
            "roca_id": roca["roca_id"] if roca else "",
            "roca": roca["roca"] if roca else original_roca,
            "roca_original": original_roca,
            "partner": roca["partner"] if roca else "",
            "worker": item.get("Trabalhador", ""),
            "note": item.get("Observação", ""),
            "value": number(item.get("Valor total")),
            "registered_at": item.get("Data registro", ""),
            "registered_by": item.get("Usuário", ""),
            "is_future": bool(service_date and service_date > as_of),
        })

    visits = []
    for item in visits_raw:
        visit_date = parse_iso(item.get("Data da visita"))
        visits.append({
            "visit_id": item.get("ID da visita", ""),
            "date": item.get("Data da visita", ""),
            "year": item.get("Ano", ""),
            "month": item.get("Mês", ""),
            "quarter": item.get("Trimestre", ""),
            "roca_id": item.get("Código da roça", ""),
            "roca": item.get("Quadra-Roça", ""),
            "partner": item.get("Parceiro", ""),
            "visitor": item.get("Visitante", ""),
            "situation": item.get("Situação geral", ""),
            "evaluation": item.get("Avaliação", ""),
            "note": item.get("Observação", ""),
            "recommended_return": item.get("Data recomendada para retorno", ""),
            "registered_at": item.get("Data do registro", ""),
            "registered_by": item.get("Usuário do registro", ""),
            "is_future": bool(visit_date and visit_date > as_of),
        })

    actions = []
    for item in actions_raw:
        actions.append({
            "action_id": item.get("ID da ação", ""),
            "visit_id": item.get("ID da visita", ""),
            "visit_date": item.get("Data da visita", ""),
            "roca_id": item.get("Código da roça", ""),
            "roca": item.get("Quadra-Roça", ""),
            "partner": item.get("Parceiro", ""),
            "category": item.get("Categoria", ""),
            "problem": item.get("Problema", ""),
            "necessary_action": item.get("Ação necessária", ""),
            "agreement": item.get("Acordo realizado", ""),
            "responsible": item.get("Responsável", ""),
            "deadline": item.get("Prazo", ""),
            "priority": item.get("Prioridade", ""),
            "status": item.get("Status", ""),
            "completion_date": item.get("Data de conclusão", ""),
            "days_open": number(item.get("Dias em aberto")),
            "deadline_status": item.get("Situação do prazo", ""),
            "followup_note": item.get("Observação de acompanhamento", ""),
            "updated_at": item.get("Data da última atualização", ""),
        })

    quality = {
        "production_records": len(mole),
        "production_simulated": sum(1 for item in mole if item["is_simulated"]),
        "production_future": sum(1 for item in mole if item["is_future"]),
        "dry_records": len(dry),
        "dry_simulated": sum(1 for item in dry if item["is_simulated"]),
        "dry_future": sum(1 for item in dry if item["is_future"]),
        "service_records": len(services),
        "service_without_value": sum(1 for item in services if item["value"] is None),
        "service_unmatched_rocas": dict(unmatched_services),
        "visit_records": len(visits),
        "action_records": len(actions),
        "canonical_rocas": len(rocas),
        "service_roca_corrections": sum(1 for item in services if norm(item["roca_original"]) != norm(item["roca"])),
        "issues": [
            "A base de produção contém registros marcados como simulados e datas posteriores à data de referência.",
            "O cadastro de roças do módulo de serviços diverge do cadastro mestre; o painel aplica correspondência pelo nome da roça.",
            "A base de cacau seco possui uma décima coluna sem cabeçalho, preservada como campo auxiliar e não usada nos indicadores.",
            "Valores N/A em serviços são tratados como lançamentos sem custo monetário informado.",
            "Indicadores de ações e cumprimento permanecem indisponíveis enquanto a base de ações estiver vazia.",
        ],
    }

    payload = {
        "meta": {
            "company": "Fazenda São Domingos",
            "panel_version": "6.0",
            "generated_at": datetime.now().isoformat(timespec="seconds"),
            "as_of": as_of.isoformat(),
            "sources": {
                "production": production_path.name,
                "services": services_path.name,
                "observations": observations_path.name,
            },
        },
        "dimensions": {"rocas": rocas, "partners": partners},
        "facts": {
            "production_mole": mole,
            "production_dry": dry,
            "services": services,
            "visits": visits,
            "actions": actions,
        },
        "data_quality": quality,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    content = "window.FAROL_DATA = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    output_path.write_text(content, encoding="utf-8")
    print(f"Dados gerados em: {output_path}")
    print(json.dumps(quality, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
