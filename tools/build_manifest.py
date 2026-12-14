"""Generate the complete, versioned resource list. Run before publishing."""
import argparse
import hashlib
import re
import json
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--cdn', default='', help='HTTPS prefix mirroring the site directory')
parser.add_argument('--github', default='', help='Enable the quota gate with a GitHub releases URL')
parser.add_argument('--subtitles-only', action='store_true', help='Use subtitles and synthesized sounds without recorded speech')
args = parser.parse_args()
if args.github and not re.fullmatch(r'https://github\.com/[\w-]+/[\w.-]+/releases/?', args.github):
    parser.error('Expected https://github.com/OWNER/REPO/releases')
if args.cdn:
    url = urlsplit(args.cdn)
    if url.scheme != 'https' or not url.hostname or url.query or url.fragment or url.username or url.password:
        parser.error('Use an HTTPS base URL without credentials, query or fragment')


def resource(path, kind, **extra):
    data = (root / path).read_bytes()
    if not data:
        raise ValueError(f'Empty file: {path}')
    return dict(path=path, size=len(data), kind=kind,
                sha256=hashlib.sha256(data).hexdigest(), **extra)


stations = json.loads((root / 'stations.json').read_text(encoding='utf8'))
files = [resource('lib/three.module.min.js', 'js')]
files.extend(resource(f'js/{p.name}', 'js') for p in sorted((root / 'js').glob('*.js')))
files.append(resource('stations.json', 'data'))
for i, st in enumerate(stations, 1):
    if st['n'] != i:
        raise ValueError(f'Unexpected station number at {i}')
    if not args.subtitles_only:
        files.append(resource(f'audio/{i:02}.m4a', 'audio', n=i))

minutes = round(sum(3 + s['dur'] + 5 + 16 for s in stations[1:]) / 60)
manifest = dict(files=files, minutes=minutes, preview=resource('preview.webp', 'preview'),
                cdn=args.cdn.rstrip('/') + '/' if args.cdn else '')
if args.github:
    manifest['github'] = args.github
if args.subtitles_only:
    manifest['subtitlesOnly'] = True
(root / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf8')
print(len(files), 'files', round(sum(f['size'] for f in files) / 1048576, 2), 'MB', minutes, 'min')
