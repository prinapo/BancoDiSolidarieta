#!/usr/bin/env python3
"""Import anagrafica famiglie da Consegna.xlsx verso Directus.

Default: dry-run. Nessuna scrittura.
Con --apply: upsert per codice.
Con --reset --apply --yes: svuota prima prenotazioni/consegne/assegnazioni/
volontari/assistiti e poi importa.

Uso:
  python3 scripts/import-anagrafiche.py --file originaldata/Consegna.xlsx
  DIRECTUS_TOKEN=... python3 scripts/import-anagrafiche.py \
    --file originaldata/Consegna.xlsx --apply --reset --yes

Il file Excel contiene dati personali: non va committato.
"""
import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from datetime import date, timedelta
from pathlib import Path

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL_NS = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'


def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument('--file', required=True)
    p.add_argument('--url', default=os.environ.get('DIRECTUS_URL', 'http://127.0.0.1:8057'))
    p.add_argument('--token', default=os.environ.get('DIRECTUS_TOKEN', ''))
    p.add_argument('--apply', action='store_true')
    p.add_argument('--reset', action='store_true')
    p.add_argument('--yes', action='store_true')
    p.add_argument('--report', default='/tmp/opencode/import-anagrafiche.json')
    return p.parse_args()


def workbook(path):
    z = zipfile.ZipFile(path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        root = ET.fromstring(z.read('xl/sharedStrings.xml'))
        for si in root.findall('m:si', NS):
            shared.append(''.join(t.text or '' for t in si.iter(
                '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t')))
    rels = ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))
    relmap = {r.get('Id'): r.get('Target') for r in rels}
    wb = ET.fromstring(z.read('xl/workbook.xml'))
    sheets = {}
    for s in wb.find('m:sheets', NS):
        target = relmap.get(s.get(REL_NS))
        if not target:
            continue
        target = target if target.startswith('xl/') else 'xl/' + target
        sheets[s.get('name')] = target
    return z, shared, sheets


def cell_value(cell, shared):
    if cell is None:
        return ''
    v = cell.find('m:v', NS)
    isel = cell.find('m:is', NS)
    if isel is not None:
        return ''.join(t.text or '' for t in isel.iter(
            '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t'))
    if v is None or v.text is None:
        return ''
    if cell.get('t') == 's':
        try:
            return shared[int(v.text)]
        except (ValueError, IndexError):
            return ''
    return v.text


def read_rows(z, shared, target):
    root = ET.fromstring(z.read(target))
    rows = {}
    for row in root.find('m:sheetData', NS):
        rn = int(row.get('r'))
        rows[rn] = {cell.get('r'): cell_value(cell, shared) for cell in row}
    return rows


def text(value):
    return re.sub(r'\s+', ' ', str(value or '')).strip()


def phone(value):
    raw = text(value)
    if not raw:
        return ''
    try:
        number = float(raw)
        raw = str(int(number))
    except ValueError:
        pass
    digits = re.sub(r'\D', '', raw)
    return digits


def current_families(rows):
    result = []
    for rn in range(67, 129):
        row = rows.get(rn, {})
        surname = text(row.get(f'DF{rn}'))
        name = text(row.get(f'DG{rn}'))
        if not surname and not name:
            continue
        result.append({
            'nome_referente': text(f'{surname} {name}'),
            'indirizzo': text(row.get(f'DH{rn}')) or text(row.get(f'DL{rn}')) or None,
            'telefono': phone(row.get(f'DI{rn}')) or None,
            'note': text(row.get(f'DJ{rn}')) or None,
            'tipo': 'famiglia',
            'stato': 'attivo',
        })
    return result


def ex_families(rows):
    result = []
    for rn in sorted(rows):
        row = rows[rn]
        surname = text(row.get(f'A{rn}'))
        name = text(row.get(f'B{rn}'))
        if not surname and not name:
            continue
        full_name = text(f'{surname} {name}')
        raw_address = text(row.get(f'C{rn}'))
        raw_phone = text(row.get(f'D{rn}'))
        raw_note = text(row.get(f'E{rn}'))

        # Alcune righe hanno le colonne spostate: D indirizzo, E telefono.
        if raw_address and re.search(r'[A-Za-z]', raw_phone) and re.fullmatch(r'[\d\s.()+\-Ee]+', raw_note):
            raw_address, raw_phone = raw_phone, raw_note
            raw_note = ''

        # Se l'indirizzo contiene lo stesso nome della persona, non è un indirizzo.
        address = raw_address if raw_address.lower() != full_name.lower() else None
        result.append({
            'nome_referente': full_name,
            'indirizzo': address or None,
            'telefono': phone(raw_phone) or None,
            'note': raw_note or None,
            'tipo': 'famiglia',
            'stato': 'terminato',
        })
    return result


class Directus:
    def __init__(self, url, token):
        self.url = url.rstrip('/')
        self.token = token

    def request(self, method, path, payload=None):
        data = None if payload is None else json.dumps(payload).encode()
        req = urllib.request.Request(self.url + path, data=data, method=method)
        req.add_header('Authorization', f'Bearer {self.token}')
        req.add_header('Content-Type', 'application/json')
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                body = response.read()
                return json.loads(body) if body else {}
        except urllib.error.HTTPError as error:
            detail = error.read().decode('utf-8', 'replace')
            raise RuntimeError(f'{method} {path}: HTTP {error.code} {detail}') from error

    def list(self, collection, fields='id,codice'):
        data = self.request('GET', f'/items/{collection}?limit=-1&fields={fields}')
        return data.get('data') or []

    def delete(self, collection, item_id):
        self.request('DELETE', f'/items/{collection}/{item_id}')

    def create(self, collection, payload):
        return self.request('POST', f'/items/{collection}', payload)

    def update(self, collection, item_id, payload):
        return self.request('PATCH', f'/items/{collection}/{item_id}', payload)


def reset(directus):
    collections = ['consegne', 'prenotazioni', 'assegnazioni', 'iscrizioni_eventi',
                   'notifiche_email', 'assistiti', 'volontari']
    for collection in collections:
        rows = directus.list(collection, 'id')
        for row in rows:
            directus.delete(collection, row['id'])
        print(f'  reset {collection}: {len(rows)}')


def main():
    args = parse_args()
    path = Path(args.file)
    if not path.exists():
        sys.exit(f'File non trovato: {path}')
    if args.apply and not args.token:
        sys.exit('Token Directus mancante: impostare DIRECTUS_TOKEN con --apply')
    if args.reset and not (args.apply and args.yes):
        sys.exit('--reset richiede --apply --yes')

    z, shared, sheets = workbook(path)
    consegne = read_rows(z, shared, sheets['Consegne'])
    ex = read_rows(z, shared, sheets['Ex Assistiti'])
    records = current_families(consegne) + ex_families(ex)
    for index, record in enumerate(records, start=1):
        record['codice'] = f'FAM-{index:03d}'

    duplicate_names = len(records) - len({r['nome_referente'].lower() for r in records})
    print(f'Record: {len(records)} (attuali {len(current_families(consegne))}, ex {len(ex_families(ex))})')
    print(f'Codici: FAM-001 … FAM-{len(records):03d}')
    print(f'Nomi duplicati: {duplicate_names}')
    print('Campioni mascherati:')
    for record in (records[:3] + records[-3:]):
        print(f"  {record['codice']} {record['nome_referente'][:1]}*** {record['stato']} {record['telefono'] or '—'}")

    report = {
        'file': str(path),
        'records': records,
        'counts': {'total': len(records), 'attuali': len(current_families(consegne)), 'ex': len(ex_families(ex))},
    }
    Path(args.report).parent.mkdir(parents=True, exist_ok=True)
    Path(args.report).write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(f'Report: {args.report}')

    if not args.apply:
        print('Dry-run: nessuna scrittura.')
        return

    directus = Directus(args.url, args.token)
    if args.reset:
        print('Reset anagrafica e dipendenze…')
        reset(directus)

    existing = {row['codice']: row['id'] for row in directus.list('assistiti')}
    created = updated = 0
    for record in records:
        if record['codice'] in existing:
            directus.update('assistiti', existing[record['codice']], record)
            updated += 1
        else:
            directus.create('assistiti', record)
            created += 1
    print(f'Import completato: creati {created}, aggiornati {updated}, totale {len(records)}')


if __name__ == '__main__':
    main()
