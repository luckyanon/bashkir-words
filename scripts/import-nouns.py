"""Import playable nouns and their source metadata from a dictionary archive."""
import json
import sys
import zipfile
from pathlib import Path, PureWindowsPath

from dictionary_policy import apply_policy

root = Path(__file__).resolve().parents[1] / 'public'


def write_json(filename, value, *, indent=None, newline='\n'):
    text = json.dumps(value, ensure_ascii=False, indent=indent)
    (root / 'data' / filename).write_text(text + '\n', encoding='utf-8', newline=newline)


with zipfile.ZipFile(sys.argv[1]) as archive:
    raw = json.loads(archive.read('data/game-lexicon.nouns.json'))
    full = json.loads(archive.read('data/nouns.full.json'))
    sources = json.loads(archive.read('sources.json'))
    attribution = archive.read('ATTRIBUTION.md').decode('utf-8')

apply_policy(raw, full)
if sources.get('sourceDataset'):
    sources['sourceDataset'] = PureWindowsPath(sources['sourceDataset']).name
write_json('game-lexicon.nouns.json', raw)
write_json('nouns.full.json', full, indent=2, newline='\r\n')
write_json('nouns-sources.json', sources, indent=2)
attribution = attribution.replace('\r\r\n', '\n').replace('\r\n', '\n')
(root / 'ATTRIBUTION.md').write_text(attribution, encoding='utf-8', newline='\n')
print(json.dumps({'words': raw['wordCount'], 'targets': raw['targetWordCount'], 'maxLength': raw['maxLength']}))

