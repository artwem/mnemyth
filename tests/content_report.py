"""Check chapter boundaries and print the coverage register for local EPUBs."""
from collections import Counter
import json
from pathlib import Path
import subprocess
from xml.etree import ElementTree as ET
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
bank = json.loads(subprocess.check_output(['node','tests/check_learning.js','--json'],cwd=root))
questions = Counter(k for q in bank['questions'] for k in q['chapters'])
facts = Counter(f['chapters'][0] for f in bank['facts'])
verified = set()
reviewed = {'m': 184, 'h': 45, 't': 32, 'k': 34}
reference_only = {'h:ch1-18.xhtml:id45': ('Подписи к иллюстрациям', 22),
                  'm:ch1-33.xhtml:id182': ('Благодарности', 2),
                  'm:ch1-34.xhtml:id183': ('Перечень иллюстраций', 33)}  # Number of consecutive TOC entries reviewed from the start
print(f"Проверено фактов — {len(bank['facts'])}, заданий — {len(bank['questions'])}. Многоглавные задания учтены в каждой главе.\n")
print('| Книга | Раздел | Факты | Задания | Проверка ссылок |')
print('|---|---|---:|---:|---|')
for book,prefix in [('m','Mif'),('h','Gieroi'),('t','Troia'),('k','Kun')]:
    with ZipFile(next((root/'books').glob(prefix+'*.epub'))) as z:
        toc = ET.fromstring(z.read('OPS/toc.ncx'))
        points = [(n.find('{*}content').get('src'), n.find('{*}navLabel/{*}text').text)
                  for n in toc.findall('.//{*}navPoint')]
        for ordinal,(address,title) in enumerate(points,1):
            file,_,anchor = address.partition('#')
            key = ':'.join([book,file,anchor])
            checked = ordinal <= reviewed.get(book,0)
            if facts[key] or checked:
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
                elif checked and not facts[key]:
                    assert not any(sec==anchor and text for sec,text in paragraphs.values()),key
                for item in bank['facts']:
                    if key not in item['chapters']:
                        continue
                    section,text = paragraphs[item['ref']['p']]
                    assert section==anchor and text,item['key']
                    if checked:
                        assert item['ref']['c'] == ' '.join(title.split()),item['key']
                    verified.add(item['key'])
            print('|',book,'|',' '.join(title.split()),'|',facts[key],'|',questions[key],'|','✓' if facts[key] else reference_only[key][0] if key in reference_only else 'Заголовок' if checked else '—','|')
assert len(verified)==len(bank['facts'])
