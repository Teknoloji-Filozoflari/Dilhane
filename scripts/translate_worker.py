import json
import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
argos = Path(os.environ.get('ENGLISH_DESK_ARGOS_DIR') or root / '.runtime' / 'argos')
os.environ['ARGOS_PACKAGES_DIR'] = str(argos / 'packages')
os.environ['XDG_DATA_HOME'] = str(argos / 'data')
os.environ['XDG_CACHE_HOME'] = str(argos / 'cache')
os.environ['XDG_CONFIG_HOME'] = str(argos / 'config')
os.environ['ARGOS_DEVICE_TYPE'] = 'cpu'
os.environ['ARGOS_INTER_THREADS'] = '1'
os.environ['ARGOS_INTRA_THREADS'] = '4'
protocol = sys.stdout
sys.stdout = sys.stderr
import argostranslate.package
import argostranslate.translate
import spacy

if len(sys.argv) > 1 and sys.argv[1] == '--install':
    argostranslate.package.install_from_path(Path(sys.argv[2]))
    print('Model installed.', file=protocol)
    raise SystemExit(0)

checking = len(sys.argv) > 1 and sys.argv[1] == '--check'
if checking:
    import io
    import socket
    def no_network(*args, **kwargs):
        raise RuntimeError('Çevrimdışı çeviri kontrolünde ağ isteği engellendi.')
    socket.socket.connect = no_network
    language = sys.argv[2] if len(sys.argv) > 2 else 'en'
    sample = {'de': 'Das Zimmer war ruhig und warm.'}.get(language, 'The room was quiet and warm.')
    sys.stdin = io.StringIO(json.dumps({'id': 0, 'from': language, 'texts': [sample]}) + '\n')

class OfflineSentencizer:
    # spaCy's tokenizer rules and punctuation boundaries require no downloaded
    # statistical model. The old tokenizer bundled with en-tr 1.5 is incompatible
    # with modern Stanza; keep Argos's translation model and replace only SBD.
    def __init__(self, language):
        self.nlp = spacy.blank(language)
        self.nlp.add_pipe('sentencizer')

    def split_sentences(self, text):
        return [sentence.text for sentence in self.nlp(text).sents if sentence.text.strip()]

# The models each language passes through on its way to Turkish. Argos has none
# from German to Turkish.
ROUTES = {'en': [('en', 'tr')], 'de': [('de', 'en'), ('en', 'tr')]}
MISSING = {
    ('en', 'tr'): 'İngilizce-Türkçe modeli eksik. Uygulamadaki Türkçe çeviriyi kur bağlantısıyla kurulumu tamamla.',
    ('de', 'en'): 'Almanca çeviri modeli eksik. Almanca açıkken Türkçe çeviriyi kur bağlantısıyla kurulumu tamamla.',
}
models = {}

def model(route):
    if route not in models:
        installed = argostranslate.package.get_installed_packages()
        package = next((p for p in installed if (p.from_code, p.to_code) == route), None)
        if package is None:
            raise RuntimeError(MISSING[route])
        models[route] = argostranslate.translate.PackageTranslation(None, None, package)
        models[route].sentencizer = OfflineSentencizer(route[0])
    return models[route]

for line in sys.stdin:
    request = {}
    try:
        request = json.loads(line)
        translators = [model(route) for route in ROUTES[request.get('from', 'en')]]
        translated = []
        for text in request['texts']:
            for translator in translators:
                text = translator.translate(text) if text else ''
            translated.append(text)
        result = {'id': request['id'], 'translations': translated}
    except Exception as error:
        result = {'id': request.get('id'), 'error': str(error)}
    print(json.dumps(result, ensure_ascii=False), file=protocol, flush=True)
    if checking and 'error' in result:
        raise SystemExit(1)
