"""Run from any directory with Python 3.10+. Pass --books to verify the local editions."""
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
script = (ROOT / 'data/reference.js').read_text(encoding='utf-8')
data = json.loads(script.strip().removeprefix('const DATA = ').removesuffix(';'))
people = {o['id']: o for o in data['people']}
locations = data['sourceLocations']
assert len(people) == len(data['people'])
used = set()
scenes = defaultdict(list)
inverse = defaultdict(set)
for i, o in people.items():
    assert o['group'] in data['groups'], i
    assert o['note'].strip() and o['note'].casefold().rstrip('.') != o['role'].casefold(), i
    editions = set()
    for scene in ([o['noteRef']] if 'noteRef' in o else []) + o.get('bookNotes', []):
        book = scene['b']
        assert book in ('m', 'h', 't', 'k') and book not in editions, i
        assert not o['refs'] or book in o['fryBooks'], i
        if 'note' in scene:
            assert scene['note'].strip() and book in o['fryBooks'], i
        editions.add(book)
        scenes[book, scene['f']].append((i, scene['p']))
    for field, reverse in [('parents', 'kids'), ('kids', 'parents'), ('partners', 'partners')]:
        assert len(o[field]) == len(set(o[field])), (i, field)
        for j in o[field]:
            assert i != j and i in people[j][reverse], (i, field, j)
    for j, label in o['related']:
        assert label and any(k == i for k, _ in people[j]['related']), (i, j)
    versions = {frozenset(o['parents'])}
    for version in o['alt']:
        parents = frozenset(version['parents'])
        assert parents and i not in parents and parents not in versions, (i, version)
        versions.add(parents)
        for j in parents:
            assert j in people, (i, j)
            inverse[j].add(i)
    assert len(o['refs']) == len({r['rid'] for r in o['refs']}), i
    assert set(o['fryBooks']) == {r['b'] for r in o['refs']}, i
    for r in o['refs']:
        used.add(r['rid'])
        assert all(
            r[k] == v for k, v in locations[r['rid']].items()), (i, r['rid'])
for i, o in people.items():
    assert sorted(inverse[i]) == sorted(o['altKids']), i
for r in data['index']:
    assert any(x['rid'] == r['rid'] for x in people[r['match']]['refs']), r
    assert all(r[k] == v for k, v in locations[r['rid']].items()), r
assert used == set(locations)
assert data['stats']['locations'] == len(used)
for word, ids in data['readerForms'].items():
    assert word and ids and len(ids) == len(set(ids)) and set(ids) <= people.keys(), word
assert set(data['readerForms']['феникс']) == {'phoenix', 'phoenixA'}
assert 'zeus' in data['readerForms']['зевса']
assert 'афины' not in data['readerForms']
assert 'ajax' in people['periboeaT']['altKids']
assert 'medusa' in people['poseidon']['altKids']
assert 'sarpedonT' in dict(people['sarpedonC']['related'])
assert 'h-id117-48' in {r['rid'] for r in people['cecropsI']['refs']}
assert not people['cecrops']['refs']
print(len(people), 'people,', len(data['index']), 'index entries,', len(used), 'locations')

def verify_book(book, file):
    # The reader counts p.p1 within each file, independently of chapter boundaries.
    with ZipFile(file) as archive:
        toc = ET.fromstring(archive.read('OPS/toc.ncx'))
        paths = {}
        def visit(node, path):
            for point in node.findall('{*}navPoint'):
                labels = path + [point.find('{*}navLabel/{*}text').text]
                paths[point.find('{*}content').get('src')] = labels
                visit(point, labels)
        visit(toc.find('{*}navMap'), [])
        files = defaultdict(list)
        for rid, r in locations.items():
            if r['b'] == book:
                files[r['f']].append((rid, r))
        for b, name in scenes:
            if b == book:
                files.setdefault(name, [])
        paragraphs = {}
        for name, refs in files.items():
            root = ET.fromstring(archive.read('OPS/' + name))
            starts, rows = {}, []
            for node in root.iter():
                if node.get('id'):
                    starts[node.get('id')] = len(rows)
                if node.tag.endswith('}p') and 'p1' in node.get('class', '').split():
                    rows.append(node)
            for person, p in scenes[book, name]:
                assert 0 < p <= len(rows) and ''.join(rows[p - 1].itertext()).strip(), (person, name, p)
            for rid, r in refs:
                a, p = r['anchor'], r['p']
                assert 0 < p <= len(rows) and ''.join(rows[p - 1].itertext()).strip(), rid
                assert r['path'][-1] == r['c'], rid
                if book == 'k' and name == 'ch1-14.xhtml' and not a:
                    # The continuation of Heracles precedes the first TOC entry in this file.
                    assert 0 < p <= min(starts.values()) and r['sectionP'] == p, rid
                    paragraphs[rid] = ''.join(rows[p - 1].itertext()).casefold()
                    continue
                assert 0 < p <= len(rows) and p - starts[a] == r['sectionP'] > 0, rid
                if name == 'ch2.xhtml' and book == 'k':
                    assert r['path'] == ['Примечание ' + str(p)] and r['sectionP'] == 1, rid
                    assert root.find('.//*[@id="'+a+'"]//{*}p').text == str(p), rid
                elif name.startswith('ch2-'):
                    number = name[4:-6]
                    assert rows and r['path'] == ['Примечание ' + number], rid
                    assert root.find('.//*[@id="'+a+'"]') is not None, rid
                else:
                    assert [' '.join(x.split()) for x in paths[name + '#' + a]] == [' '.join(x.split()) for x in r['path']], rid
                paragraphs[rid] = ''.join(rows[p - 1].itertext()).casefold()
        if book == 'k':
            phrases = [(word, ids) for word, ids in data['readerForms'].items() if ' ' in word]
            for person in people.values():
                for ref in person['refs']:
                    if ref['b'] != book:
                        continue
                    words = re.findall(r'\b[а-яёa-z]+\b', paragraphs[ref['rid']])
                    text = paragraphs[ref['rid']].replace('ё', 'е')
                    assert (any(person['id'] in data['readerForms'].get(w.replace('ё', 'е'), [])
                                for w in words) or
                            any(person['id'] in ids and re.search(r'\b'+re.escape(word)+r'\b', text)
                                for word, ids in phrases)), (person['id'], ref['rid'])
        for r in data['index']:
            if r['b'] == book:
                assert r['name'].casefold() in paragraphs[r['rid']], r['rid']
        count = sum(len(rows) for (b, _), rows in scenes.items() if b == book)
        print(book, len(paragraphs), 'verified locations,', count, 'note anchors')

kun = {i for i, o in people.items() if 'k' in o['fryBooks']}
assert kun == {r['match'] for r in data['index'] if r['b'] == 'k'}
assert {'nausicaa', 'eumaeus', 'polyphemus', 'polyphemusLap', 'alcmaeon'} <= kun
assert {'polyphemus', 'polyphemusLap'} <= set(data['readerForms']['полифем'])
assert 'nausicaa' in people['arete']['kids']
if '--books' in sys.argv:
    script = (ROOT / 'mnem.js').read_text(encoding='utf-8')
    expected = dict(re.findall(r"([mhtk]):'([0-9a-f]{64})'", script))
    assert set(expected) == {'m', 'h', 't', 'k'}
    local = {sha256(f.read_bytes()).hexdigest(): f for f in (ROOT / 'books').glob('*.epub')}
    for book, digest in expected.items():
        assert digest in local, f'Missing exact local edition: {book}'
        verify_book(book, local[digest])
