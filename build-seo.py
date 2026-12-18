# -*- coding: utf-8 -*-
"""
Shyn: unique Google titles and descriptions for every test page, built from tests.js.
Visible page text is not touched (NUET stays out of it); only <title>, meta description and og: tags.
    python3 build-seo.py      # after adding tests, then stamp-versions.py
"""
import json, re, html
src = open('tests.js', encoding='utf-8').read()
tests = json.loads(src[src.index('['):src.rindex(']') + 1])

def low(s): return s[:1].lower() + s[1:] if s else s

def meta(t):
    n, q, mins, about = t['n'], t['q'], t['min'], t.get('about', '')
    if t['kind'] == 'math':
        name = f"Mock Exam {n}" if t['group'] == 'Original mock exams' else f"Mock Test {n}"
        title = f"NUET Maths {name} (free, timed) — Shyn"
        extra = ''
        ru = 'Бесплатный пробный тест NUET по математике онлайн.'
        subj = 'Mathematics'
    else:
        title = f"NUET Critical Thinking Mock Test {n} (free, timed) — Shyn"
        m = re.match(r'((?:TSA|BMAT|IMAT|Oxford)[^·]*\d{4}[^·]*)', t.get('src', ''))
        extra = f" Questions from {m.group(1).strip()}." if m else ''
        ru = 'Бесплатный пробный тест NUET Critical Thinking онлайн.'
        subj = 'Critical Thinking and Problem Solving'
    about_txt = f", {low(about.split(' · ')[0])}" if about else ''
    desc = f"Free NUET {subj} mock: {q} questions{about_txt}, {mins} minutes, full answer review at the end.{extra} {ru}"
    return title, desc

def put(s, title, desc):
    e = html.escape
    s = re.sub(r'<title>[^<]*</title>', f'<title>{e(title, False)}</title>', s, count=1)
    s = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m.group(1) + e(desc) + m.group(2), s, count=1)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*(")', lambda m: m.group(1) + e(title.replace(' — Shyn', '')) + m.group(2), s, count=1)
    s = re.sub(r'(<meta property="og:description" content=")[^"]*(")', lambda m: m.group(1) + e(desc) + m.group(2), s, count=1)
    return s

done = 0
for t in tests:
    f = t['id'] + '.html'
    try: s = open(f, encoding='utf-8').read()
    except FileNotFoundError: continue
    title, desc = meta(t)
    s2 = put(s, title, desc)
    if s2 != s: open(f, 'w', encoding='utf-8').write(s2); done += 1

NM = sum(t['kind'] == 'math' for t in tests); NC = sum(t['kind'] == 'ct' for t in tests)
EXTRA = {
  'diagnostic-math.html': ('NUET Maths diagnostic test — 10 questions, free — Shyn',
     'A free 10-question NUET Mathematics diagnostic: find your weak topics in 10 minutes, with answers. Бесплатная диагностика NUET по математике.'),
  'diagnostic-crit.html': ('NUET Critical Thinking diagnostic — 10 questions, free — Shyn',
     'A free 10-question NUET Critical Thinking diagnostic: assumptions, conclusions, flaws, weaken and strengthen, with answers. Бесплатная диагностика NUET Critical Thinking.'),
  'math.html': (f'NUET Maths mock tests — {NM} free timed tests — Shyn',
     f'Free NUET Mathematics mock tests: {NM} timed 30-question tests with answer review. Бесплатные пробные тесты NUET по математике.'),
  'crit.html': (f'NUET Critical Thinking mock tests — {NC} free timed tests — Shyn',
     'Free NUET Critical Thinking and Problem Solving mocks from TSA, BMAT and IMAT past papers, with answer review. Бесплатные пробные тесты NUET Critical Thinking.'),
}
for f, (title, desc) in EXTRA.items():
    s = open(f, encoding='utf-8').read(); s2 = put(s, title, desc)
    if s2 != s: open(f, 'w', encoding='utf-8').write(s2); done += 1
print('updated', done, 'pages')

# home page meta: total number of tests
s = open('index.html', encoding='utf-8').read()
s2 = re.sub(r'\b\d{3} timed (?=Mathematics|tests)', f'{NM + NC} timed ', s)
if s2 != s: open('index.html', 'w', encoding='utf-8').write(s2); print('index count ->', NM + NC)
