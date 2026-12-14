"""Build portable HTML and an optional Windows launcher. No local HTTP server."""
import argparse
import base64
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--audio', type=Path, help='Include a full set of 37 locally supplied M4A files')
parser.add_argument('--esbuild', default=shutil.which('esbuild'))
parser.add_argument('--out', type=Path, default=root / 'dist')
parser.add_argument('--html-only', action='store_true')
args = parser.parse_args()
if not args.esbuild:
    parser.error('Set --esbuild to the esbuild binary')
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=True)
flavor = 'Personal' if args.audio else 'Subtitles'
name = 'MetroFS-' + flavor
html = out / (name + '.html')

def read(rel):
    return (root / rel).read_text(encoding='utf8')

def encode(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')

def to_js(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')

stations = json.loads(read('stations.json'))
tracks = {}
if args.audio:
    for i in range(1, len(stations) + 1):
        path = args.audio / f'{i:02d}.m4a'
        if not path.is_file() or path.stat().st_size == 0:
            parser.error('Missing track ' + str(path))
        tracks[i] = encode(path)

bundle = subprocess.check_output([
    args.esbuild, 'js/app.js', '--bundle', '--alias:three=./lib/three.module.min.js',
    '--global-name=MetroFS', '--format=iife', '--target=es2020', '--minify',
    '--legal-comments=inline', '--charset=utf8'
], cwd=root).decode('utf8').replace('</script', '<\\/script')
page = read('index.html')
page = page[:page.index('<script type="importmap">')] + page[page.index('<style>'):]
page = page.replace('var(--preview, none)', 'url(data:image/webp;base64,' + encode(root / 'preview.webp') + ')')
page = page.replace('进入前需要下载资源', '离线资源已就绪').replace('— MB', '含 37 段报站' if tracks else '字幕与列车音效')
page = page.replace('同意并开始下载', '进入顺德学院站 →')
page = page.replace('建议佩戴耳机 · 手机版横屏体验更佳', '无需联网 · 点击进入后将播放声音')
page = page[:page.index('        <div class="prog"')] + page[page.index('        <button class="btn" id="dlBtn"'):]
licenses = read('LICENSE') + '\nThree.js r170\n' + read('lib/three.LICENSE.txt')
script = page.index('<script>')
page = (page[:script] + '<!--\n' + licenses + '\n-->\n<script>\n' + bundle + '\n</script>\n'
        + page[script:page.index('  var manifest =')] + '  var appMod = MetroFS, reloadModules = false, previewTask = null;\n'
        + '  var assets = {stations:' + to_js(stations) + ', audio:{}};\n'
        + '  var tracks = ' + to_js(tracks) + ';\n' + """
  // Decode only the current and upcoming tracks on demand.
  Object.keys(tracks).forEach(function(n) {
    Object.defineProperty(assets.audio, n, {get: function() {
      var raw = atob(tracks[n]), bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      return bytes.buffer;
    }});
  });
""" + page[page.index('  // 人流选项'):page.index('  // 在线资源管理')] + """
  function sync() { $('dlBtn').disabled = !agree.checked; }
  agree.addEventListener('change', sync);
  sync();
  $('dlBtn').addEventListener('click', function() {
    if (reloadModules) return location.reload();
    if (agree.checked) enter();
  });
""" + page[page.index('  function enter()'):])
html.write_bytes(page.encode('utf8'))
artifacts = [html]
if not args.html_only:
    csc = Path(os.environ['WINDIR']) / 'Microsoft.NET/Framework/v4.0.30319/csc.exe'
    exe = out / (name + '.exe')
    with tempfile.TemporaryDirectory() as tmp:
        data = Path(tmp) / 'ride.gz'
        data.write_bytes(gzip.compress(html.read_bytes(), compresslevel=7, mtime=0))
        subprocess.run([str(csc), '/nologo', '/target:winexe', '/platform:anycpu', '/optimize+',
                        '/r:System.Windows.Forms.dll', '/resource:' + str(data) + ',ride.gz',
                        '/out:' + str(exe), str(root / 'desktop/Launcher.cs')], check=True)
    artifacts.append(exe)
for file in artifacts:
    print(hashlib.sha256(file.read_bytes()).hexdigest(), file.name, file.stat().st_size)
