from pathlib import Path
import runpy, re, textwrap
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether

BASE_DIR = Path('/Users/briankay/estia-study-skills-solution')
SOURCE = BASE_DIR / 'generate_36_week_course.py'
OUT = BASE_DIR / 'Estia_Study_Skills_Full_Video_Scripts_and_MCQ_Bank.pdf'
MD = BASE_DIR / 'Estia_Study_Skills_Full_Video_Scripts_and_MCQ_Bank.md'

# Reuse the verified 36-week course data already generated for the previous PDF.
ns = runpy.run_path(str(SOURCE))
weeks = ns['weeks']

BRAND = colors.HexColor('#12213A')
BLUE = colors.HexColor('#2563EB')
LIGHT = colors.HexColor('#EFF6FF')
PALE = colors.HexColor('#F8FAFC')
INK = colors.HexColor('#172033')
MUTED = colors.HexColor('#64748B')
BORDER = colors.HexColor('#CBD5E1')
GREEN = colors.HexColor('#16A34A')
AMBER = colors.HexColor('#F59E0B')

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='E_Title', fontName='Helvetica-Bold', fontSize=22, leading=27, textColor=BRAND, spaceAfter=7))
styles.add(ParagraphStyle(name='E_Sub', fontName='Helvetica', fontSize=10, leading=13, textColor=MUTED, spaceAfter=6))
styles.add(ParagraphStyle(name='E_H1', fontName='Helvetica-Bold', fontSize=14, leading=17, textColor=BRAND, spaceBefore=7, spaceAfter=5))
styles.add(ParagraphStyle(name='E_H2', fontName='Helvetica-Bold', fontSize=10.5, leading=13, textColor=BLUE, spaceBefore=5, spaceAfter=3))
styles.add(ParagraphStyle(name='E_H3', fontName='Helvetica-Bold', fontSize=8.9, leading=11, textColor=BRAND, spaceBefore=4, spaceAfter=2))
styles.add(ParagraphStyle(name='E_Body', fontName='Helvetica', fontSize=7.7, leading=9.8, textColor=INK, spaceAfter=3))
styles.add(ParagraphStyle(name='E_Small', fontName='Helvetica', fontSize=6.6, leading=8.2, textColor=INK, spaceAfter=2))
styles.add(ParagraphStyle(name='E_Call', fontName='Helvetica-Bold', fontSize=8.2, leading=10.2, textColor=BRAND, backColor=LIGHT, borderColor=colors.HexColor('#BFDBFE'), borderWidth=.5, borderPadding=5, spaceAfter=5))
styles.add(ParagraphStyle(name='E_Script', fontName='Helvetica', fontSize=7.4, leading=9.5, textColor=INK, backColor=PALE, borderColor=BORDER, borderWidth=.4, borderPadding=5, spaceAfter=4))
styles.add(ParagraphStyle(name='E_Label', fontName='Helvetica-Bold', fontSize=6.8, leading=8, textColor=colors.white, backColor=BLUE, borderPadding=3, spaceAfter=2))

md=[]
story=[]

def clean(s):
    s=str(s)
    repl={'→':'->','–':'-','—':'-','“':'"','”':'"','’':"'",'‘':"'",'…':'...','•':'-','×':'x'}
    for k,v in repl.items(): s=s.replace(k,v)
    return s

def plain(s):
    return re.sub('<[^>]+>','',clean(s))

def P(txt, style='E_Body'):
    story.append(Paragraph(clean(txt), styles[style])); md.append(plain(txt))

def H1(txt):
    story.append(Paragraph(clean(txt), styles['E_H1'])); md.append('\n# '+plain(txt)+'\n')

def H2(txt):
    story.append(Paragraph(clean(txt), styles['E_H2'])); md.append('\n## '+plain(txt)+'\n')

def T(rows, widths, header=True, small=True):
    data=[[Paragraph(clean(c), styles['E_Small' if small else 'E_Body']) for c in r] for r in rows]
    t=Table(data, colWidths=widths, repeatRows=1 if header else 0, hAlign='LEFT')
    ts=[('GRID',(0,0),(-1,-1),.35,BORDER),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),3),('RIGHTPADDING',(0,0),(-1,-1),3),('TOPPADDING',(0,0),(-1,-1),2.5),('BOTTOMPADDING',(0,0),(-1,-1),2.5)]
    if header:
        ts += [('BACKGROUND',(0,0),(-1,0),BRAND),('TEXTCOLOR',(0,0),(-1,0),colors.white)]
    t.setStyle(TableStyle(ts)); story.append(t); story.append(Spacer(1,4))

def split_script(script):
    # Split into compact voiceover blocks for production; keep meaning intact.
    sentences = re.split(r'(?<=[.!?])\s+', clean(script).strip())
    chunks=[]
    cur=[]
    for s in sentences:
        cur.append(s)
        if len(' '.join(cur)) > 280:
            chunks.append(' '.join(cur)); cur=[]
    if cur: chunks.append(' '.join(cur))
    return chunks[:5]

def mcqs_for_week(num,title,obj,concept,activity,artifact,thea):
    # Five practical MCQs per week: concept, behaviour, application, anti-pattern, Thea/product link.
    return [
        {
            'q': f'What is the main study skill for Week {num}: {title}?',
            'opts': [concept, 'Copy notes for as long as possible', 'Wait until a test is announced', 'Ask someone else to complete the work'],
            'ans': 'A',
            'why': f'The lesson is built around {concept.lower()} and the learner must apply it through: {activity.lower()}'
        },
        {
            'q': 'Which learner behaviour best proves active studying?',
            'opts': [activity, 'Reading the page again because it feels familiar', 'Colouring headings without answering anything', 'Watching a video while doing another task'],
            'ans': 'A',
            'why': 'Active studying leaves evidence: an attempt, explanation, correction, summary, quiz result, or other artefact.'
        },
        {
            'q': f'What should the learner produce so the parent/tutor can see progress?',
            'opts': [artifact, 'A promise to revise later', 'A longer version of the original notes', 'No evidence is needed if the learner feels confident'],
            'ans': 'A',
            'why': f'The weekly artefact is {artifact.lower()}, which gives visible proof of learning progress.'
        },
        {
            'q': 'Which option is the weakest study choice?',
            'opts': ['Attempt first, then check and correct', 'Explain the answer aloud', 'Use an error log to find patterns', 'Look at the answer before thinking because it saves time'],
            'ans': 'D',
            'why': 'Checking too early creates familiarity, not recall. The Estia rule is to think and attempt before checking.'
        },
        {
            'q': f'How should Thea support this week?',
            'opts': [thea, 'Give the final answer before the learner attempts', 'Replace the tutor completely', 'Ignore the learner behaviour and only count minutes online'],
            'ans': 'A',
            'why': 'Thea should diagnose behaviour, prompt active practice, and record a parent-visible progress signal.'
        }
    ]

def footer(canvas, doc):
    w,h=A4
    canvas.saveState()
    canvas.setFillColor(BRAND); canvas.rect(0,h-10*mm,w,10*mm,fill=1,stroke=0)
    canvas.setFillColor(colors.white); canvas.setFont('Helvetica-Bold',7)
    canvas.drawString(12*mm,h-6.5*mm,'EstiaTuition - Full Video Scripts + MCQ Bank')
    canvas.drawRightString(w-12*mm,h-6.5*mm,f'Page {doc.page}')
    canvas.setFillColor(MUTED); canvas.setFont('Helvetica',6.5)
    canvas.drawString(12*mm,7*mm,'36-week course production pack: video scripts, on-screen text, activities, MCQs and answer rationales')
    canvas.restoreState()

# Cover
story.append(Spacer(1,13*mm))
story.append(Paragraph('Estia Study Skills', styles['E_Title']))
story.append(Paragraph('Full 36-Week Video Script Pack + MCQ Bank', styles['E_Title']))
story.append(Paragraph('Production-ready course material for child-facing study-skills videos, Thea checks, Study Hub quizzes and parent-visible progress.', styles['E_Sub']))
P('<b>The Call:</b> Use this as the production pack for the Estia Study Skills course. Every week has a video script, learning activity, artefact, Thea prompt and five MCQs with answers/rationales. This turns study skills into a repeatable product, not tutor-by-tutor advice.', 'E_Call')
T([
    ['Course', '36 weeks / 3 terms / 180 MCQs'],
    ['Video format', '2-4 minute child-facing lesson with hook, teach, show, do and close'],
    ['Learning loop', 'Video -> activity -> artefact -> MCQ -> Thea check -> parent progress signal'],
    ['Core method', 'Understand it -> Shrink it -> Test it -> Explain it -> Fix it -> Repeat it']
], [36*mm,124*mm], header=False, small=False)
story.append(PageBreak())

H1('How to produce each video')
T([
    ['Segment','Timing','Script purpose','Visual direction'],
    ['Hook','0:00-0:20','Name the problem in child language.','Child at desk, messy notes, simple question on screen.'],
    ['Teach','0:20-1:30','Explain one study idea in plain English.','One rule appears as large text.'],
    ['Show','1:30-2:40','Demonstrate the skill on school material.','Annotated notes, quiz card, summary, error log or paper tracker.'],
    ['Do','2:40-3:30','Set the learner task.','Timer/checklist with the weekly artefact.'],
    ['Close','3:30-4:00','Repeat the rule and tell learner what Thea will check.','Progress badge and parent portal preview.']
], [22*mm,25*mm,55*mm,58*mm])
P('<b>Production rule:</b> Keep every video calm, short and practical. One idea per video. The child must always leave with an action, not just advice.', 'E_Call')

H1('36-week production map')
rows=[['Week','Term','Video title','Artefact','MCQs']]
for w in weeks:
    rows.append([str(w[0]),w[2],w[1],w[6],'5'])
T(rows,[11*mm,25*mm,61*mm,48*mm,15*mm])
story.append(PageBreak())

answer_key=[]
for w in weeks:
    num,title,term,obj,concept,activity,artifact,thea,script = w
    H1(f'Week {num}: {title}')
    T([
        ['Field','Detail'],
        ['Term',term],
        ['Objective',obj],
        ['Core concept',concept],
        ['Practice activity',activity],
        ['Student artefact',artifact],
        ['Thea integration',thea]
    ], [35*mm,125*mm])
    P('<b>Video intent:</b> Make the child understand the weekly study behaviour and immediately practise it with real school material.', 'E_Call')
    H2('Full video script')
    blocks=split_script(script)
    segment_names=['Hook','Teach','Show','Do','Close']
    for i,seg in enumerate(segment_names):
        voice = blocks[i] if i < len(blocks) else f'Now apply the rule: {activity}. Finish by saving your {artifact.lower()} so Thea and your parent can see what changed.'
        visual = {
            'Hook':'Show a child-facing problem statement and the weekly title.',
            'Teach':f'Put the rule on screen: {concept}.',
            'Show':f'Demonstrate on a real worksheet, note page or question set: {activity}.',
            'Do':f'Show the learner task and the artefact to create: {artifact}.',
            'Close':f'Show Thea check-in and parent progress signal: {thea}.'
        }[seg]
        T([['Segment','Voiceover','On-screen / visual direction'],[seg,voice,visual]],[24*mm,84*mm,52*mm], small=True)
        md.append(f'Week {num} {seg}: {voice}')
    H2('Tutor / facilitator prompt')
    P(f'Ask the learner to do the task now: {activity}. Do not explain too early. Let the learner attempt, then guide. End by checking the artefact: {artifact}.')
    H2('MCQ bank')
    mcqs=mcqs_for_week(num,title,obj,concept,activity,artifact,thea)
    mcq_rows=[['#','Question','A','B','C','D','Answer / rationale']]
    for i,m in enumerate(mcqs,1):
        answer_key.append([str(num),str(i),m['ans'],m['why']])
        mcq_rows.append([str(i),m['q'],m['opts'][0],m['opts'][1],m['opts'][2],m['opts'][3],f"{m['ans']} - {m['why']}"])
    T(mcq_rows,[7*mm,39*mm,24*mm,24*mm,24*mm,24*mm,38*mm], small=True)
    H2('Parent progress message')
    P(f'This week your child practised <b>{title}</b>. They completed: <b>{artifact}</b>. The key habit is: <b>{concept}</b>. Next step: repeat the activity once more this week and let Thea check progress.')
    story.append(PageBreak())

H1('Answer key')
P('All MCQs are designed to check behaviour and application, not just terminology. The correct answer is usually the option that creates evidence of active learning.')
rows=[['Week','Q','Answer','Rationale']]+answer_key
# split answer key into chunks to avoid oversized table
for start in range(0,len(answer_key),45):
    chunk=[['Week','Q','Answer','Rationale']]+answer_key[start:start+45]
    T(chunk,[13*mm,9*mm,16*mm,122*mm], small=True)

pdf = SimpleDocTemplate(str(OUT), pagesize=A4, rightMargin=13*mm, leftMargin=13*mm, topMargin=14*mm, bottomMargin=13*mm)
pdf.build(story, onFirstPage=footer, onLaterPages=footer)
MD.write_text('\n'.join(md))
print(OUT)
print(MD)
