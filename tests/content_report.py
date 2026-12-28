"""Check chapter boundaries and print the coverage register for local EPUBs."""
from collections import Counter
import csv
import json
from pathlib import Path
import subprocess
from xml.etree import ElementTree as ET
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
bank = json.loads(subprocess.check_output(['node','tests/check_learning.js','--json'],cwd=root))
by_key = {f['key']: f for f in bank['facts']}
pairs = {}
for kun, fry, topic in bank['parallels']:
    pairs[kun] = (fry, topic)
    pairs[fry] = (kun, topic)
with (root/'docs/versions.csv').open(encoding='utf-8', newline='') as stream:
    rows = csv.reader(stream)
    next(rows)
    registered = set()
    for book, key, title, source, partner, topic in rows:
        assert key not in registered, key
        registered.add(key)
        fact = by_key[key]
        ref = fact['ref']
        assert (book, title) == (fact['book'], fact['title']), key
        assert source == f"{book}:{ref['f']}:{ref['p']}", key
        assert (partner, topic) == pairs.get(key, ('', '')), key
    assert registered == by_key.keys(), registered ^ by_key.keys()
relations = {}
for episode in json.loads((root/'data/episodes.json').read_text(encoding='utf-8')):
    for version in episode['versions']:
        for relation in version.get('relations', []):
            key = by_key[relation['source']]['chapters'][0]
            relations.setdefault(key, []).append(relation)
questions = Counter(k for q in bank['questions'] for k in q['chapters'])
facts = Counter(f['chapters'][0] for f in bank['facts'])
verified = set()
reviewed = {'m': 184, 'h': 120, 't': 82, 'k': 147}
reference_only = {
    'h:ch1-39.xhtml:id119': ('Благодарности', 8),
    'h:ch1-40.xhtml:id120': ('Иллюстрации', 22),
    't:ch1-24.xhtml:id81': ('Иллюстрации', 30),
    't:ch1-25.xhtml:id82': ('Благодарности', 2),
    'k:ch1-37.xhtml:id147': ('ПЕРЕВОДЫ ВАЖНЕЙШИХ ПРОИЗВЕДЕНИЙ ДРЕВНЕГРЕЧЕСКИХ И ЛАТИНСКИХ АВТОРОВ, СОДЕРЖАЩИЕ ИЗЛОЖЕНИЕ ГРЕЧЕСКИХ МИФОВ', 25),
    'h:ch1-18.xhtml:id45': ('Подписи к иллюстрациям', 22),
    'm:ch1-33.xhtml:id182': ('Благодарности', 2),
    'm:ch1-34.xhtml:id183': ('Перечень иллюстраций', 33)}
print(f"Проверено фактов — {len(bank['facts'])}, заданий — {len(bank['questions'])}. Многоглавные задания учтены в каждой главе.\n")
print('| Книга | Раздел | Факты | Задания | Проверка ссылок |')
print('|---|---|---:|---:|---|')
for book,prefix in [('m','Mif'),('h','Gieroi'),('t','Troia'),('k','Kun')]:
    with ZipFile(next((root/'books').glob(prefix+'*.epub'))) as z:
        toc = ET.fromstring(z.read('OPS/toc.ncx'))
        points = [(n.find('{*}content').get('src'), n.find('{*}navLabel/{*}text').text)
                  for n in toc.findall('.//{*}navPoint')]
        assert len(points)==reviewed[book]
        if book=='k':
            # Как в parseBook, выделяем начало следующего файла до «Гераклидов».
            points.insert(39, ('ch1-14.xhtml#','Геракл (продолжение)'))
        manual = bank['contents'][book]
        assert manual == [book + ':' + address.replace('#', ':') for address, _ in points], book
        for address,title in points:
            file,_,anchor = address.partition('#')
            key = ':'.join([book,file,anchor])
            doc = ET.fromstring(z.read('OPS/'+file))
            anchors = {a.partition('#')[2] for a,_ in points if a.startswith(file+'#')}
            section = ''
            paragraphs = {}
            for node in doc.iter():
                if node.get('id') in anchors:
                    section = node.get('id')
                if node.tag.endswith('}p') and 'p1' in node.get('class','').split():
                    paragraphs[len(paragraphs)+1] = (section,''.join(node.itertext()).strip())
            if key in reference_only:
                assert sum(sec==anchor and bool(text) for sec,text in paragraphs.values()) == reference_only[key][1],key
            elif not facts[key]:
                assert not any(sec==anchor and text for sec,text in paragraphs.values()),key
            for relation in relations.get(key, []):
                section, text = paragraphs[relation['p']]
                assert section == anchor and text, relation['id']
            for item in bank['facts']:
                if key not in item['chapters']:
                    continue
                section,text = paragraphs[item['ref']['p']]
                assert section==anchor and text,item['key']
                # The pilot uses sentence case and corrects ОДИССЕИ in Kun's TOC.
                label = ' '.join(title.split())
                if book=='k' and anchor in ('id120','id121','id122'):
                    label = label.replace('ОДИССЕИ ', 'ОДИССЕЙ ')
                    assert item['ref']['c'].casefold()==label.casefold(),item['key']
                else:
                    assert item['ref']['c']==label,item['key']
                verified.add(item['key'])
            print('|',book,'|',' '.join(title.split()),'|',facts[key],'|',questions[key],'|','✓' if facts[key] else reference_only[key][0] if key in reference_only else 'Заголовок','|')
assert len(verified)==len(bank['facts'])
