from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from pathlib import Path

OUT = Path('/Users/briankay/estia-study-skills-solution/Estia_Study_Skills_36_Week_Strategy_One_Page.pdf')
BRAND = colors.HexColor('#12213A')
BLUE = colors.HexColor('#2563EB')
LIGHT = colors.HexColor('#EFF6FF')
PALE = colors.HexColor('#F8FAFC')
INK = colors.HexColor('#172033')
MUTED = colors.HexColor('#64748B')
BORDER = colors.HexColor('#CBD5E1')
GREEN = colors.HexColor('#16A34A')

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='EstiaTitle', fontName='Helvetica-Bold', fontSize=18, leading=22, textColor=BRAND, spaceAfter=5))
styles.add(ParagraphStyle(name='EstiaSub', fontName='Helvetica', fontSize=8.6, leading=11, textColor=MUTED, spaceAfter=5))
styles.add(ParagraphStyle(name='EstiaH', fontName='Helvetica-Bold', fontSize=9.6, leading=12, textColor=BLUE, spaceBefore=3, spaceAfter=3))
styles.add(ParagraphStyle(name='EstiaB', fontName='Helvetica', fontSize=7.7, leading=9.6, textColor=INK, spaceAfter=2))
styles.add(ParagraphStyle(name='EstiaSmall', fontName='Helvetica', fontSize=6.9, leading=8.4, textColor=INK))
styles.add(ParagraphStyle(name='Call', fontName='Helvetica-Bold', fontSize=8.2, leading=10.2, textColor=BRAND, backColor=LIGHT, borderColor=colors.HexColor('#BFDBFE'), borderWidth=.5, borderPadding=5, spaceAfter=5))
styles.add(ParagraphStyle(name='Rule', fontName='Helvetica-Bold', fontSize=8.2, leading=10.4, textColor=colors.white, backColor=BLUE, borderPadding=5, spaceBefore=2, spaceAfter=5))

def P(txt, style='EstiaB'):
    return Paragraph(txt.replace('→','-&gt;'), styles[style])

def footer(canvas, doc):
    w,h = A4
    canvas.saveState()
    canvas.setFillColor(BRAND); canvas.rect(0,h-10*mm,w,10*mm,fill=1,stroke=0)
    canvas.setFillColor(colors.white); canvas.setFont('Helvetica-Bold',7)
    canvas.drawString(12*mm,h-6.6*mm,'EstiaTuition - 36 Week Study Skills Strategy')
    canvas.drawRightString(w-12*mm,h-6.6*mm,'One-page strategy')
    canvas.setFillColor(MUTED); canvas.setFont('Helvetica',6.5)
    canvas.drawString(12*mm,7*mm,'Working strategy note for Brian / EstiaTuition product build')
    canvas.restoreState()

story=[]
story.append(Spacer(1,5*mm))
story.append(Paragraph('Estia Study Skills: 36-Week Course Strategy', styles['EstiaTitle']))
story.append(Paragraph('Turning study technique into a year-round, parent-visible product layer inside EstiaTuition.', styles['EstiaSub']))
story.append(P('<b>The Call:</b> Build the 36-week Study Skills course as a core EstiaTuition product layer, not a side handout. It should become the method that every child learns, every tutor reinforces, and every parent sees through progress evidence.', 'Call'))

left = [
    P('<b>Strategic rationale</b>', 'EstiaH'),
    P('Most children are taught subject content but not how to learn. Estia can own the method: understand it, shrink it, test it, explain it, fix it, repeat it. This makes the platform feel more intelligent than standard tutoring and gives parents proof beyond hours delivered.'),
    P('<b>Commercial purpose</b>', 'EstiaH'),
    P('The course improves conversion and retention by giving parents a visible system: weekly artefacts, confidence movement, error logs, past-paper score movement and clear next actions. It is subject-agnostic, so it scales across Maths, English, Science, GCSE, 11+ and KS3 without rebuilding content for every curriculum.'),
    P('<b>Product model</b>', 'EstiaH'),
    P('Each week becomes: short video -> practice task -> student artefact -> Thea check-in -> parent portal progress update. This links directly to the existing flow: Parent Portal -> Child Set-Up -> Thea Diagnostic -> Video Lessons + MCQs -> Parent Progress Report.')
]
right = [
    P('<b>36-week structure</b>', 'EstiaH'),
    P('Term 1 builds foundations: active learning, annotation, summaries, explaining and weekly routines. Term 2 builds retrieval: flashcards, written answers, correction loops, AI quiz coaching and independent study blocks. Term 3 builds exam performance: papers, mark schemes, timing, command words, mock exams and final-week planning.'),
    P('<b>Route to market</b>', 'EstiaH'),
    P('Use the full 36-week course inside the Study Hub as an annual subscription habit layer. Keep the 6-week version as the fast sales product: a Study Skills Sprint for new students, exam-season leads and parent reactivation.'),
    P('<b>Why it matters</b>', 'EstiaH'),
    P('This gives Estia a defensible learning method, not just tutor capacity. It raises perceived value, standardises tutor delivery, creates parent-visible progress and supports a scalable educational intelligence positioning.')
]

t = Table([[left, right]], colWidths=[83*mm,83*mm])
t.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(-1,-1),PALE),('BOX',(0,0),(-1,-1),.5,BORDER),('INNERGRID',(0,0),(-1,-1),.5,BORDER),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5)]))
story.append(t); story.append(Spacer(1,4))

rows = [
    ['Priority', 'What to build', 'Proof of value'],
    ['1', '36 weekly videos + MCQs', 'Completion, quiz score, learner confidence'],
    ['2', 'Student artefacts: summaries, error logs, paper trackers', 'Parent-visible evidence of learning'],
    ['3', 'Thea Study Skills Diagnostic', 'Personalised next lesson and weak habit profile'],
    ['4', 'Parent progress report', 'Retention proof: what improved and what happens next'],
    ['5', 'Tutor delivery scripts', 'Consistent method across tutors and subjects']
]
t2 = Table([[P(c,'EstiaSmall') for c in r] for r in rows], colWidths=[18*mm,82*mm,66*mm], repeatRows=1)
t2.setStyle(TableStyle([('GRID',(0,0),(-1,-1),.35,BORDER),('BACKGROUND',(0,0),(-1,0),BRAND),('TEXTCOLOR',(0,0),(-1,0),colors.white),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),4),('RIGHTPADDING',(0,0),(-1,-1),4),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3)]))
story.append(t2); story.append(Spacer(1,4))
story.append(P('<b>Recommendation:</b> Build the product in two layers: first a showable Study Skills module inside the current prototype, then a full Study Hub course with Thea diagnostics, video lessons, MCQs and parent-visible reporting. This is a retention and conversion asset as much as a learning product.', 'Rule'))

pdf = SimpleDocTemplate(str(OUT), pagesize=A4, rightMargin=14*mm, leftMargin=14*mm, topMargin=14*mm, bottomMargin=13*mm)
pdf.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUT)
