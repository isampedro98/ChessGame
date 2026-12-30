"""Smoke check for a GitHub Pages-style static export; no deployed credentials needed.

GITHUB_REPOSITORY=isampedro98/ChessGame npm run build
CHESS_BROWSER_EXECUTABLE=/path/to/chromium python scripts/release_smoke.py
"""
import functools
import http.server
import json
import os
import pathlib
import tempfile
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / 'package.json').read_text())['version']

def main():
    with tempfile.TemporaryDirectory() as directory:
        pathlib.Path(directory, 'ChessGame').symlink_to(ROOT / 'out', target_is_directory=True)
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=directory))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv('CHESS_BROWSER_EXECUTABLE') or None, args=['--no-sandbox'])
                page = browser.new_page(viewport={'width': 390, 'height': 844})
                page.set_default_timeout(15000)
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(f'http://127.0.0.1:{server.server_port}/ChessGame/')
                expect(page.get_by_text('v' + VERSION, exact=True)).to_be_visible()
                page.get_by_role('button', name='Import', exact=True).click()
                page.locator('#fen-input').fill('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1')
                page.get_by_role('button', name='Load position').click()
                expect(page.get_by_text('Invalid FEN: side not to move is in check')).to_be_visible()
                page.locator('#fen-input').fill('7k/8/5KQ1/8/8/8/8/8 w - - 0 1')
                page.get_by_role('button', name='Load position').click()
                coach = page.get_by_role('region', name='Move coach')
                coach.get_by_role('button', name='Request a hint').click()
                expect(coach.get_by_text('Look for an immediate checkmate.')).to_be_visible()
                coach.get_by_role('button', name='Reveal piece').click()
                coach.get_by_role('button', name='Reveal move and reasoning').click()
                expect(coach.get_by_text('g6 → g7', exact=True)).to_be_visible()
                board = page.locator('.cg-board')
                board.locator('[data-square=g6]').click()
                board.locator('[data-square=g7]').click()
                expect(coach).to_have_count(0)
                page.get_by_role('button', name='Keep viewing').click()
                page.get_by_role('tab', name='Analysis').click()
                page.get_by_role('button', name='Analyze game').click()
                expect(page.get_by_role('button', name='Export analysis JSON')).to_be_visible()
                page.get_by_role('button', name='Español').click()
                expect(page.get_by_role('heading', name='Análisis de partida')).to_be_visible()
                assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
                assert not errors, errors
                browser.close()
                print(f'PASS: v{VERSION}, /ChessGame/ base path, invalid FEN, legal coach, game result, analysis worker, Spanish, mobile width.')
        finally:
            server.shutdown()

if __name__ == '__main__':
    main()
