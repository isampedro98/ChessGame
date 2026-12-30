"""Opt-in Chromium smoke for the pre-move coach, using a static export."""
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
            page = browser.new_page(viewport={'width': 390, 'height': 844})
            page.set_default_timeout(10000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            coach = page.get_by_role('region', name='Move coach')
            board = page.locator('.cg-board')
            def move(origin, destination):
                board.locator(f'[data-square={origin}]').click()
                board.locator(f'[data-square={destination}]').click()
            def request():
                coach.get_by_role('button', name='Request a hint').click()
            def load(fen):
                page.get_by_role('tab', name='Game', exact=True).click()
                page.get_by_role('button', name='Import', exact=True).click()
                page.locator('#fen-input').fill(fen)
                page.get_by_role('button', name='Load position').click()

            expect(coach.get_by_role('button', name='Request a hint')).to_be_enabled()
            expect(coach.get_by_role('button', name='Reveal piece')).to_have_count(0)
            request()
            expect(coach.get_by_role('button', name='Reveal piece')).to_be_visible()
            coach.get_by_role('button', name='Hide hints').click()
            # Start and invalidate a request immediately; no late hint from the old position.
            request()
            move('e2','e4')
            expect(coach.get_by_role('button', name='Request a hint')).to_be_enabled()
            page.wait_for_timeout(1400)
            expect(coach.get_by_role('button', name='Reveal piece')).to_have_count(0)
            load('7k/8/5KQ1/8/8/8/8/8 w - - 0 1')
            request()
            expect(coach.get_by_text('Look for an immediate checkmate.')).to_be_visible()
            expect(coach.get_by_text('g6 → g7')).to_have_count(0)
            coach.get_by_role('button', name='Reveal piece').click()
            expect(coach.get_by_text('Consider the Queen on g6.', exact=False)).to_be_visible()
            expect(coach.get_by_text('g6 → g7')).to_have_count(0)
            coach.get_by_role('button', name='Reveal move and reasoning').click()
            expect(coach.get_by_text('g6 → g7', exact=True)).to_be_visible()
            coach.get_by_role('button', name='Show alternatives').click()
            expect(coach.get_by_role('listitem')).to_have_count(3)
            page.get_by_role('button', name='3D', exact=True).click()
            expect(coach.get_by_role('listitem')).to_have_count(3)
            page.get_by_role('button', name='2D', exact=True).click()
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            page.get_by_role('button', name='Español').click()
            expect(page.get_by_role('heading', name='Entrenador de jugadas')).to_be_visible()
            page.get_by_role('button', name='English').click()
            coach.get_by_role('button', name='Hide hints').click()
            expect(coach.get_by_text('g6 → g7', exact=True)).to_have_count(0)
            request()
            expect(coach.get_by_role('button', name='Reveal piece')).to_be_visible()
            move('g6','g7')
            expect(coach).to_have_count(0)
            assert not errors, errors
            browser.close()
            print('PASS: opt-in, progress, legal mate hint, alternatives, stale result, hide, mobile width, 2D/3D panel continuity, Spanish, terminal state.')
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
