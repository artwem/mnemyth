"""Check reviewed atlas entries against the local editions and story bank."""
import csv
import json
import re
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'docs/atlas'
FOUR = {'Дельфы', 'Олимп', 'Офрис', 'Парнас'}
PELOP = {'Микены', 'Тиринф', 'Арголида', 'Спарта', 'Коринф', 'Пелопоннес',
         'Троисена', 'Пилос', 'Крит', 'Авлида'}
ROUTES = {'Итака', 'Иолк', 'Колхида', 'Лемнос', 'Фессалия', 'Понт',
          'Пелион', 'Италия', 'царство Аида', 'Тартар', 'Стикс'}
WORLD = {'Греция', 'Европа', 'Азия', 'Малая Азия', 'Эгейское море',
         'Черное море', 'Средиземноморье', 'Океан', 'Земля'}
STRAITS = {'Аттика', 'Беотия', 'Фтия', 'Саламин', 'Эгина', 'Скирос', 'Эвбея',
           'Фракия', 'Геллеспонт', 'Босфор', 'Пропонтида', 'Симплегады',
           'Троада', 'Фригия', 'Лидия', 'Иония', 'Ликия', 'Скамандр', 'Дардан',
           'Ида (Фригия)', 'Скейские ворота', 'Ахейский лагерь', 'Равнина Илиона'}
EGYPT = {'Египет', 'Нил', 'Ливия', 'Африка', 'Кипр', 'Сериф', 'Аркадия', 'Писа',
         'Элида', 'Алфей', 'Калидон', 'Этолия', 'Ахелой', 'Ойхалия', 'Элевсин',
         'Киферон', 'Истм', 'Марафон', 'Додона', 'Колон', 'Омфал', 'Истр',
         'Лесбос', 'Мизия', 'Сицилия', 'Турция', 'Кавказ', 'Ида (Крит)',
         'Пирам', 'Фисба', 'Эреб', 'Хаос', 'Космос', 'Верхний мир'}
REGISTERS = {
    **{f'egypt-{b}.csv': (EGYPT, b, count)
       for b, count in zip('mhtk', (129, 190, 39, 201), strict=True)},
    **{f'straits-{b}.csv': (STRAITS, b, count)
       for b, count in zip('mhtk', (45, 100, 219, 192), strict=True)},
    **{f'world-{b}.csv': (WORLD, b, count)
       for b, count in zip('mhtk', (145, 109, 80, 226), strict=True)},
    'four.csv': (FOUR, None, 353),
    'delos.csv': ({'Делос'}, None, 13),
    **{f'pelop-{b}.csv': (PELOP, b, count)
       for b, count in zip('mhtk', (32, 185, 134, 211), strict=True)},
    **{f'routes-{b}.csv': (ROUTES, b, count)
       for b, count in zip('mhtk', (69, 165, 83, 248), strict=True)},
}
for slug, place, sizes in [
    ('athens', 'Афины', (33, 81, 38, 82)),
    ('thebes', 'Фивы', (23, 64, 4, 90)),
    ('argos', 'Аргос', (3, 14, 10, 37)),
    ('troy', 'Троя', (8, 25, 282, 188)),
]:
    for book, size in zip('mhtk', sizes, strict=True):
        REGISTERS[f'{slug}-{book}.csv'] = ({place}, book, size)

CITY = {'город', 'владения', 'неясно'}
SENSES = {
    'Египет': {'страна', 'имя'},
    'Нил': {'река', 'имя', 'река + имя'},
    'Ливия': {'страна', 'область', 'имя'},
    'Африка': {'часть света'},
    **{name: {'остров'} for name in ('Кипр', 'Сериф', 'Лесбос', 'Сицилия')},
    'Аркадия': {'область'},
    **{name: {'город', 'владения'} for name in ('Писа', 'Калидон', 'Ойхалия', 'Элевсин')},
    'Элида': {'область', 'владения'},
    'Этолия': {'область', 'владения'},
    'Алфей': {'река', 'имя'},
    'Ахелой': {'река', 'имя', 'река + имя'},
    'Киферон': {'гора'},
    'Истм': {'перешеек'},
    'Марафон': {'равнина', 'город'},
    'Додона': {'город'},
    'Колон': {'город', 'название'},
    'Омфал': {'камень', 'имя'},
    'Истр': {'река'},
    'Мизия': {'город', 'область', 'владения'},
    'Турция': {'страна'},
    'Кавказ': {'горы'},
    'Ида (Крит)': {'гора'},
    'Пирам': {'имя', 'название', 'река + имя'},
    'Фисба': {'имя', 'название', 'ручей + имя'},
    'Эреб': {'мир', 'имя', 'стихия', 'стихия + имя'},
    'Хаос': {'начало', 'имя'},
    'Космос': {'мир'},
    'Верхний мир': {'мир'},
    **{name: {'область'} for name in ('Аттика', 'Беотия', 'Фтия', 'Фракия',
                                    'Троада', 'Фригия', 'Лидия', 'Иония')},
    'Ликия': {'страна'},
    'Эвбея': {'остров'},
    'Скирос': {'остров'},
    'Саламин': {'остров', 'имя'},
    'Эгина': {'остров', 'имя', 'остров + имя'},
    'Босфор': {'пролив'},
    'Геллеспонт': {'пролив'},
    'Пропонтида': {'море'},
    'Симплегады': {'скалы'},
    'Ида (Фригия)': {'гора'},
    'Дардан': {'город', 'имя', 'город + имя'},
    'Скамандр': {'река', 'имя', 'река + имя'},
    'Скейские ворота': {'ворота'},
    'Ахейский лагерь': {'лагерь'},
    'Равнина Илиона': {'равнина'},
    'Греция': {'страна', 'название'},
    'Европа': {'часть света', 'имя', 'часть света + имя'},
    'Азия': {'часть света', 'область', 'имя', 'часть света + имя'},
    'Малая Азия': {'область'},
    'Эгейское море': {'море'},
    'Черное море': {'море'},
    'Средиземноморье': {'область'},
    'Океан': {'вода', 'имя', 'вода + имя'},
    'Земля': {'мир', 'имя', 'мир + имя', 'стихия', 'область', 'почва'},
    'Итака': {'остров', 'владения'},
    'Иолк': {'город', 'владения', 'гавань'},
    'Колхида': {'страна', 'владения'},
    'Лемнос': {'остров'},
    'Фессалия': {'область', 'владения'},
    'Понт': {'область', 'море', 'имя'},
    'Пелион': {'гора'},
    'Италия': {'страна'},
    'царство Аида': {'мир', 'владения', 'название'},
    'Тартар': {'мир', 'имя', 'мир + имя'},
    'Стикс': {'река', 'имя', 'река + имя'},
    'Микены': CITY | {'имя', 'область'},
    'Спарта': CITY | {'имя'},
    'Тиринф': CITY,
    'Коринф': CITY,
    'Троисена': CITY,
    'Пилос': CITY,
    'Арголида': {'область', 'владения'},
    'Пелопоннес': {'область'},
    'Крит': {'остров', 'владения'},
    'Авлида': {'город', 'гавань', 'название'},
    'Аргос': {'город', 'владения', 'имя', 'неясно'},
    'Троя': {'город', 'область', 'имя', 'название', 'неясно'},
}
# One paragraph compares two cities. Keep it as one pair in hits.csv.
THEBES_EXCEPTIONS = {
    ('h', 'ch1-13.xhtml', '14'): 'Египет + Беотия',
    ('h', 'ch1-37.xhtml', '22'): 'Египет',
    ('h', 'ch2-76.xhtml', '2'): 'Египет',
    ('k', 'ch1-22.xhtml', '95'): 'Египет',
    ('k', 'ch1-20.xhtml', '14'): 'город Эстиона',
    **{('k', 'ch1-21.xhtml', str(i)): 'город Эстиона' for i in (26, 27, 31, 32)},
}
# The same paragraph can name a deity and describe a physical place.
MIXED = {
    ('Нил', 'm', 'ch1-5.xhtml', '17'),
    ('Нил', 'h', 'ch1-8.xhtml', '225'),
    ('Нил', 'h', 'ch1-35.xhtml', '35'),
    ('Ахелой', 'k', 'ch1-36.xhtml', '97'),
    ('Пирам', 'm', 'ch1-25.xhtml', '144'),
    ('Фисба', 'm', 'ch1-25.xhtml', '144'),
    ('Эреб', 'm', 'ch1-4.xhtml', '16'),
    ('Дардан', 't', 'ch1-3.xhtml', '7'),
    ('Скамандр', 't', 'ch1-13.xhtml', '91'),
    ('Скамандр', 'k', 'ch1-26.xhtml', '24'),
    ('Эгина', 'h', 'ch1-37.xhtml', '119'),
    ('Эгина', 't', 'ch1-4.xhtml', '108'),
    ('Эгина', 't', 'ch1-22.xhtml', '37'),
    ('Эгина', 'k', 'ch1-11.xhtml', '72'),
    ('Европа', 'm', 'ch1-18.xhtml', '12'),
    ('Европа', 'h', 'ch2-14.xhtml', '2'),
    ('Азия', 'h', 'ch2-14.xhtml', '2'),
    ('Океан', 'h', 'ch1-12.xhtml', '170'),
    ('Океан', 'h', 'ch1-35.xhtml', '27'),
    *(('Океан', 'k', f'ch1-{ch}.xhtml', str(i))
      for ch, i in [(5, 6), (5, 57), (7, 86), (11, 19)]),
    *(('Земля', 'k', 'ch1-5.xhtml', str(i)) for i in (4, 5, 10)),
    ('Тартар', 'm', 'ch1-4.xhtml', '17'),
    ('Тартар', 'm', 'ch1-5.xhtml', '45'),
    ('Тартар', 'm', 'ch1-5.xhtml', '48'),
    ('Тартар', 'k', 'ch1-5.xhtml', '25'),
    ('Стикс', 'm', 'ch1-9.xhtml', '23'),
    ('Стикс', 't', 'ch1-7.xhtml', '92'),
    ('Стикс', 't', 'ch1-21.xhtml', '46'),
}
PLACES = set().union(*(places for places, _, _ in REGISTERS.values()))
ROLES = {'сцена', 'путь', 'намерение', 'образ', 'пересказ',
         'упоминание', 'заголовок', 'справка'}


def rows(file):
    with (ATLAS / file).open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def address(row):
    return tuple(row[k] for k in ('Название', 'Книга', 'Файл OPS', 'Абзац p'))


catalog = rows('hits.csv')
source = [r for r in catalog if r['Название'] in PLACES]
hits = {address(r): int(r['Совпадения']) for r in source}
assert len(source) == len(hits)
review = []
for file, (places, book, size) in REGISTERS.items():
    expected = [address(r) for r in source if r['Название'] in places
                and (book is None or r['Книга'] == book)]
    part = rows(file)
    assert len(part) == size and Counter(map(address, part)) == Counter(expected), file
    if places in (PELOP, ROUTES, WORLD, STRAITS, EGYPT):
        assert list(map(address, part)) == expected, file
    review.extend(part)
    print(file, size, dict(Counter(r['Роль'] for r in part)),
          dict(Counter(r['Привязка'] for r in part)))
assert Counter(map(address, review)) == Counter(hits.keys())
assert {address(r) for r in review
        if r['Название'] in ROUTES | WORLD | STRAITS | EGYPT and '+' in r['Место']} == MIXED
episodes = json.loads((ROOT / 'data/episodes.json').read_text(encoding='utf-8'))
versions = {(e['id'], v['book'], v['id']) for e in episodes for v in e['versions']}
for r in review:
    assert None not in r and None not in r.values(), r
    key = address(r)
    assert r['Основание'].strip(), key
    if r['Название'] == 'Фивы':
        assert r['Место'] == THEBES_EXCEPTIONS.get(key[1:], 'Беотия'), key
    if r['Название'] in SENSES:
        assert r['Место'] in SENSES[r['Название']], key
        assert (r['Место'] == 'имя') == (r['Роль'] == 'омоним'), key
        if r['Место'] == 'название':
            assert r['Роль'] in {'заголовок', 'справка'}, key
    if r['Роль'] == 'омоним':
        assert r['Название'] == 'Афины' or r.get('Место') == 'имя', key
        assert r['Привязка'] == 'нет ключа', key
    else:
        assert r['Роль'] in ROLES, key
    assert int(r['Совпадения']) == hits[key], key
    if r['Привязка'] == 'нет ключа':
        assert not r['Эпизод'] and not r['Версия'], key
    else:
        assert r['Привязка'] in {'эпизод', 'контекст'}, key
        assert (r['Эпизод'], r['Книга'], r['Версия']) in versions, key


# A phrase and its embedded word each have their own row at the same address.
def senses(place):
    return {address(r)[1:]: r['Место'] for r in review if r['Название'] == place}


minor = senses('Малая Азия')
assert len(minor) == 39
assert {k: v for k, v in senses('Азия').items() if v == 'область'} == minor
pont = senses('Понт')
shared = pont.keys() & senses('Черное море').keys()
assert Counter(k[0] for k in shared) == {'h': 8, 'k': 5}
assert all(pont[k] == 'море' for k in shared)
assert hits['Черное море', 'k', 'ch2.xhtml', '379'] == 3

assert {k: v for k, v in senses('Дардан').items() if v != 'имя'} == {
    ('t', 'ch1-3.xhtml', '7'): 'город + имя',
    ('t', 'ch1-3.xhtml', '14'): 'город',
}
river = senses('Скамандр')
assert river['k', 'ch1-26.xhtml', '34'] == 'река'
assert river['k', 'ch1-26.xhtml', '36'] == river['t', 'ch1-13.xhtml', '92'] == 'имя'
assert senses('Саламин')['t', 'ch2-18.xhtml', '2'] == 'имя'


def catalog_addresses(name):
    return {address(r)[1:] for r in catalog if r['Название'] == name}


assert catalog_addresses('Ида (Крит)') & senses('Ида (Фригия)').keys() == {
    ('m', 'ch2-122.xhtml', '2')}
assert senses('Ида (Крит)') == {
    ('m', 'ch1-5.xhtml', '158'): 'гора', ('m', 'ch2-122.xhtml', '2'): 'гора'}
africa = catalog_addresses('Северная Африка') | catalog_addresses('Восточная Африка')
assert len(africa) == 7 and africa <= senses('Африка').keys()
mysia = catalog_addresses('Мисия')
assert len(mysia) == 4 and mysia <= senses('Мизия').keys()
assert {r['Версия'] for r in review if r['Название'] in {'Ида (Крит)', 'Ида (Фригия)'}
        and address(r)[1:] == ('m', 'ch2-122.xhtml', '2')} == {'salmacis-stream-m'}
assert Counter(senses('Алфей').values()) == {'река': 5, 'имя': 15}
assert senses('Алфей')['h', 'ch1-11.xhtml', '81'] == 'река'
assert senses('Ахелой')['k', 'ch1-36.xhtml', '98'] == 'река'
assert senses('Египет')['k', 'ch1-11.xhtml', '91'] == 'страна'
assert Counter(senses('Омфал').values()) == {'камень': 5, 'имя': 7}
for name, water, count in [('Пирам', 'река', 3), ('Фисба', 'ручей', 1)]:
    change = ('m', 'ch1-25.xhtml', '144')
    assert hits[name, *change] == count
    assert {k: v for k, v in senses(name).items() if v != 'имя'} == {
        ('m', 'ch1-25.xhtml', '131'): 'название', change: water + ' + имя'}

bridges = catalog_addresses('Мост через Скамандр')
assert len(bridges) == 2 and all(river[k] == 'река' for k in bridges)
plain = senses('Равнина Илиона').keys()
assert plain - senses('Троя').keys() == {('t', 'ch1-3.xhtml', '14')}
assert plain <= senses('Троя').keys() | catalog_addresses('Дардания')

# Atlas coordinates count every p, including empty elements and captions.
index = [r for r in rows('index.csv') if r['Название'] in PLACES]
by_place = {r['Название']: r['Формы в поиске'].split(', ') for r in index}
assert set(by_place['Ида (Крит)']) == {'Ида', 'Иды'} <= set(by_place['Ида (Фригия)'])
forms = {word: place for place, words in by_place.items() if place != 'Ида (Крит)'
         for word in words}
# Count phrases independently of single words, including both names of Styx.
phrases = re.compile(r'(?<![а-яёА-ЯЁa-zA-Z0-9-])(?:' + '|'.join(
    re.escape(form) for form in forms if ' ' in form
) + r')(?![а-яёА-ЯЁa-zA-Z0-9-])')
assert {r['Название'] for r in index} == PLACES
actual = Counter()
landing = Counter()
# In Troy the gloss names the river. Kun indexes Ксанфа for the river,
# but omits standalone Ксанф even when the god speaks (26 §§24–38).
river_aliases = {('t', 'ch1-12.xhtml', 166), ('k', 'ch1-7.xhtml', 103),
                 ('k', 'ch1-23.xhtml', 11)}
excluded = Counter()
for book, prefix in [('m', 'Mif'), ('h', 'Gieroi'), ('t', 'Troia'), ('k', 'Kun')]:
    with ZipFile(next((ROOT / 'books').glob(prefix + '*.epub'))) as epub:
        for path in epub.namelist():
            if not path.startswith('OPS/') or not path.endswith('.xhtml'):
                continue
            doc = ET.fromstring(epub.read(path))
            for i, p in enumerate(doc.findall('.//{*}p'), 1):
                text = ''.join(p.itertext()).replace('\u0301', '').replace('\xad', '')
                # In h 20 §39 a parenthetical dash separates Неприветливого and моря.
                for phrase in phrases.findall(text.replace(' – ', ' ')):
                    actual[forms[phrase], book, path[4:], str(i)] += 1
                for word in re.findall('[а-яёa-z0-9-]+', text, re.I):
                    if word in forms:
                        location = book, path[4:], i
                        if word in {'Ксанф', 'Ксанфа'} and location not in river_aliases:
                            excluded[book, 'Ксанф'] += 1
                            continue
                        # The plural in note 122 refers to both mountains.
                        if (word, location) in {('Ида', ('m', 'ch1-5.xhtml', 158)),
                                                ('Иды', ('m', 'ch2-122.xhtml', 2))}:
                            actual['Ида (Крит)', book, path[4:], str(i)] += 1
                        if word == 'Ида' and location == ('m', 'ch1-5.xhtml', 158):
                            excluded[book, word] += 1
                            continue
                        actual[forms[word], book, path[4:], str(i)] += 1
                        if (book, path, i) == ('t', 'OPS/ch1-11.xhtml', 89):
                            landing[word] += 1
assert excluded == {('m', 'Ида'): 1, ('h', 'Ксанф'): 7,
                    ('t', 'Ксанф'): 6, ('k', 'Ксанф'): 10}
assert landing == {'Эллада': 2, 'Греция': 2}
assert actual == hits, (actual - Counter(hits), Counter(hits) - actual)
totals = Counter()
for (place, book, _, _), count in actual.items():
    totals[place, book] += count
for r in index:
    for book in 'mhtk':
        assert totals[r['Название'], book] == int(r[book]), (r['Название'], book)
    assert sum(int(r[b]) for b in 'mhtk') == int(r['Всего']), r['Название']
print(len(review), 'pairs,', len({k[1:] for k in hits}), 'paragraphs,', actual.total(), 'matches')
for field in ('Роль', 'Привязка'):
    print(field, dict(Counter(r[field] for r in review)))
