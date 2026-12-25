"""Generate the public CV in the original centered, ruled, serif format."""
import argparse
import json
from pathlib import Path
import re
from shutil import copyfile
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, KeepTogether, Table, TableStyle, Flowable, Indenter

ROOT = Path(__file__).resolve().parent.parent
PAGE_WIDTH, PAGE_HEIGHT = letter
MARGIN, INDENT = 54, 16
ENTRY_WIDTH = PAGE_WIDTH - 2 * MARGIN - INDENT
CJK = re.compile(r'[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af]+')

def clean(value):
    return str(value or '').translate(str.maketrans({'–': '-', '—': '-', '‑': '-', '\u00a0': ' '}))

def text(value):
    return CJK.sub(lambda m: f'<font name="Korean">{m.group(0)}</font>', escape(clean(value)))

def short_date(value):
    value = clean(value)
    months = {'January':'Jan.', 'February':'Feb.', 'March':'Mar.', 'April':'Apr.', 'June':'Jun.', 'July':'Jul.', 'August':'Aug.', 'September':'Sep.', 'October':'Oct.', 'November':'Nov.', 'December':'Dec.'}
    for month, short in months.items():
        value = value.replace(month, short)
    return value.replace('present', 'Present')

class RuledHeading(Flowable):
    keepWithNext = True
    def __init__(self, label):
        super().__init__()
        self.label = label.upper()
        self.spaceBefore, self.spaceAfter = 11, 5
    def wrap(self, width, height):
        self.width, self.height = width, 18
        return self.width, self.height
    def draw(self):
        self.canv.setFillColor(colors.black)
        self.canv.setFont('SerifBold', 11.3)
        self.canv.drawString(-INDENT, 6, self.label)
        self.canv.setStrokeColor(colors.black)
        self.canv.setLineWidth(.45)
        self.canv.line(-INDENT, 1, self.width, 1)

class NumberedCanvas(canvas.Canvas):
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
            self.setFont('Serif', 8)
            self.setFillColor(colors.HexColor('#555555'))
            self.drawString(MARGIN, 22, 'Eunchan Lee')
            self.drawRightString(PAGE_WIDTH-MARGIN, 22, f'{self._pageNumber} / {total}')
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--font-dir', default='C:/Windows/Fonts')
    parser.add_argument('--output', type=Path, default=ROOT/'output/pdf/eunchan-lee-cv.pdf')
    args = parser.parse_args()
    font_dir = Path(args.font_dir)
    for name, file in [('Serif','times.ttf'), ('SerifBold','timesbd.ttf'), ('SerifItalic','timesi.ttf'), ('SerifBoldItalic','timesbi.ttf'), ('Korean','batang.ttc'), ('KoreanBold','malgunbd.ttf')]:
        pdfmetrics.registerFont(TTFont(name, str(font_dir/file)))
    pdfmetrics.registerFontFamily('Serif', normal='Serif', bold='SerifBold', italic='SerifItalic', boldItalic='SerifBoldItalic')
    pdfmetrics.registerFontFamily('Korean', normal='Korean', bold='KoreanBold', italic='Korean', boldItalic='KoreanBold')
    p = json.loads((ROOT/'content/profile.json').read_text(encoding='utf-8'))
    def in_field(key):
        return [item for item in p.get(key, []) if item.get('field') == p['cv']['field']]
    output = args.output.resolve()
    if not output.is_relative_to(ROOT/'output/pdf') or output.suffix != '.pdf':
        raise ValueError('Output must be a PDF inside output/pdf/.')
    asset = (ROOT/p['cv']['url']).resolve()
    if not asset.is_relative_to(ROOT/'assets/documents') or asset.suffix != '.pdf':
        raise ValueError('CV destination must be a PDF inside assets/documents/.')
    output.parent.mkdir(parents=True, exist_ok=True)
    asset.parent.mkdir(parents=True, exist_ok=True)
    body = ParagraphStyle('Body', fontName='Serif', fontSize=10.5, leading=12.7, textColor=colors.black)
    styles = {
        'body': body,
        'name': ParagraphStyle('Name', parent=body, fontName='SerifBold', fontSize=21, leading=26, alignment=TA_CENTER, spaceAfter=6),
        'header': ParagraphStyle('Header', parent=body, alignment=TA_CENTER, fontSize=10, leading=13),
        'meta': ParagraphStyle('Meta', parent=body, fontSize=9.3, leading=11.5),
        'date': ParagraphStyle('Date', parent=body, fontName='SerifItalic', fontSize=10, leading=12.7, alignment=TA_RIGHT),
        'subheading': ParagraphStyle('Subheading', parent=body, fontName='SerifItalic', spaceBefore=4, spaceAfter=5, keepWithNext=True),
    }
    story, pending_heading = [], []

    def para(value, style='body', markup=False):
        return Paragraph(value if markup else text(value), styles[style])
    def heading(label):
        pending_heading.append(RuledHeading(label))
    def subheading(label, separated=False):
        if separated:
            pending_heading.append(Spacer(1, 12.7))
        pending_heading.append(para(f'<b>{text(label)}</b>' if separated else label, 'subheading', markup=separated))
    def href(url, label):
        url = escape(url, {chr(34): '&quot;'})
        return f'<a href="{url}" color="#000000"><u>{text(label)}</u></a>'
    def linked(items):
        return para(' | '.join(href(i['url'],i['label']) for i in items), 'meta', True)
    def authors(value):
        parts = re.split(r'(Eunchan Lee|이은찬)', value)
        return ''.join('<font name="KoreanBold">이은찬</font>' if s == '이은찬' else f'<b>{text(s)}</b>' if s == 'Eunchan Lee' else text(s) for s in parts)
    def dated_row(label, when):
        when = short_date(when)
        right = max(62, min(136, pdfmetrics.stringWidth(when,'SerifItalic',10)+13))
        row = Table([[para(label, markup=True), para(when,'date')]], colWidths=[ENTRY_WIDTH-right,right], hAlign='LEFT')
        row.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'), ('LEFTPADDING',(0,0),(-1,-1),0), ('RIGHTPADDING',(0,0),(-1,-1),0), ('TOPPADDING',(0,0),(-1,-1),0), ('BOTTOMPADDING',(0,0),(-1,-1),0)]))
        return row
    def block(parts, after=6):
        # Keep a heading with its first complete entry, including subsections.
        # Trailing whitespace must not push an otherwise fitting entry to a new page.
        story.append(KeepTogether(pending_heading+parts))
        story.append(Spacer(1,after))
        pending_heading.clear()
    def entry(item, education=False):
        main = item.get('institution',item['title']) if education else item['title']
        parts = [dated_row(f'<b>{text(main)}</b>',item.get('period',''))]
        if education:
            parts.append(para(item['title']))
        elif item.get('institution'):
            parts.append(para(item['institution']))
        if item.get('description'):
            parts.append(para(item['description']))
        for part in item.get('contributions', []):
            parts.append(Spacer(1, 4))
            parts.append(para(f"<b>{text(part['project'])}</b> · {text(part['work'])}", markup=True))
        if item.get('links'):
            parts.append(linked(item['links']))
        block(parts)

    story.append(para(f"{p['name'].upper()} ({p['nativeName']})",'name'))
    story.append(para(f"{p['role']}, {p['department']}, {p['institution']['name']}",'header'))
    contacts = [{'label':p['email'],'url':f"mailto:{p['email']}"}, {'label':'Homepage','url':p['site']['url']}, {'label':'ORCID','url':p['profiles']['orcid']}, {'label':'Google Scholar','url':p['profiles']['googleScholar']}]
    story.append(para(' | '.join(href(i['url'],i['label']) for i in contacts),'header',True))
    story.append(Spacer(1,3))
    story.append(Indenter(left=INDENT))
    heading('Education')
    for item in p['education']:
        entry(item,education=True)
    heading('Research experience')
    for item in p['experience']:
        entry(item)
    if p.get('software'):
        heading('Research software')
        for item in p['software']:
            label = href(item['links'][0]['url'], item['title']) if item.get('links') else text(item['title'])
            block([para(f"<b>{label}</b>", markup=True), para(item.get('cvDescription') or item['description'])])
    articles, books = in_field('publications'), in_field('books')
    if articles or books:
        heading('Publications')
    if articles:
        subheading('Journal articles')
        for item in articles:
            parts = [para(f"{authors(item['authors'])}. ({text(item['year'])}). <b>{text(item['title'])}</b>.", markup=True), para(f"<i>{text(item['venue'])}</i>. {text(item.get('language'))}", markup=True)]
            if item.get('links'):
                parts.append(linked(item['links']))
            block(parts)
    if books:
        subheading('Books')
        for item in books:
            block([para(f"{authors(item['authors'])}. ({text(item['year'])}). <b>{text(item['title'])}</b>. {text(item['venue'])}.",markup=True)])
    talks, contributions = in_field('talks'), in_field('conferenceContributions')
    if talks or contributions:
        heading('Presentations')
    for item in talks:
        parts = [dated_row(f"<b>{text(item['title'])}</b>",item['date'])]
        detail = f"{item['status']} | " if item.get('status') else ''
        parts.append(para(detail+item['type'],'meta'))
        if item.get('authors'):
            parts.append(para(authors(item['authors']),markup=True))
        parts.append(para(item['venue']))
        if item.get('links'):
            parts.append(linked(item['links']))
        block(parts)
    if contributions:
        subheading('Co-authored conference contributions', separated=True)
    for item in contributions:
        names = item['authors']
        parts = [dated_row(f"<b>{text(item['title'])}</b>",item['date']), para(authors(names),markup=True), para(f"{item['type']} | Co-author",'meta'), para(item['venue'])]
        if item.get('presenter'):
            parts.append(para(f"Presented by {item['presenter']}.",'meta'))
        if item.get('links'):
            parts.append(linked(item['links']))
        block(parts)
    heading('Teaching')
    pending_heading.extend([para('<i>Teaching Assistant</i>',markup=True),Spacer(1,3)])
    for item in p['teaching']:
        course = item['title'].removeprefix('Teaching Assistant, ')
        block([dated_row(f"<b>{text(item['institution'])}</b> - {text(course)}",item['period'])],after=3)
    heading('Honors & awards')
    for item in p['awards']:
        entry(item)
    heading('Academic service')
    for item in p['service']:
        entry(item)
    heading('Radio astronomy training')
    for item in p['training']:
        label = f"<b>{text(item['title'])}</b>"
        if item.get('institution'):
            label += f" ({text(item['institution'])})"
        parts = [dated_row(label,item['period'])]
        if item.get('links'):
            parts.append(linked(item['links']))
        block(parts,after=5)

    document = BaseDocTemplate(str(output), pagesize=letter, rightMargin=MARGIN, leftMargin=MARGIN, topMargin=39, bottomMargin=40, title='Eunchan Lee - Curriculum Vitae',author='Eunchan Lee',subject='Academic CV')
    # Explicit zero padding keeps right-aligned dates on the same margin as
    # the section rules, including when a row wraps to a second line.
    frame = Frame(MARGIN, 40, PAGE_WIDTH-2*MARGIN, PAGE_HEIGHT-39-40, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id='body')
    document.addPageTemplates(PageTemplate(id='CV', frames=[frame]))
    document.build(story,canvasmaker=NumberedCanvas)
    copyfile(output,asset)
    print(f'Built public CV: {output}')
    print(f'Website asset: {asset}')

if __name__ == '__main__':
    main()
