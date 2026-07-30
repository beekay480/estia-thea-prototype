from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, ListFlowable, ListItem, KeepTogether
from pathlib import Path
import re

OUT_DIR = Path('/Users/briankay/estia-study-skills-solution')
PDF = OUT_DIR / 'Estia_Study_Skills_36_Week_Course_With_Video_Scripts.pdf'
MD = OUT_DIR / 'Estia_Study_Skills_36_Week_Course_With_Video_Scripts.md'

BRAND = colors.HexColor('#12213A')
BLUE = colors.HexColor('#2563EB')
LIGHT = colors.HexColor('#EFF6FF')
PALE = colors.HexColor('#F8FAFC')
GREEN = colors.HexColor('#16A34A')
AMBER = colors.HexColor('#F59E0B')
INK = colors.HexColor('#172033')
MUTED = colors.HexColor('#64748B')
BORDER = colors.HexColor('#CBD5E1')

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle', fontName='Helvetica-Bold', fontSize=25, leading=30, textColor=BRAND, spaceAfter=8))
styles.add(ParagraphStyle(name='CoverSub', fontName='Helvetica', fontSize=12, leading=16, textColor=MUTED, spaceAfter=7))
styles.add(ParagraphStyle(name='H1x', fontName='Helvetica-Bold', fontSize=16, leading=20, textColor=BRAND, spaceBefore=8, spaceAfter=7))
styles.add(ParagraphStyle(name='H2x', fontName='Helvetica-Bold', fontSize=12.5, leading=15.5, textColor=BLUE, spaceBefore=6, spaceAfter=4))
styles.add(ParagraphStyle(name='H3x', fontName='Helvetica-Bold', fontSize=10.5, leading=13, textColor=BRAND, spaceBefore=4, spaceAfter=3))
styles.add(ParagraphStyle(name='Bodyx', fontName='Helvetica', fontSize=8.8, leading=11.6, textColor=INK, spaceAfter=4))
styles.add(ParagraphStyle(name='Smallx', fontName='Helvetica', fontSize=7.5, leading=9.5, textColor=MUTED, spaceAfter=3))
styles.add(ParagraphStyle(name='Script', fontName='Helvetica', fontSize=8.2, leading=10.8, textColor=INK, leftIndent=6, rightIndent=6, backColor=PALE, borderColor=BORDER, borderWidth=0.5, borderPadding=6, spaceBefore=4, spaceAfter=6))
styles.add(ParagraphStyle(name='Callout', fontName='Helvetica-Bold', fontSize=9.2, leading=12, textColor=BRAND, backColor=LIGHT, borderColor=colors.HexColor('#BFDBFE'), borderWidth=0.6, borderPadding=6, spaceBefore=4, spaceAfter=7))
styles.add(ParagraphStyle(name='Rule', fontName='Helvetica-Bold', fontSize=10, leading=13, textColor=colors.white, backColor=BLUE, borderPadding=6, spaceBefore=4, spaceAfter=6))

story=[]
md=[]

def clean(s):
    s = str(s)
    repl = {'→':'->','–':'-','—':'-','“':'"','”':'"','’':"'",'‘':"'",'…':'...','•':'-','×':'x'}
    for k,v in repl.items(): s=s.replace(k,v)
    return s

def plain(s):
    return re.sub('<[^>]+>', '', clean(s))

def P(text, style='Bodyx'):
    story.append(Paragraph(clean(text), styles[style])); md.append(plain(text));

def H1(text):
    story.append(Paragraph(clean(text), styles['H1x'])); md.append('\n# '+plain(text)+'\n')

def H2(text):
    story.append(Paragraph(clean(text), styles['H2x'])); md.append('\n## '+plain(text)+'\n')

def H3(text):
    story.append(Paragraph(clean(text), styles['H3x'])); md.append('\n### '+plain(text)+'\n')

def bullets(items):
    flow=[]
    for it in items:
        flow.append(ListItem(Paragraph(clean(it), styles['Bodyx']), leftIndent=10))
        md.append('- '+plain(it))
    story.append(ListFlowable(flow, bulletType='bullet', leftIndent=14)); story.append(Spacer(1,2))

def table(data, widths=None, small=True, header=True):
    tbl=[]
    for row in data:
        tbl.append([Paragraph(clean(c), styles['Smallx' if small else 'Bodyx']) for c in row])
    t=Table(tbl, colWidths=widths, hAlign='LEFT', repeatRows=1 if header else 0)
    ts=[('GRID',(0,0),(-1,-1),0.35,BORDER),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),4),('RIGHTPADDING',(0,0),(-1,-1),4),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3)]
    if header:
        ts += [('BACKGROUND',(0,0),(-1,0),BRAND),('TEXTCOLOR',(0,0),(-1,0),colors.white)]
    t.setStyle(TableStyle(ts)); story.append(t); story.append(Spacer(1,6))

weeks = [
# Foundation term
(1,'Why reading is not revision','Foundation','Children learn the input/output difference and prove it with a memory demo.','Recognition vs recall','Show a paragraph, remove it, ask learner to write what they remember.','Study habits scorecard','Thea asks: When you revise, what do you mostly do?','Welcome to Estia Study Skills. Today we are going to test one big idea: reading is not the same as knowing. When you read notes again, your brain says, "I have seen this before." That feeling is familiarity. But exams do not ask, "Have you seen this?" They ask you to produce an answer on a blank page. So we are going to stop judging revision by how long you sit with notes open, and start judging it by what you can get back out. In this course you will build six moves: understand it, shrink it, test it, explain it, fix it, and repeat it. By the end, you will know exactly how to study each week and how to prepare for an exam without panic.'),
(2,'Your study habits audit','Foundation','Learners identify weak habits and set a personal study target.','Habit loop: cue, routine, reward','Rank current habits: reading, highlighting, testing, explaining, paper practice.','Personal study pledge','Thea builds a study profile: passive, mixed, or active learner.','Before we change how you study, we need to see how you study now. This is not about blame. Most students were never taught how to learn properly, so they use the easiest method: rereading, highlighting, copying, or watching the lesson again. Those are not useless, but they are only the starting point. Today you will score your habits honestly. Do you attempt before checking? Do you write answers down? Do you keep a list of mistakes? Do you repeat questions? Your score gives us a starting line. Improvement starts when you know the truth. Pick one habit to change this week: answer before you check. That one rule will change more than almost anything else.'),
(3,'Make nothing a mystery','Foundation','Learners annotate class material until every part can be explained.','Annotation = finding gaps and filling them','Use a real slide/worksheet; circle unknowns; add explanations.','Annotated page','Thea checks: Can the learner explain this page in their own words?','Today we start with understanding. Take the material your teacher gave you. It might be slides, notes, a worksheet, or a textbook page. Your job is to make sure nothing on that page is a mystery. If there is a word, formula, diagram, quote, method or example you cannot explain, circle it. Then ask your tutor, parent, teacher, textbook or approved AI tool to explain it. But do not just copy the explanation. Write it in your own words on the page. This matters because half-understood material turns into weak memory. When you truly understand something, remembering it becomes easier. The test is simple: can you explain this page to someone younger than you?'),
(4,'How to ask better questions','Foundation','Learners turn confusion into specific questions.','From "I do not get it" to precise questions','Change vague questions into specific help requests.','Question bank','Thea suggests three help questions for a weak topic.','A powerful learner does not just say, "I do not get it." That is too vague. A powerful learner asks a better question. For example: "What does this word mean?" "Why did we use this method here?" "What would change if the number was different?" "Can you show me one more example?" Today we practise turning confusion into useful questions. When you ask better questions, your tutor can help faster, and you stop pretending you understand when you do not. Remember: confusion is not failure. Confusion is a signal. It tells you where learning needs to happen next.'),
(5,'One-page summaries','Foundation','Learners shrink one topic into headings and key points.','Chunking and headings as memory hooks','Build a one-page summary from an annotated topic.','One-page summary','Thea checks whether summary is copied or compressed.','A summary is not a smaller copy of your notes. A summary is a map. The best maps use headings, because headings give your memory hooks. If you remember the four headings of a topic, the facts underneath are easier to bring back. Today choose one topic. Write the title, then three to six headings. Under each heading, write only the key points, examples, formulae, dates or quotes. Keep it to one page. If it becomes three pages, you are copying, not summarising. The goal is not pretty notes. The goal is a page that helps you recall the topic later.'),
(6,'Dual coding: words and diagrams','Foundation','Learners convert ideas into simple visuals.','Memory improves when ideas have structure and images','Turn a topic into a flowchart, timeline, formula map or cause/effect diagram.','Visual summary','Thea asks learner to select best visual type for a topic.','Some ideas are easier to remember when you can see their shape. A process might become a flowchart. A history topic might become a timeline. A maths method might become a step ladder. A science system might become a labelled diagram. This is called using words and visuals together. It does not need to look artistic. It needs to show the idea clearly. Today take one part of your topic and draw it as simply as possible. Then explain the diagram aloud. If the diagram helps you explain, it is working. If it only decorates the page, simplify it.'),
(7,'Attempt before checking','Foundation','Learners practise closed-book attempts before answers.','Desirable difficulty','Answer questions with mark scheme hidden; then mark.','Attempt-first worksheet','Thea detects if learner checked too early.','This is the rule that changes everything: attempt before you check. When you look at the answer first, the answer feels obvious. But that does not prove you could produce it. It only proves you can recognise it. Today every answer stays hidden until you have written something down. It is fine if your first answer is incomplete or wrong. That is useful information. Once you have attempted, then you check. Mark honestly, correct fully, and notice what was missing. Studying should show you the truth before the exam does.'),
(8,'Explain it out loud','Foundation','Learners use explanation to expose gaps.','The Feynman-style explanation test','Explain an answer to tutor/parent/AI using sentence starters.','Explain-it script card','Thea asks: Can you explain why, not just what?','Silent revision can trick you. You might think you know an answer because it sounds right in your head. Speaking makes the truth clearer. Today you will explain answers out loud. Use this sentence: "The answer is correct because..." Then add: "The other option is wrong because..." If your explanation gets stuck, that is not embarrassing. That is the gap we need to fix. The goal is not to sound clever. The goal is to make your thinking visible. If you can teach it clearly, you probably understand it. If you cannot, go back and annotate.'),
(9,'Wrong answers are clues','Foundation','Learners classify mistakes and correct them fully.','Error classification','Sort wrong answers into: forgot, misunderstood, careless, timing, question wording.','Error log','Thea labels error type and suggests next step.','Wrong answers are not proof you are bad at a subject. They are clues. A wrong answer tells you exactly what to practise next. Today we stop rubbing mistakes out and start using them. For each wrong answer, ask: did I forget something, misunderstand it, make a careless slip, run out of time, or misread the question? Each mistake needs a different fix. If you misunderstood, annotate. If you forgot, retest tomorrow. If you were careless, slow the method down. If timing beat you, practise timed sections. A corrected mistake is one of the most valuable things in learning.'),
(10,'Build a weekly study routine','Foundation','Learners make a repeatable weekly system.','Small consistent routines beat panic revision','Schedule annotate, summary, quiz, corrections and review slots.','Weekly checklist','Thea creates weekly study calendar.','Good studying is not one giant session before a test. It is a small routine repeated every week. Today we build your weekly study loop. First, annotate the new material. Second, make a one-page summary. Third, attempt questions before checking. Fourth, explain at least one answer aloud. Fifth, correct every wrong answer. This routine can fit into short blocks. The point is consistency. If you do this every week, exam revision becomes much easier because you are not starting from zero. You are reviewing work you have already organised and tested.'),
(11,'Memory: spacing and forgetting','Foundation','Learners understand why review needs spacing.','Forgetting curve and spaced retrieval','Retest same topic after 1 day, 3 days, 7 days.','Spacing planner','Thea schedules retest dates.','Forgetting is normal. It does not mean your brain is broken. It means your brain needs reminders at the right time. If you revise once and never come back, the memory fades. If you test yourself again after a day, then a few days, then a week, the memory gets stronger. This is called spacing. Today we choose one topic and schedule three retests. Not rereads - retests. Cover the notes, answer from memory, mark, fix. Spacing turns learning from a one-off event into a system.'),
(12,'Term 1 review and confidence check','Foundation','Learners review artefacts and show progress.','Metacognition: knowing what works','Compare first habit audit with current evidence.','Progress reflection','Parent portal shows artefacts completed.','You have now built the foundation. Look back at your first study habits score. What has changed? Do you attempt before checking more often? Do you write answers down? Do you correct mistakes? Do you explain aloud? Progress is not just a mark. Progress is also becoming the kind of learner who knows what to do next. Today you will collect your evidence: annotated page, summary, quiz, error log and weekly checklist. This is proof for you, your parent and your tutor that study skills are becoming real habits.'),
# Term 2
(13,'Retrieval practice basics','Retrieval','Learners practise getting information back without notes.','Recall beats rereading','Brain dump a topic from memory, then compare.','Brain-dump sheet','Thea scores recall coverage.','This term is about retrieval: getting knowledge back out. Retrieval feels harder than reading, but that is why it works. Today choose a topic and close your notes. Write everything you can remember for five minutes. Do not worry about neatness. This is a brain dump. Then open your notes and compare. What did you remember? What was missing? What was inaccurate? Add the missing parts in a different colour. You have just found the exact gap between familiarity and real recall. That gap is your training plan.'),
(14,'Flashcards that actually work','Retrieval','Learners write useful cards with answers hidden.','Prompt quality','Create question-answer cards, not keyword cards.','Flashcard set','Thea checks card quality.','Flashcards work only if they make you retrieve. A weak card says "photosynthesis" and lets you stare at a word. A strong card asks, "What are the inputs and outputs of photosynthesis?" Today we create proper cards. Put one clear question on the front and one clear answer on the back. Keep cards small. If a card has five ideas, split it. Then test yourself with answers hidden. Sort cards into three piles: know, nearly, do not know yet. The "do not know yet" pile is not failure. It is tomorrow\'s starting point.'),
(15,'Question ladders','Retrieval','Learners move from easy recall to harder application.','Progressive difficulty','Create three levels of question: fact, explain, apply.','Question ladder','Thea generates laddered questions.','Not all questions train the same skill. Some ask for facts. Some ask you to explain. Some ask you to apply knowledge to a new situation. Today we build a question ladder. Level one: what is it? Level two: why does it happen? Level three: how would you use it in a different example? If you only practise level one, exams can surprise you. A good learner climbs the ladder. Start easy, then make the brain work harder. Application is where strong understanding shows.'),
(16,'Written answers, not head answers','Retrieval','Learners understand why writing improves honesty.','Externalising thought','Answer five questions in writing, then mark with evidence.','Written recall sheet','Thea asks for written response before feedback.','Answering in your head is too easy to cheat. Your brain skips steps and says, "I knew that." Writing slows you down and makes your knowledge visible. Today every answer must be written. It can be a sentence, bullet list, calculation, diagram or paragraph, depending on the subject. Once it is written, you can mark it honestly. You can see what is missing. This is why written retrieval is powerful: it leaves evidence. If it is not written, you cannot improve it properly.'),
(17,'Self-marking without lying to yourself','Retrieval','Learners learn honest marking and correction.','Feedback accuracy','Use mark scheme/high-quality answer to compare point by point.','Marking checklist','Thea prompts: Did your answer include the required point?','Marking is not about being nice to yourself. It is about being accurate. Today we practise honest self-marking. Read the mark scheme or model answer carefully. Do not ask, "Was I close?" Ask, "Did I include this point clearly enough to earn the mark?" If yes, tick it. If no, write it in. Use a different colour for corrections. This is not punishment. It is training your brain to see what examiners reward. The more honestly you mark in practice, the fewer surprises you get in the real test.'),
(18,'Correction loops','Retrieval','Learners build a retest loop from mistakes.','Feedback loop','Wrong answer -> correct answer -> retest tomorrow -> retest next week.','Correction loop card','Thea schedules weak question retests.','A correction is not finished when you read the right answer. It is finished when you can produce the right answer later. Today we use the correction loop. First, attempt. Second, mark. Third, write the correct answer in full. Fourth, cover it and try again. Fifth, retest it tomorrow. Sixth, retest it next week. That is how mistakes turn into marks. If a wrong answer keeps coming back, it needs a different fix: maybe better annotation, a clearer summary, or a tutor explanation.'),
(19,'Mixed practice','Retrieval','Learners practise switching between topics.','Interleaving','Mix questions from three topics instead of one block.','Mixed quiz','Thea selects mixed weak-area questions.','Exams rarely warn you which exact topic is coming next. That is why mixed practice matters. When you do ten questions from the same topic, your brain gets clues from the pattern. When topics are mixed, you have to choose the right method yourself. Today pick three topics and mix the questions. Notice what gets harder: not only knowing the answer, but recognising what kind of problem it is. That switching skill is exam skill. Mixed practice may feel messier, but it prepares you better.'),
(20,'Explaining multiple choice','Retrieval','Learners analyse every option, including wrong ones.','Discrimination and misconception spotting','For each MCQ option, write why right/wrong.','MCQ explanation grid','Thea asks why each option is wrong.','Multiple choice can make students lazy because the answer is on the page. But strong students do more than pick an option. They explain every option. Today, for each multiple-choice question, write why the correct answer is correct and why each wrong option is wrong. If you got it right by guessing, count it as unfinished. A lucky correct answer can become a real wrong answer later. Explaining the wrong options helps you spot traps, misconceptions and small wording differences. That is where marks are won.'),
(21,'Using AI as a quiz coach','Retrieval','Learners use AI safely to be questioned, not replaced.','AI as questioning partner','Prompt AI to question from notes, then answer before feedback.','Approved AI prompt sheet','Thea mode: quiz me, do not answer for me.','AI can be a useful coach if you use it correctly. It should question you, challenge you and explain things. It should not do your answers for you. Today use this prompt: "I am studying this topic. Ask me one question at a time. Wait for my answer. Then tell me what is right, what is missing, and ask a follow-up." Notice the order: you answer first. If AI gives you the answer before you think, stop and change the prompt. Your brain needs the workout. AI is the coach, not the player.'),
(22,'Confidence after hard practice','Retrieval','Learners understand why difficulty is a positive signal.','Desirable difficulty and motivation','Track confidence before and after correction.','Confidence tracker','Thea separates confidence from score.','Hard practice can make you feel less confident at first because it shows gaps. That is normal. Easy practice hides gaps. Today we learn to read difficulty correctly. If a quiz feels hard, ask: what did it reveal? Which mistakes can I fix? Confidence should come from evidence, not from avoiding hard questions. After you correct mistakes, rate your confidence again. Often it rises because you now know what to do. The goal is not to feel perfect. The goal is to become prepared.'),
(23,'Building independent study sessions','Retrieval','Learners run a 30-minute study block without tutor rescue.','Self-regulation','Plan and execute: 5 min review, 15 min retrieval, 10 min correction.','30-minute study block template','Thea starts timer and records completion.','Today you become more independent. A strong study session does not need to be long, but it needs the right shape. Use 30 minutes. First five minutes: choose the topic and glance at your summary. Next fifteen minutes: close notes and answer questions. Last ten minutes: mark, correct and choose one retest. That is a complete session. Notice what is missing: endless rereading. Independent study means knowing the next action without waiting for someone to tell you.'),
(24,'Term 2 retrieval review','Retrieval','Learners show retrieval evidence and weak-area movement.','Evidence-based reflection','Compare brain dump, quiz scores and error log over term.','Retrieval progress page','Parent portal shows recall improvement.','This term you trained recall. Look at your evidence: brain dumps, flashcards, written quizzes, correction loops and mixed practice. Which topic improved most? Which mistake keeps returning? Which study method helped the most? Reflection matters because good learners notice patterns. They do not just work harder; they adjust. Today you choose your top three rules for next term. Example: write answers down, explain MCQs, retest wrong answers after two days. These rules become your exam preparation system.'),
# Term 3
(25,'Past papers: start before you feel ready','Exam performance','Learners begin papers early and use them diagnostically.','Papers reveal the real exam shape','Attempt a paper section without mark scheme.','Paper attempt 1','Thea logs first paper score and weak topics.','Many students wait until they feel ready before starting past papers. That is backwards. Past papers are part of getting ready. They show what exam questions look like, how marks are given, and which topics need work. Today you attempt a short section before looking at the answers. It may feel uncomfortable. Good. That means it is revealing useful information. Your first score is not your final score. It is a starting score. The goal is score movement.'),
(26,'Mark schemes: learn the examiner language','Exam performance','Learners decode mark schemes and required points.','Assessment literacy','Compare answer to mark scheme; highlight exact mark points.','Mark scheme decoder','Thea identifies missing mark points.','A mark scheme is not just the answer. It shows what the examiner rewards. Today we learn to read it carefully. Look for command words, required vocabulary, method marks, evidence marks and common alternatives. Then compare your answer. Did you include the required point clearly, or did you just sort of know it? Exams reward what is written, not what you meant. Learning examiner language helps you turn knowledge into marks.'),
(27,'Command words','Exam performance','Learners respond to describe, explain, compare, evaluate, calculate.','Question interpretation','Match command words to answer structures.','Command word card','Thea quizzes command word meaning.','One reason students lose marks is that they answer the wrong kind of question. Command words tell you what to do. Describe means say what is there. Explain means give reasons. Compare means show similarities and differences. Evaluate means make a judgement with evidence. Calculate means show working and units. Today we practise spotting the command word before writing. Underline it. Say what the question wants. Then answer in that shape. A good answer starts before the first sentence: it starts by understanding the task.'),
(28,'Timing and question triage','Exam performance','Learners learn how to manage time and question order.','Time allocation','Calculate minutes per mark; decide skip/return strategy.','Timing plan','Thea estimates time per section.','Knowing the content is not enough if time beats you. Today we learn exam timing. First, check how many marks and how many minutes. Work out roughly how long each section deserves. Do not spend ten minutes fighting a two-mark question while a six-mark question waits. If you are stuck, mark it, move on, and return. This is not giving up; it is exam management. Your job is to collect as many marks as possible in the time available.'),
(29,'Open answers and paragraph structure','Exam performance','Learners structure longer written responses.','PEE/point-evidence-explain and clarity','Write one structured paragraph; self-check for point/evidence/explanation.','Answer structure sheet','Thea checks paragraph structure.','Longer answers need structure. A useful pattern is point, evidence, explain. Make your point clearly. Add the evidence, example, quote, calculation or fact. Then explain how it answers the question. Do not leave the examiner to guess your thinking. Today write one paragraph and label its parts. If there is no point, it drifts. If there is no evidence, it is unsupported. If there is no explanation, it may not earn the mark. Structure turns knowledge into a clear answer.'),
(30,'Maths and method marks','Exam performance','Learners show working and recover marks.','Process visibility','Solve questions with full working; mark method vs final answer.','Working-out checklist','Thea prompts for units, method and final answer.','In maths and problem-solving subjects, the final answer matters, but the working can save you. Method marks are awarded for the right process, even if a small mistake changes the final number. Today practise showing each step clearly. Write the formula or method. Substitute values. Show calculation. Add units. Check if the answer is reasonable. Do not do everything in your head. Your working is your evidence. It lets a tutor, teacher or examiner see how you thought.'),
(31,'Science and explanation chains','Exam performance','Learners build cause-effect explanations.','Causal reasoning','Use because/therefore chains for science explanations.','Explanation chain sheet','Thea checks for missing links.','Science answers often need chains. One thing causes another, which leads to another. If you skip a link, the answer can lose marks. Today practise using because and therefore. For example: "The temperature increases, therefore particles move faster, therefore collisions happen more often, therefore the reaction rate increases." Each link matters. Do not jump from start to finish. Build the chain so someone else can follow your thinking.'),
(32,'English: quotes, inference and explanation','Exam performance','Learners practise quote selection and inference.','Evidence-based interpretation','Choose short quotes; explain what word/phrase suggests.','Quote analysis grid','Thea asks: what does this word suggest?','In English, a quote is not the answer by itself. The mark comes from what you do with it. Choose short quotes you can explain. Then zoom in on a word or phrase. Ask: what does this suggest? What feeling, idea or impression does it create? How does it connect to the question? Today practise one short quote analysis. Do not use huge chunks of text. Pick the sharpest evidence and explain it clearly.'),
(33,'Exam week planning','Exam performance','Learners build a calm final-week plan.','Coverage and confidence','Plan summaries, papers, sleep, light review, no new topics.','Final-week planner','Thea creates final-week countdown.','The final week is not for panic learning. It is for coverage and calm. You should use summaries, corrected past papers and error logs. Do not start a brand-new topic unless a tutor says it is essential. Each day should have a clear job: review summaries, repeat weak questions, read corrected answers, practise timing and sleep properly. Sleep is not wasted time; it helps memory work. A calm plan beats a desperate cram.'),
(34,'Mock exam rehearsal','Exam performance','Learners simulate an exam and review performance.','Performance rehearsal','Sit a timed paper section; review score, timing, stress and errors.','Mock review sheet','Thea compares target vs actual score.','A mock is not just a test; it is a rehearsal. Today you practise the conditions: timer on, phone away, answers hidden, no help. Afterwards, review more than the score. Did you manage time? Did stress change your answers? Did you read command words? Did you show working? Which mistakes were knowledge gaps and which were exam technique? This is how you become exam-ready. We are not only training memory; we are training performance.'),
(35,'Personal revision operating system','Exam performance','Learners combine the whole course into a personal system.','Self-managed learning','Create personal rules, weekly routine, exam countdown and weak-topic list.','My study operating system','Thea stores learner study plan.','You now have a full study system. Today we put it together into your own operating system. Your rules might be: attempt before checking, write answers down, keep an error log, repeat papers three times, explain one answer aloud every session. Your weekly routine tells you what to do during term. Your countdown tells you what to do before exams. Your weak-topic list tells you where to focus. This means you no longer ask, "What should I do?" You know the next move.'),
(36,'Graduation: teach the system','Exam performance','Learners prove mastery by teaching the method to someone else.','Teaching as mastery','Student teaches six moves and demonstrates artefacts.','Study skills certificate checklist','Thea generates final parent report.','The final test of this course is not a quiz. It is whether you can teach the system. Explain the six moves: understand it, shrink it, test it, explain it, fix it, repeat it. Show your annotated page, one-page summary, quiz, error log, paper tracker and exam plan. If you can explain how to study, you own the method. This is bigger than one subject. You can take it into every class, every test and every exam. You have learned how to learn.')
]

# Cover
story.append(Spacer(1, 16*mm))
story.append(Paragraph('ESTIATUITION', ParagraphStyle('BrandTop', fontName='Helvetica-Bold', fontSize=11, leading=14, textColor=BLUE, alignment=1, spaceAfter=12)))
story.append(Paragraph('How To Study & Learn', styles['CoverTitle']))
story.append(Paragraph('36-week teachable course with video scripts, tutor delivery notes, worksheets and product integration', styles['CoverSub']))
P('Built as a year-long Estia Study Skills course for children aged 9-16. The course converts the original module into 36 short weekly lessons, each supported by a 2-4 minute video script, practical activity, tutor prompt, student artefact and Thea/product integration.', 'Callout')
table([
    ['Course length', '36 weeks / 3 terms / 12 weeks per term'],
    ['Lesson rhythm', 'Short video -> tutor/parent practice -> student artefact -> Thea check-in -> parent-visible progress'],
    ['Commercial use', 'Can be bundled into every EstiaTuition subscription, sold as a Study Skills Sprint, or embedded into the Study Hub'],
    ['Core method', 'Understand it -> Shrink it -> Test it -> Explain it -> Fix it -> Repeat it']
], widths=[38*mm,122*mm], header=False)
P('Working draft prepared for EstiaTuition product/course build. This PDF is designed for course planning, video production and tutor delivery.', 'Smallx')
story.append(PageBreak())

H1('The Call')
P('Build this as a year-round Estia Study Skills layer, not only a revision handout. It gives EstiaTuition a scalable, subject-agnostic product that improves retention, parent-visible progress and tutor consistency without needing new content for every subject.')
H2('Course promise')
P('By the end of 36 weeks, a child should know how to study independently each week, prepare for tests without panic, use AI safely as a quiz coach, correct mistakes properly, and walk into exams with a repeatable system.')
H2('The six moves')
table([
    ['Move','Child phrase','Outcome'],
    ['Understand it','Make nothing a mystery','Clear comprehension'],
    ['Shrink it','Turn the topic into one useful page','Organisation and memory hooks'],
    ['Test it','Answer before checking','Retrieval strength'],
    ['Explain it','If I can teach it, I know it','Deep understanding'],
    ['Fix it','Wrong answers are clues','Targeted improvement'],
    ['Repeat it','Practise like the exam','Confidence and performance']
], widths=[30*mm,60*mm,70*mm])

H1('How to use this course')
bullets([
    '<b>As a weekly Study Hub module:</b> one short video and one artefact per week.',
    '<b>As a tutor-supported module:</b> tutors use the weekly prompt inside normal subject lessons.',
    '<b>As a parent-visible retention tool:</b> parents see completed artefacts, confidence movement and exam-readiness progress.',
    '<b>As a Thea diagnostic product:</b> Thea checks study behaviour and recommends the next micro-lesson.'
])
H2('Weekly lesson pattern')
table([
    ['Part','Minutes','What happens'],
    ['Video','2-4','Child watches one simple concept with examples.'],
    ['Practice','10-20','Tutor/parent/child applies it to real school material.'],
    ['Artefact','5-15','Child produces something visible: summary, quiz, error log, paper tracker.'],
    ['Thea check','2-5','Thea asks a diagnostic question or sets the next task.'],
    ['Parent proof','1','Portal records what was created and why it matters.']
], widths=[28*mm,25*mm,107*mm])
story.append(PageBreak())

H1('36-week course map')
for term in ['Foundation','Retrieval','Exam performance']:
    H2(f'Term: {term}')
    rows=[['Week','Lesson','Learning focus','Artefact']]
    for w in weeks:
        if w[2]==term:
            rows.append([str(w[0]), w[1], w[4], w[6]])
    table(rows, widths=[12*mm,45*mm,60*mm,43*mm], small=True)

story.append(PageBreak())
H1('Full weekly lessons and video scripts')
P('Each weekly page includes the educational objective, child-facing video script, practical task, tutor guidance, artefact, and Thea/product integration.')

for idx,w in enumerate(weeks):
    num,title,term,obj,concept,activity,artifact,thea,script = w
    block=[]
    block.append(Paragraph(clean(f'Week {num}: {title}'), styles['H1x']))
    block.append(Paragraph(clean(f'Term: {term}'), styles['Smallx']))
    data=[
        ['Objective', obj],
        ['Core concept', concept],
        ['Practice activity', activity],
        ['Student artefact', artifact],
        ['Thea / product integration', thea]
    ]
    tbl=[]
    for row in data:
        tbl.append([Paragraph(clean(row[0]), styles['Smallx']), Paragraph(clean(row[1]), styles['Smallx'])])
    t=Table(tbl, colWidths=[38*mm,122*mm], hAlign='LEFT')
    t.setStyle(TableStyle([('GRID',(0,0),(-1,-1),0.35,BORDER),('BACKGROUND',(0,0),(0,-1),LIGHT),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),4),('RIGHTPADDING',(0,0),(-1,-1),4),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3)]))
    block.append(t); block.append(Spacer(1,5))
    block.append(Paragraph('Video script', styles['H2x']))
    block.append(Paragraph(clean(script), styles['Script']))
    block.append(Paragraph('Tutor delivery notes', styles['H2x']))
    notes = f"Use the learner's real school material. Do not let the session become advice only: the learner must leave with the artefact listed above. Ask the learner to explain their thinking before you explain it for them. Record one progress signal for the parent portal."
    block.append(Paragraph(clean(notes), styles['Bodyx']))
    block.append(Paragraph('Suggested MCQ check', styles['H2x']))
    mcq = f"Which action best matches this week's skill? A) Reread until it feels familiar. B) {activity}. C) Wait until the night before the test. D) Ask AI to write the answer. Correct answer: B."
    block.append(Paragraph(clean(mcq), styles['Bodyx']))
    story.append(KeepTogether(block))
    if num in [12,24]: story.append(PageBreak())

story.append(PageBreak())
H1('Video production guide')
P('Each video should feel direct, calm and child-friendly. The tone should be encouraging but not babyish. The visual style should show examples of real school materials: a slide with annotations, a one-page summary, a quiz with answers hidden, an error log and a past-paper tracker.')
H2('Recommended video structure')
table([
    ['Segment','Timing','Purpose'],
    ['Hook','0:00-0:20','Name the problem in child language.'],
    ['Teach','0:20-1:40','Explain one study idea clearly.'],
    ['Show','1:40-2:40','Demonstrate on a real example.'],
    ['Do','2:40-3:30','Give the learner a task to complete now.'],
    ['Close','3:30-4:00','Repeat the rule and connect to progress.']
], widths=[30*mm,35*mm,95*mm])
H2('Recurring phrases')
bullets([
    'Read less. Recall more.',
    'Attempt before you check.',
    'If you cannot explain it, you do not know it yet.',
    'Wrong answers are clues.',
    'Your notes are the starting point, not the finish line.',
    'Practise like the exam before the exam.'
])
H2('What every video needs on screen')
bullets([
    'One clear title.',
    'One rule for the week.',
    'One worked example.',
    'One task for the learner.',
    'One parent-visible artefact.'
])

H1('Tutor and parent operating pack')
H2('Tutor weekly checklist')
bullets([
    'Start with a one-minute recap of last week.',
    'Use the student’s real school material.',
    'Make the student attempt before checking.',
    'Ask the student to explain aloud.',
    'Correct mistakes fully, not casually.',
    'Finish by recording the artefact and next action.'
])
H2('Parent weekly message template')
P('This week your child worked on [skill]. The goal was to move from passive revision to active learning. They produced [artefact]. The next step is [next action]. The most important rule to reinforce at home is: [rule].')
H2('Parent portal progress fields')
table([
    ['Field','Example'],
    ['Skill completed','Attempt before checking'],
    ['Artefact created','Marked closed-book quiz'],
    ['Confidence before/after','4/10 -> 6/10'],
    ['Weak area','Explaining why wrong MCQ options are wrong'],
    ['Next action','Retest five weak questions on Thursday']
], widths=[50*mm,110*mm])

H1('Assessment and Thea diagnostic framework')
P('Thea should not only test subject knowledge. It should test study behaviour. The diagnostic can score each learner across six domains and recommend the right week of the course.')
table([
    ['Domain','Diagnostic question','Recommended pathway'],
    ['Understanding','Can the learner explain notes in their own words?','Weeks 3-6'],
    ['Retrieval','Does the learner answer from memory before checking?','Weeks 7, 13-18'],
    ['Explanation','Can the learner explain why answers are right/wrong?','Weeks 8, 20, 31-32'],
    ['Correction','Does the learner use an error log and retest?','Weeks 9, 18, 26'],
    ['Independence','Can the learner run a study block alone?','Weeks 10, 23, 35'],
    ['Exam performance','Can the learner manage timing, mark schemes and papers?','Weeks 25-34']
], widths=[35*mm,70*mm,55*mm], small=True)

H1('Commercial packaging options')
table([
    ['Option','Best use','Commercial logic'],
    ['Bundled onboarding','Every new EstiaTuition student','Raises perceived value and standardises early delivery.'],
    ['36-week Study Skills course','Study Hub subscription layer','Creates year-round content and habit loop.'],
    ['6-week intensive sprint','Exam season or new lead conversion','Fast entry product and clear outcome.'],
    ['Tutor certification module','Internal Estia tutor training','Protects method and consistency if tutors change.']
], widths=[42*mm,55*mm,63*mm], small=True)
P('Recommendation: put the 36-week version into the Study Hub as a weekly habit course, while keeping the 6-week sprint as the sales-friendly entry product.', 'Callout')

H1('Appendix: reusable worksheet list')
bullets([
    'Study habits scorecard', 'Annotation checklist', 'One-page summary template', 'Question ladder builder', 'Written recall sheet', 'Self-marking checklist', 'Correction loop card', 'Mixed quiz planner', 'MCQ explanation grid', 'AI quiz prompt sheet', 'Confidence tracker', '30-minute study block template', 'Past paper tracker', 'Command word card', 'Timing plan', 'Mock exam review sheet', 'Final-week planner', 'Personal study operating system', 'Study skills certificate checklist'
])


def footer(canvas, doc):
    canvas.saveState(); w,h=A4
    canvas.setFillColor(BRAND); canvas.rect(0,h-11*mm,w,11*mm,fill=1,stroke=0)
    canvas.setFillColor(colors.white); canvas.setFont('Helvetica-Bold',7.8)
    canvas.drawString(14*mm,h-7*mm,'EstiaTuition - 36 Week Study Skills Course')
    canvas.setFont('Helvetica',7.8); canvas.drawRightString(w-14*mm,h-7*mm,f'Page {doc.page}')
    canvas.setFillColor(MUTED); canvas.setFont('Helvetica',6.8)
    canvas.drawString(14*mm,7.5*mm,'Working course blueprint with child-facing video scripts and tutor delivery prompts')
    canvas.restoreState()

pdf = SimpleDocTemplate(str(PDF), pagesize=A4, rightMargin=17*mm, leftMargin=17*mm, topMargin=18*mm, bottomMargin=15*mm)
pdf.build(story, onFirstPage=footer, onLaterPages=footer)
MD.write_text('\n'.join(md))
print(PDF)
print(MD)
