"""The trams' part of tram-art.js, from the model's sprites (vehicle-models-draft/tram, cars_make_all.sh tramGreen tramHss
tramLan tramNightday): each livery the four ways it can run on the screen (se, sw: its front; ne, nw: its back), the pixel
where the footprint's middle sits on the ground, its lamps, and the scale that draws it at the game's size (TILE_WIDTH 100) -
as many px a metre as the buses'. The stops' entries are kept as they are.

    python3 scripts/write-tram-vehicle-art.py"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INFO, ART_JS = ROOT / 'vehicle-models-draft/tram/out/sprites', ROOT / 'tram-art.js'
LIVERIES, CANVAS = ('green', 'hss', 'lan', 'nightday'), 256
HEAD = """// The trams by scripts/write-tram-vehicle-art.py from the model (vehicle-models-draft/tram): each livery the four ways it runs on
// the screen (se, sw: its front seen; ne, nw: its back), the pixel where the footprint's middle sits on the ground, its lamps, and
// the scale that draws it at the game's size (TILE_WIDTH 100). The stops by scripts/prepare-tram-assets.py.
"""


def read_art():
    text = ART_JS.read_text(encoding='utf-8'); a = text.index('Object.freeze(') + 14
    return json.loads(text[a:text.index(');\n', a)])


def write_art(art):
    ART_JS.write_text(HEAD + f'const TRAM_ART = Object.freeze({json.dumps(art, indent=2)});\n\n'
                      "if (typeof module !== 'undefined' && module.exports) module.exports = { TRAM_ART };\n", encoding='utf-8')


def main():
    art = {}
    for livery in LIVERIES:
        base = f'tram_{livery}_'; info, lamps = [json.loads((INFO / f'{base}-{n}.json').read_text()) for n in ('sprites', 'lamps')]
        px = lambda v, k: [round(lamps[v][k][0] / info['scale'] + CANVAS / 2, 1), round(lamps[v][k][1] / info['scale'] + CANVAS * info['originY'], 1)]
        for v in ('se', 'sw', 'ne', 'nw'):
            art[f'{livery}_{v}'] = {'path': f'Models/tramways/{base}{v.upper()}.png', 'key': f'{base}{v}', 'anchor': info['views'][v]['foot'], 'size': [CANVAS, CANVAS],
                                    **({'head': px(v, 'headL')} if v[0] == 's' else {'tails': [px(v, 'tailL'), px(v, 'tailR')]}), 'scale': info['scale']}
    write_art({**art, **{k: v for k, v in read_art().items() if k.startswith('stop_')}})


if __name__ == '__main__':
    main()
