#!/usr/bin/env python3
"""Import elenco ufficiale famiglie e confronto con ex assistiti.

L'elenco ufficiale vince come identificativo: il CodiceFascicolo diventa il
campo `codice` per le famiglie presenti.

Default dry-run. Con --apply aggiorna/crea i record.
"""
import argparse
import json
import os
import re
import sys
import unicodedata
import urllib.error
import urllib.request
import zipfile
from datetime import date, timedelta
import xml.etree.ElementTree as ET
from pathlib import Path

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL_NS = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'

VARIANTS = {
    '93151': 'FAM-049',
    '93201': 'FAM-014',
    '93403': 'FAM-013',
    '93502': 'FAM-024',
    '93751': 'FAM-030',
    '94051': 'FAM-057',
    '96001': 'FAM-017',
    '97151': 'FAM-021',
    '97251': 'FAM-001',
    '13021': 'FAM-003',
    '97902': 'FAM-029',
    '97907': 'FAM-056',
    '97908': 'FAM-026',
    '97909': 'FAM-033',
    '97910': 'FAM-038',
    '99007': 'FAM-020',
    '99017': 'FAM-034',
}
FORCE_NEW = {'12023', '93101'}
TERMINATED = {'93101'}


def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument('--file', required=True)
    p.add_argument('--url', default=os.environ.get('DIRECTUS_URL', 'http://127.0.0.1:8057'))
    p.add_argument('--token', default=os.environ.get('DIRECTUS_TOKEN', ''))
    p.add_argument('--apply', action='store_true')
    p.add_argument('--report', default='/tmp/opencode/import-ufficiali.json')
    return p.parse_args()


def read_sheet(path):
    z = zipfile.ZipFile(path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        root = ET.fromstring(z.read('xl/sharedStrings.xml'))
        for si in root.findall('m:si', NS):
            shared.append(''.join(t.text or '' for t in si.iter(
                '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t')))
    root = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    rows = {}
    for row in root.find('m:sheetData', NS):
        rn = int(row.get('r'))
        values = {}
        for cell in row:
            v = cell.find('m:v', NS)
            inline = cell.find('m:is', NS)
            if inline is not None:
                value = ''.join(t.text or '' for t in inline.iter(
                    '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t'))
            elif v is None or v.text is None:
                value = ''
            elif cell.get('t') == 's':
                value = shared[int(v.text)]
            else:
                value = v.text
            values[cell.get('r')] = value
        rows[rn] = values
    return rows


def clean(value):
    return re.sub(r'\s+', ' ', str(value or '')).strip()


def date_iso(value):
    raw = clean(value)
    if not raw:
        return None
    match = re.match(r'^(\d{2})/(\d{2})/(\d{4})$', raw)
    if match:
        return f'{match.group(3)}-{match.group(2)}-{match.group(1)}'
    if re.fullmatch(r'\d+(?:\.\d+)?', raw):
        return (date(1899, 12, 30) + timedelta(days=float(raw))).isoformat()
    return None


def normalized(value):
    value = unicodedata.normalize('NFKD', str(value or '')).encode('ascii', 'ignore').decode().lower()
    return ' '.join(sorted(re.sub(r'[^a-z0-9 ]', ' ', value).split()))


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
            raise RuntimeError(f'{method} {path}: HTTP {error.code} {error.read().decode("utf-8", "replace")}') from error

    def list(self, collection, fields='*'):
        data = self.request('GET', f'/items/{collection}?limit=-1&fields={fields}')
        return data.get('data') or []

    def update(self, item_id, payload):
        return self.request('PATCH', f'/items/assistiti/{item_id}', payload)

    def create(self, payload):
        return self.request('POST', '/items/assistiti', payload)


def main():
    args = parse_args()
    if args.apply and not args.token:
        sys.exit('Token Directus mancante: impostare DIRECTUS_TOKEN con --apply')
    rows = read_sheet(args.file)
    official = []
    for rn in sorted(rows)[1:]:
        row = rows[rn]
        nome = clean(row.get(f'C{rn}'))
        cognome = clean(row.get(f'D{rn}'))
        if not nome and not cognome:
            continue
        official.append({
            'codice': clean(row.get(f'B{rn}')),
            'nome': nome,
            'cognome': cognome,
            'codice_fiscale': clean(row.get(f'E{rn}')).upper() or None,
            'paese_nascita': clean(row.get(f'F{rn}')) or None,
            'luogo_nascita': clean(row.get(f'G{rn}')) or None,
            'data_nascita': date_iso(row.get(f'H{rn}')),
            'sesso': clean(row.get(f'I{rn}')) or None,
        })

    directus = Directus(args.url, args.token) if args.apply else None
    existing = directus.list('assistiti') if directus else json.load(open('/tmp/existing.json'))['data']
    by_code = {item['codice']: item for item in existing}
    by_name = {}
    for item in existing:
        by_name.setdefault(normalized(item['nome_referente']), []).append(item)

    plan = []
    for item in official:
        match = by_code.get(item['codice'])
        if not match and item['codice'] not in FORCE_NEW:
            mapped = VARIANTS.get(item['codice'])
            if mapped:
                match = by_code.get(mapped)
            else:
                candidates = by_name.get(normalized(f"{item['nome']} {item['cognome']}"), [])
                if len(candidates) == 1:
                    match = candidates[0]
        plan.append((item, match))

    matched = sum(1 for _, match in plan if match)
    created = len(plan) - matched
    print(f'Ufficiali: {len(plan)} — aggiornati: {matched} — nuovi: {created}')
    print(f'Varianti confermate: {len(VARIANTS)}')
    print(f'Forzati nuovi: {", ".join(sorted(FORCE_NEW))}')

    if not args.apply:
        for item, match in plan:
            if not match:
                print(f"  nuovo {item['codice']} {item['cognome']} {item['nome']} ({'terminato' if item['codice'] in TERMINATED else 'attivo'})")
        print('Dry-run: nessuna scrittura.')
        return

    updated = 0
    inserted = 0
    for item, match in plan:
        payload = {
            'codice': item['codice'],
            'codice_fascicolo': item['codice'],
            'nome_referente': f"{item['cognome']} {item['nome']}".strip(),
            'codice_fiscale': item['codice_fiscale'],
            'luogo_nascita': item['luogo_nascita'],
            'data_nascita': item['data_nascita'],
            'sesso': item['sesso'],
            'ufficiale': True,
            'tipo': 'famiglia',
            'stato': 'terminato' if item['codice'] in TERMINATED else 'attivo',
        }
        if match:
            payload.update({
                'indirizzo': match.get('indirizzo'),
                'telefono': match.get('telefono'),
                'note': match.get('note'),
            })
            directus.update(match['id'], payload)
            updated += 1
        else:
            payload['note'] = 'Importato da elenco ufficiale.'
            if item['codice'] in TERMINATED:
                payload['note'] = 'Non più attivo — elenco ufficiale.'
            directus.create(payload)
            inserted += 1
    print(f'Applicato: aggiornati {updated}, creati {inserted}')

    # Confronto ex assistiti con l'elenco ufficiale.
    all_rows = directus.list('assistiti')
    ex_rows = [row for row in all_rows if row['stato'] == 'terminato' and not row.get('ufficiale')]
    official_rows = [row for row in all_rows if row.get('ufficiale')]
    exact = []
    probable = []
    for ex in ex_rows:
        ex_name = normalized(ex['nome_referente'])
        best = None
        for official_row in official_rows:
            score = 0
            other = normalized(official_row['nome_referente'])
            if ex_name == other:
                score = 1
            else:
                import difflib
                score = difflib.SequenceMatcher(None, ex_name, other).ratio()
            if best is None or score > best[0]:
                best = (score, official_row)
        if best and best[0] >= 0.999:
            exact.append((ex, best[1]))
        elif best and best[0] >= 0.75:
            probable.append((ex, best[1], best[0]))

    print(f'Ex assistiti non ufficiali: {len(ex_rows)}')
    print(f'Corrispondenze esatte con ufficiali: {len(exact)}')
    for ex, official_row in exact:
        print(f"  {ex['codice']} {ex['nome_referente']} = {official_row['codice']} {official_row['nome_referente']}")
    print(f'Corrispondenze probabili: {len(probable)}')
    for ex, official_row, score in probable:
        print(f"  {ex['codice']} {ex['nome_referente']} ~ {official_row['codice']} {official_row['nome_referente']} ({score:.2f})")

    report = {
        'official_count': len(plan),
        'updated': updated,
        'created': inserted,
        'exact_ex_matches': [{'ex': ex, 'official': official_row} for ex, official_row in exact],
        'probable_ex_matches': [{'ex': ex, 'official': official_row, 'score': score} for ex, official_row, score in probable],
    }
    Path(args.report).parent.mkdir(parents=True, exist_ok=True)
    Path(args.report).write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(f'Report: {args.report}')


if __name__ == '__main__':
    main()
