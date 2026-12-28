"""Worker, two-sided analysis, export, cancellation and local archive smoke."""
import functools
import http.server
import os
import pathlib
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1] / 'out'

def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.getenv('CHESS_BROWSER_EXECUTABLE') or None, args=['--no-sandbox'])
            page = browser.new_page(viewport={'width': 390, 'height': 844}, accept_downloads=True)
            page.set_default_timeout(20000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            board = page.locator('.cg-board')
            def move(origin, destination):
                board.locator(f'[data-square={origin}]').click()
                board.locator(f'[data-square={destination}]').click()
            move('e2', 'e4')
            move('e7', 'e5')
            page.get_by_role('tab', name='Analysis').click()
            panel = page.get_by_role('tabpanel', name='Analysis')
            panel.get_by_role('button', name='Analyze game').click()
            expect(panel.get_by_role('button', name='Export analysis JSON')).to_be_visible()
            expect(panel.get_by_text('1/1 moves scored')).to_have_count(2)
            expect(panel.get_by_role('img', name='Evaluation by half-move')).to_be_visible()
            panel.get_by_label('Filter by side').select_option('BLACK')
            expect(panel.get_by_role('row')).to_have_count(2)
            with page.expect_download() as download:
                panel.get_by_role('button', name='Export analysis JSON').click()
            assert download.value.suggested_filename == 'chess-analysis-v1.json'
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            move('g1', 'f3')
            expect(panel.get_by_role('button', name='Export analysis JSON')).to_have_count(0)
            panel.get_by_role('button', name='Analyze game').click()
            panel.get_by_role('button', name='Cancel').click()
            expect(panel.get_by_role('button', name='Analyze game')).to_be_enabled()
            page.get_by_role('tab', name='Game', exact=True).click()
            page.get_by_role('button', name='Import', exact=True).click()
            page.locator('#fen-input').fill('7k/8/5KQ1/8/8/8/8/8 w - - 0 1')
            page.get_by_role('button', name='Load position').click()
            move('g6', 'g7')
            page.get_by_role('button', name='Keep viewing').click()
            page.get_by_role('tab', name='Analysis').click()
            panel.get_by_role('button', name='Analyze game').click()
            expect(panel.get_by_role('button', name='Export analysis JSON')).to_be_visible()
            assert page.evaluate("JSON.parse(localStorage.getItem('chess.analysis.v1')).records.length") == 1
            page.get_by_role('button', name='Español').click()
            expect(page.get_by_role('heading', name='Análisis de partida')).to_be_visible()
            page.reload()
            page.get_by_role('tab', name='Analysis').click()
            expect(page.get_by_role('table')).to_be_visible()
            assert not errors, errors
            browser.close()
            print('PASS: analysis worker, both colors, filtering, export, stale report, cancellation, mobile, Spanish, archive reload.')
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
