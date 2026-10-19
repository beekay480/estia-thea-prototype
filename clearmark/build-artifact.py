"""Bundle ClearMark into one self-contained HTML page (no module loading needed).

Usage: python3 build-artifact.py OUT.html
Each ES module is wrapped in a function that returns its exports, in dependency order.
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).parent
MODULES = [('D', 'data.js'), ('E', 'engine.js'), ('S', 'store.js'), (None, 'app.js')]
ALIAS = {'./data.js': 'D', './engine.js': 'E', './store.js': 'S'}

def wrap(name, src):
    exports = re.findall(r'^export (?:async function|function|const|let|class) (\w+)', src, re.M)
    def imp(m):
        names, path = m.group(1).strip(), m.group(2)
        ns = ALIAS[path]
        if names.startswith('* as '):
            alias = names[5:].strip()
            return '' if alias == ns else f'const {alias} = {ns};'
        return f'const {names} = {ns};'
    src = re.sub(r'^import\s+([\s\S]*?)\s+from\s+\'([^\']+)\';', imp, src, flags=re.M)
    src = re.sub(r'^export (async function|function|const|let|class) ', r'\1 ', src, flags=re.M)
    assert 'export ' not in re.sub(r'//.*', '', src).replace('exports', ''), f'unhandled export in {name}'
    if name is None:
        return f'(() => {{\n{src}\n}})();'
    return f'const {name} = (() => {{\n{src}\nreturn {{ {", ".join(exports)} }};\n}})();'

js = '\n'.join(wrap(n, (ROOT / 'js' / f).read_text()) for n, f in MODULES)
css = (ROOT / 'styles.css').read_text()
html = (ROOT / 'index.html').read_text()
body = html[html.index('<body>') + 6: html.index('<script type="module"')]
fonts = re.search(r'<link rel="stylesheet" href="(https://fonts[^"]+)"', html).group(1)
page = f'''<title>ClearMark</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="ClearMark finds trademarks that could be a problem: brand-name screening with the evidence attached.">
<link rel="stylesheet" href="{fonts}">
<style>
{css}
</style>
{body.strip()}
<script>
{js}
</script>
'''
pathlib.Path(sys.argv[1]).write_text(page)
print(f'wrote {sys.argv[1]} ({len(page) // 1024} KB)')
