"""Build the public CV from the same verified data as the website.

Run with the bundled Python (ReportLab installed). The site itself stays buildless
and dependency-free; the generated PDF is committed as a normal website asset.
"""

import argparse
from datetime import date
import json
from pathlib import Path
from shutil import copyfile
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, KeepTogether,
)

ROOT = Path(__file__).resolve().parent.parent
INK = colors.HexColor('#263238')
MUTED = colors.HexColor('#596365')
ACCENT = colors.HexColor('#315b54')
RULE = colors.HexColor('#cbd4cf')


def clean(value):
    return str(value or '').translate(str.maketrans({'–': '-', '—': '-', '‑': '-', '\u00a0': ' '}))


def text(value):
    return escape(clean(value))


class NumberedCanvas(canvas.Canvas):
    updated_label = ''

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.saved = []

    def showPage(self):
        self.saved.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self.saved)
        for state in self.saved:
            self.__dict__.update(state)
            self.setStrokeColor(RULE)
            self.setLineWidth(0.4)
            self.line(44, 36, A4[0] - 44, 36)
            self.setFont('Body', 8)
            self.setFillColor(MUTED)
            self.drawString(44, 23, f'Eunchan Lee  |  Curriculum vitae  |  {self.updated_label}')
            self.drawRightString(A4[0] - 44, 23, f'{self._pageNumber} / {total}')
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--font-dir', default='C:/Windows/Fonts')
    args = parser.parse_args()
    font_dir = Path(args.font_dir)
    pdfmetrics.registerFont(TTFont('Body', str(font_dir / 'malgun.ttf')))
    pdfmetrics.registerFont(TTFont('BodyBold', str(font_dir / 'malgunbd.ttf')))
    pdfmetrics.registerFontFamily('Body', normal='Body', bold='BodyBold', italic='Body', boldItalic='BodyBold')

    p = json.loads((ROOT / 'content/profile.json').read_text(encoding='utf-8'))
    updated_label = date.fromisoformat(p['site']['updated']).strftime('%B %Y')
    NumberedCanvas.updated_label = updated_label
    out = ROOT / 'output/pdf/eunchan-lee-cv.pdf'
    asset = (ROOT / p['cv']['url']).resolve()
    if not asset.is_relative_to(ROOT / 'assets/documents') or asset.suffix != '.pdf':
        raise ValueError('CV destination must be a PDF inside assets/documents/.')
    out.parent.mkdir(parents=True, exist_ok=True)
    asset.parent.mkdir(parents=True, exist_ok=True)

    styles = {
        'name': ParagraphStyle('name', fontName='Times-Roman', fontSize=24, leading=28, textColor=INK, spaceAfter=4),
        'body': ParagraphStyle('body', fontName='Body', fontSize=9.5, leading=13.2, textColor=INK, alignment=TA_LEFT),
        'meta': ParagraphStyle('meta', fontName='Body', fontSize=8.4, leading=11.6, textColor=MUTED),
        'title': ParagraphStyle('title', fontName='BodyBold', fontSize=9.5, leading=13.2, textColor=INK),
        'section': ParagraphStyle('section', fontName='BodyBold', fontSize=11, leading=15, textColor=ACCENT, spaceBefore=10, spaceAfter=7, keepWithNext=True),
        'page-title': ParagraphStyle('page-title', fontName='Times-Roman', fontSize=20, leading=24, textColor=INK, spaceAfter=12, keepWithNext=True),
    }
    story = []

    def para(value, kind='body', markup=False):
        return Paragraph(value if markup else text(value), styles[kind])

    def heading(value):
        story.append(para(value, 'section'))

    def href(url, label):
        return f'<a href="{escape(url, {chr(34): "&quot;"})}" color="#315b54">{text(label)}</a>'

    def link_line(items):
        return para('  |  '.join(href(item['url'], item['label']) for item in items), 'meta', True)

    def entry(item):
        parts = [para(item['title'], 'title')]
        if item.get('period'):
            parts.append(para(item['period'], 'meta'))
        if item.get('institution'):
            parts.append(para(item['institution']))
        if item.get('description'):
            parts.append(para(item['description']))
        if item.get('links'):
            parts.append(link_line(item['links']))
        story.append(KeepTogether(parts + [Spacer(1, 7)]))

    def entries(label, key):
        if p.get(key):
            heading(label)
            for item in p[key]:
                entry(item)

    story.append(para(p['name'], 'name'))
    story.append(para(f"{p['nativeName']}  |  {p['role']}"))
    story.append(para(f"{p['department']}, {p['institution']['name']}"))
    story.append(link_line([
        {'label': p['email'], 'url': f"mailto:{p['email']}"},
        {'label': 'Homepage', 'url': p['site']['url']},
        {'label': 'ORCID', 'url': p['profiles']['orcid']},
        {'label': 'Google Scholar', 'url': p['profiles']['googleScholar']},
    ]))

    heading('Research interests')
    story.append(para('Low-frequency VLBI; observational astronomy; SKA-Low VLBI; fast radio burst observations.'))
    entries('Education', 'education')
    entries('Research experience', 'experience')
    entries('Teaching', 'teaching')
    entries('Honors and awards', 'awards')
    if p.get('languages'):
        heading('Languages')
        for item in p['languages']:
            story.append(para(f"{item['title']}: {item['description']}"))

    story.append(PageBreak())
    story.append(para('Publications', 'page-title'))
    heading('Journal articles')
    for item in p['publications']:
        parts = [para(item['title'], 'title'), para(item['authors']), para(f"{item['venue']} ({item['year']}). In Korean.")]
        parts.append(link_line(item['links']))
        story.append(KeepTogether(parts + [Spacer(1, 10)]))
    if p.get('books'):
        heading('Books')
        for item in p['books']:
            story.append(KeepTogether([
                para(item['title'], 'title'), para(item['authors']),
                para(f"{item['venue']} ({item['year']}). In Korean."), Spacer(1, 8),
            ]))

    heading('Co-authored conference contributions')
    for item in p['conferenceContributions']:
        authors = item['authors']
        if len(authors) > 180:
            authors = f"{authors.split(',')[0]} et al. (including Eunchan Lee)"
        parts = [
            para(item['title'], 'title'),
            para(f"{item['date']} | {item['type']} | Co-author", 'meta'),
            para(authors), para(item['venue']),
        ]
        if item.get('presenter'):
            parts.append(para(f"Presented by {item['presenter']}.", 'meta'))
        if item.get('links'):
            parts.append(link_line(item['links']))
        story.append(KeepTogether(parts + [Spacer(1, 10)]))

    story.append(PageBreak())
    story.append(para('Presentations and academic activities', 'page-title'))
    heading('Talks and posters')
    for item in p['talks']:
        status = f"{item['status']} | " if item.get('status') else ''
        parts = [para(item['title'], 'title'), para(f"{status}{item['date']} | {item['type']}", 'meta')]
        if item.get('authors'):
            parts.append(para(item['authors']))
        parts.append(para(item['venue']))
        if item.get('links'):
            parts.append(link_line(item['links']))
        story.append(KeepTogether(parts + [Spacer(1, 8)]))

    heading('Schools and workshops')
    for item in p['training']:
        line = f"<b>{text(item['period'])}</b>  {text(item['title'])}"
        if item.get('institution'):
            line += f". {text(item['institution'])}."
        story.append(para(line, markup=True))
        story.append(Spacer(1, 4))

    entries('Service and editorial work', 'service')

    doc = SimpleDocTemplate(
        str(out), pagesize=A4, rightMargin=44, leftMargin=44,
        topMargin=38, bottomMargin=49,
        title='Eunchan Lee - Curriculum Vitae', author='Eunchan Lee',
        subject=f'Academic CV, updated {updated_label}',
    )
    doc.build(story, canvasmaker=NumberedCanvas)
    copyfile(out, asset)
    print(f'Built public CV: {out}')
    print(f'Website asset: {asset}')


if __name__ == '__main__':
    main()
