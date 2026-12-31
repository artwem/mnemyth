"""Build the standalone atlas script from the reviewed registries. No EPUB required."""
import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / 'docs/atlas'
OUT = ROOT / 'data/atlas.js'
BOOKS = dict(m='Фрай · Миф', h='Фрай · Герои', t='Фрай · Троя',
             k='Кун · Легенды и мифы Древней Греции')
ROLES = {'сцена', 'путь', 'намерение', 'образ', 'пересказ', 'упоминание',
         'заголовок', 'справка', 'омоним'}


def check(condition, subject):
    if not condition:
        raise ValueError(subject)


def read(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream)
        for row in reader:
            check(None not in row and None not in row.values(), (path, reader.line_num))
            yield row


def pair(row):
    return '|'.join(row[k] for k in ('Название', 'Книга', 'Файл OPS', 'Абзац p'))


def registry(versions):
    entries, refs, counts = {}, {}, Counter()
    for r in rows(DOC / 'index.csv'):
        name = r['Название']
        check(name and '|' not in name and name not in entries, name)
        entries[name] = dict(name=name, type=r['Тип'], level=r['Уровень'],
                             forms=r['Формы в поиске'].split(', '), mentions=[])
        for book in BOOKS:
            counts[name, book] = int(r[book])
        check(sum(counts[name, b] for b in BOOKS) == int(r['Всего']), name)

    reviewed = {}
    for path in sorted(DOC.glob('*.csv')):
        if path.name in {'index.csv', 'hits.csv'}:
            continue
        for r in rows(path):
            key = pair(r)
            check(key not in reviewed, ('duplicate', path, key))
            reviewed[key] = r

    for hit in rows(DOC / 'hits.csv'):
        key = pair(hit)
        check(key in reviewed, ('missing or duplicate', key))
        r = reviewed.pop(key)
        name, book, file, p = key.split('|')
        count = int(r['Совпадения'])
        check(count > 0 and count == int(hit['Совпадения']), key)
        check(name in entries and book in BOOKS and int(p) > 0 and
              re.fullmatch(r'ch\d+(-\d+)?\.xhtml', file), key)
        counts[name, book] -= count
        role, binding = r['Роль'], r['Привязка']
        episode, version = r['Эпизод'] or None, r['Версия'] or None
        check(role in ROLES and r['Основание'].strip(), key)
        if binding == 'нет ключа':
            check(not episode and not version, key)
        else:
            check(binding in {'контекст', 'эпизод'} and role != 'омоним' and
                  versions.get((book, version)) == episode and episode, key)
        mention = dict(book=book, file=file, p=int(p), count=count, role=role,
                       senses=r['Место'].split(' + ') if r.get('Место') else [],
                       binding=binding, episode=episode, version=version, basis=r['Основание'])
        entries[name]['mentions'].append(mention)
        refs[key] = mention
    check(not reviewed, list(reviewed)[:3])
    check(not any(counts.values()), [k for k, v in counts.items() if v][:3])
    check(len(entries) == 665 and len(refs) == 5647, (len(entries), len(refs)))
    return entries, refs


def stories(entries, refs):
    data = read('src/atlas/stories.json')

    def validate(item, kinds):
        check(item['text'].strip() and item['kind'] in kinds and item['refs'], item)
        for ref in item['refs']:
            check(ref in refs and refs[ref]['role'] != 'омоним', ref)
        places = {item['place']} if 'place' in item else {item['from'], item['to']}
        check(places <= {ref.split('|')[0] for ref in item['refs']}, item)
        books = {refs[ref]['book'] for ref in item['refs']}
        check(len(books) == 1, item)
        item['book'] = books.pop()

    people = {person['id']: person['books'] for person in read('data/people.json')}
    roles = {'resident', 'ruler', 'visitor'}
    for fact in data['facts']:
        validate(fact, roles | {'summary', 'landscape', 'state', 'alias'})
        check(fact['place'] in entries, fact)
        if fact['kind'] in roles:
            check(fact['book'] in people[fact['person']], fact)
    for link in data['links']:
        validate(link, {'location', 'contains', 'rename', 'opposition', 'journey', 'object', 'memory'})
        check(link['from'] in entries and link['to'] in entries, link)
    ids = set()
    for route in data['routes']:
        check(route['id'] not in ids and route['title'] and len(route['stops']) >= 2, route)
        ids.add(route['id'])
        for stop in route['stops']:
            validate(stop, {'visit', 'pass', 'sight', 'plan', 'memory', 'disputed'})
            check(stop['book'] == route['book'] and stop['place'] in entries, stop)
    return data


def graphics(entries, refs, versions):
    data = read('src/atlas/maps.json')
    art = (DOC / 'art.md').read_text(encoding='utf-8')
    ids = re.findall(r'^\| (map-[a-z]+|local-[a-z]+|p\d\d) \|', art, re.M)
    check(len(data) == 24 and set(data) == set(ids), ids)
    earth = data['map-earth']
    geo = (DOC / 'geography.md').read_text(encoding='utf-8')
    points = re.findall(r'^\| [^|]+ \| ([\d.]+) \| ([\d.]+) \|', geo, re.M)
    check([(m['lat'], m['lon']) for m in earth['markers']] ==
          [(float(x), float(y)) for x, y in points[:21]], 'geography.md')
    for m in earth['markers']:
        check(m['places'] and set(m['places']) <= entries.keys() and m['source']
              and m['confidence'] and m['kind'] in {'area', 'point'}, m)
    cosmos = data['map-cosmos']
    check(set(cosmos['detail']) <= entries.keys(), cosmos)
    for layer in cosmos['places']:
        check(layer['place'] in entries and set(layer['books']) <= BOOKS.keys(), layer)
    for key, item in data.items():
        if key.startswith('local-'):
            check({item['place'], *item['landmarks'], *item['scenes']} <= entries.keys(), key)
            for a in item['anchors']:
                ref = '{place}|{book}|{file}|{p}'.format(**a)
                check(ref in refs and refs[ref]['version'] == a['version'], ref)
        if key.startswith('p'):
            # A panorama may depict a scene with no literal place name in hits.csv.
            line = next(s for s in art.splitlines() if s.startswith(f'| {key} |'))
            name, source = line.split('|')[2:5:2]
            book, chapter, start, end, version = re.fullmatch(
                r' (\w) (\d+) §§?(\d+)(?:–(\d+))?, `([\w-]+)` ', source).groups()
            check(item['place'] in entries and name.strip().lower() == item['place'].lower(), key)
            check((book, version) in versions and
                  (item['book'], item['file'], item['p'], item['end'], item['version']) ==
                  (book, f'ch1-{chapter}.xhtml', int(start), int(end or start), version), key)
            item['episode'] = versions[book, version]
    panoramas = [item['place'] for key, item in data.items() if key.startswith('p')]
    check(len(panoramas) == 19 and set(panoramas) ==
          {n for n, e in entries.items() if e['level'] == 'ключевое'}, panoramas)
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    versions = {(v['book'], v['id']): e['id'] for e in read('data/episodes.json')
                for v in e['versions']}
    entries, refs = registry(versions)
    model = dict(schema=1, books=BOOKS, graphics=graphics(entries, refs, versions),
                 **stories(entries, refs), entries=list(entries.values()))
    payload = json.dumps(model, ensure_ascii=False, separators=(',', ':'))
    # Keep one mention per line for localized diffs.
    payload = payload.replace('},{"book":', '},\n{"book":').replace('},{"name":', '},\n{"name":')
    script = '// Generated by tools/atlas.py\nglobalThis.AtlasData = ' + payload + ';\n'
    if args.check:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != script:
            raise SystemExit('Stale data/atlas.js. Run python -X utf8 tools/atlas.py')
    else:
        OUT.write_text(script, encoding='utf-8', newline='\n')
    print(f'{len(entries)} entries, {len(refs)} mentions, {len(model["graphics"])} graphics')


if __name__ == '__main__':
    main()
