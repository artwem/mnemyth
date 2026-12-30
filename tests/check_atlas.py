"""Check the four reviewed atlas entries against the local editions and story bank."""
import csv
import json
import re
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'docs/atlas'
PLACES = {'Дельфы', 'Олимп', 'Офрис', 'Парнас'}
ROLES = {'сцена', 'путь', 'намерение', 'образ', 'пересказ',
         'упоминание', 'заголовок', 'справка'}


def rows(file):
    with (ATLAS / file).open(encoding='utf-8-sig', newline='') as stream:
        return [r for r in csv.DictReader(stream) if r['Название'] in PLACES]


def address(row):
    return tuple(row[k] for k in ('Название', 'Книга', 'Файл OPS', 'Абзац p'))


source = rows('hits.csv')
hits = {address(r): int(r['Совпадения']) for r in source}
review = rows('four.csv')
assert len(source) == len(hits) == len(review) == 353
assert Counter(map(address, review)) == Counter(hits.keys())
episodes = json.loads((ROOT / 'data/episodes.json').read_text(encoding='utf-8'))
versions = {(e['id'], v['book'], v['id']) for e in episodes for v in e['versions']}
for r in review:
    assert None not in r and None not in r.values(), r
    key = address(r)
    assert r['Роль'] in ROLES and r['Основание'].strip(), key
    assert int(r['Совпадения']) == hits[key], key
    if r['Привязка'] == 'нет ключа':
        assert not r['Эпизод'] and not r['Версия'], key
    else:
        assert r['Привязка'] in {'эпизод', 'контекст'}, key
        assert (r['Эпизод'], r['Книга'], r['Версия']) in versions, key

# Atlas coordinates count every p, including empty elements and captions.
forms = {word: r['Название'] for r in rows('index.csv')
         for word in r['Формы в поиске'].split(', ')}
actual = Counter()
for book, prefix in [('m', 'Mif'), ('h', 'Gieroi'), ('t', 'Troia'), ('k', 'Kun')]:
    with ZipFile(next((ROOT / 'books').glob(prefix + '*.epub'))) as epub:
        for path in epub.namelist():
            if not path.startswith('OPS/') or not path.endswith('.xhtml'):
                continue
            doc = ET.fromstring(epub.read(path))
            for i, p in enumerate(doc.findall('.//{*}p'), 1):
                text = ''.join(p.itertext()).replace('\u0301', '').replace('\xad', '')
                for word in re.findall('[а-яёa-z0-9-]+', text, re.I):
                    if word in forms:
                        actual[forms[word], book, path[4:], str(i)] += 1
assert actual == hits, (actual - Counter(hits), Counter(hits) - actual)
print(len(review), 'pairs,', len({k[1:] for k in hits}), 'paragraphs,', actual.total(), 'matches')
for field in ('Роль', 'Привязка'):
    print(field, dict(Counter(r[field] for r in review)))
