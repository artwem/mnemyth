"""Write the source register to stdout. Add --candidates for unverified matches."""
from collections import Counter, defaultdict
import csv
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


def words(text):
    # Prefixes allow some differences in case endings. The score is not a truth label.
    return {w[:5] for w in re.findall('[а-я]{4,}', text.lower().replace('ё', 'е'))}


def paragraphs():
    for book, prefix in zip('mhtk', ('Mif', 'Gier', 'Troia', 'Kun')):
        with ZipFile(next((ROOT / 'books').glob(prefix + '*.epub'))) as archive:
            for file in sorted(archive.namelist()):
                if not file.startswith('OPS/ch') or not file.endswith('.xhtml'):
                    continue
                number = 0
                for node in ET.fromstring(archive.read(file)).iter():
                    if node.tag.endswith('}p') and 'p1' in node.get('class', '').split():
                        number += 1
                        yield (book, file[4:], number), ''.join(node.itertext()).strip()


def rank(items):
    counts = Counter(token for group in items.values() for token in group)
    weight = {w: math.log((len(items) + 1) / n) ** 2 for w, n in counts.items()}
    norm = {key: math.sqrt(sum(weight[w] for w in sorted(tokens))) for key, tokens in items.items()}
    lookup = defaultdict(list)
    for key, tokens in items.items():
        for w in tokens:
            lookup[w].append(key)

    def closest(query, kun):
        scores = defaultdict(float)
        for w in sorted(query & weight.keys()):
            for key in lookup[w]:
                if (key[0] == 'k') == kun:
                    scores[key] += weight[w]
        return max(scores, key=lambda key: scores[key] / norm[key], default=None)
    return closest


def address(key):
    return ':'.join(map(str, key)) if key else ''


def main():
    bank = json.loads(subprocess.check_output(['node', 'tests/check_learning.js', '--json'], cwd=ROOT))
    facts = {(x['book'], x['key']): x for x in bank['facts']}
    parallels = {}
    for kun, fry, subject in bank['parallels']:
        parallels[kun] = (fry, subject)
        parallels[fry] = (kun, subject)
    texts = dict(paragraphs())
    closest_text = rank({key: words(text) for key, text in texts.items()})
    tokens = {key: words(f['title'] + ' ' + f['fact']) | {'@' + p for p in f['people']}
              for key, f in facts.items()}
    closest_fact = rank(tokens)
    writer = csv.writer(sys.stdout, lineterminator='\n')
    candidates = '--candidates' in sys.argv
    header = ['Книга', 'Ключ', 'Заголовок', 'Источник', 'Пара для сравнения', 'Тема сравнения']
    if candidates:
        header.extend(['Кандидат среди карточек', 'Кандидат в тексте другого автора'])
    writer.writerow(header)
    for (book, key), f in facts.items():
        ref = f['ref']
        origin = book, ref['f'], ref['p']
        assert texts[origin], key
        candidate = closest_fact(tokens[book, key], book != 'k')
        passage = closest_text(words(f['fact']), book != 'k')
        row = [book, key, f['title'], address(origin), *parallels.get(key, ('', ''))]
        if candidates:
            row.extend([candidate[1] if candidate else '', address(passage)])
        writer.writerow(row)


if __name__ == '__main__':
    main()
