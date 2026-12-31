"""Синтетический EPUB 2 для проверки импорта. Вывод только в stdout."""
import sys
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

data = BytesIO()
with ZipFile(data, "w", ZIP_DEFLATED) as book:
    book.writestr("mimetype", "application/epub+zip", ZIP_STORED)
    book.writestr("META-INF/container.xml", """<container version="1.0"
      xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles><rootfile full-path="OPS/book.opf"
        media-type="application/oebps-package+xml"/></rootfiles>
    </container>""")
    # Импортёр распознаёт книгу по заголовку и автору. Текст придуман для теста.
    title = "Океан" if "--unknown-title" in sys.argv else "Мифы"
    author = "Франц Кафка" if "--unknown-author" in sys.argv else "Стивен Фрай"
    book.writestr("OPS/book.opf", f"""<package xmlns="http://www.idpf.org/2007/opf"
      version="2.0" unique-identifier="id">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
        <dc:identifier id="id">urn:mnemyth:test</dc:identifier>
        <dc:title>{title} (тест)</dc:title><dc:creator>{author}</dc:creator>
        <dc:language>ru</dc:language>
      </metadata>
      <manifest>
        <item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
        <item id="page" href="page.xhtml" media-type="application/xhtml+xml"/>
      </manifest>
      <spine toc="toc"><itemref idref="page"/></spine>
    </package>""")
    extended = "--long" in sys.argv
    chapter = """<navPoint id="two" playOrder="2">
      <navLabel><text>Порт</text></navLabel><content src="page.xhtml#port"/>
    </navPoint>""" if extended else ""
    book.writestr("OPS/toc.ncx", f"""<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
      <head><meta name="dtb:uid" content="urn:mnemyth:test"/></head>
      <docTitle><text>{title} (тест)</text></docTitle>
      <navMap><navPoint id="one" playOrder="1">
        <navLabel><text>Маяк</text></navLabel><content src="page.xhtml"/>
      </navPoint>{chapter}</navMap>
    </ncx>""")
    coast = "".join(f'<p class="p1">У берега видна лодка номер {i}.</p>' for i in range(40))
    extra = coast + '<h2 id="port">Порт</h2>' + coast if extended else ""
    if "--search" in sys.argv:
        extra += '<p class="p1">Лабиринт</p>'
    book.writestr("OPS/page.xhtml", f"""<html xmlns="http://www.w3.org/1999/xhtml">
      <head><title>Маяк</title></head>
      <body><p class="p1">На маяке зажгли зелёный фонарь.</p>
      <p class="p1">Полифем и Одиссей смотрят на маяк.</p>{extra}</body>
    </html>""")

sys.stdout.buffer.write(data.getvalue())
