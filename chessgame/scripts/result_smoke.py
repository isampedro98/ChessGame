"""Regression for the shared result presentation, served from the static export."""
import functools
import http.server
import os
import pathlib
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1] / 'out'

def main():
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            executable = os.getenv('CHESS_BROWSER_EXECUTABLE')
            browser = p.chromium.launch(
                **({'executable_path': executable} if executable else {}),
                args=['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
                      '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1240, 'height': 900})
            page.set_default_timeout(20000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            panel = page.get_by_test_id('game-result-panel')
            board = page.locator('.cg-board')
            def load_fen(fen):
                page.get_by_role('button', name='Import', exact=True).click()
                page.locator('#fen-input').fill(fen)
                page.get_by_role('button', name='Load position').click()
            def stats_count():
                return page.evaluate("JSON.parse(localStorage.getItem('chess.stats') || '{\"games\":[]}').games.length")
            def assert_contained():
                scene = page.locator('.cg-scene-stage').bounding_box()
                card = panel.bounding_box()
                assert scene and card
                assert card['x'] >= scene['x'] and card['y'] >= scene['y']
                assert card['x'] + card['width'] <= scene['x'] + scene['width'] + 1
                assert card['y'] + card['height'] <= scene['y'] + scene['height'] + 1

            # Finish a local game via actual legal move and verify one recorded result.
            load_fen('7k/8/5KQ1/8/8/8/8/8 w - - 0 1')
            count = stats_count()
            board.locator('[data-square=g6]').click()
            board.locator('[data-square=g7]').click()
            expect(panel.get_by_role('heading', name='Whites won')).to_be_visible()
            expect(panel.get_by_text('Checkmate', exact=False)).to_be_visible()
            expect(panel.get_by_role('button', name='Rematch', exact=True)).to_be_visible()
            assert stats_count() == count + 1
            # One result survives view changes. The card is a DOM overlay above WebGL.
            page.get_by_role('button', name='3D', exact=True).click()
            expect(page.locator('.cg-scene-stage canvas')).to_be_visible(timeout=60000)
            expect(page.locator('.cg-scene-result').get_by_test_id('game-result-panel')).to_be_visible()
            expect(panel).to_have_count(1)
            assert_contained()
            page.set_viewport_size({'width': 390, 'height': 844})
            assert_contained()
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            panel.get_by_role('button', name='Keep viewing').click()
            expect(panel).to_have_count(0)
            expect(page.locator('#board-heading')).to_be_focused()
            expect(page.get_by_role('button', name='Undo')).to_be_disabled()
            page.get_by_role('button', name='2D', exact=True).click()
            expect(panel).to_have_count(0)
            expect(board.locator('[data-square=g7] .cg-piece')).to_have_attribute('data-piece','QUEEN')
            assert stats_count() == count + 1
            # Reopening does not record another game. Locale changes are reflected in the card.
            page.get_by_role('button', name='Show result').click()
            expect(panel).to_be_visible()
            page.get_by_role('button', name='Español').click()
            expect(panel.get_by_role('heading', name='Ganaron las Blancas')).to_be_visible()
            expect(panel.get_by_role('button', name='Seguir viendo')).to_be_visible()
            page.get_by_role('button', name='English').click()
            panel.get_by_role('button', name='Rematch', exact=True).click()
            expect(panel).to_have_count(0)
            expect(board.locator('.cg-piece')).to_have_count(32)
            assert stats_count() == count + 1
            # A terminal draw imported from a legal stalemate.
            load_fen('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1')
            expect(panel.get_by_role('heading', name='Draw')).to_be_visible()
            assert stats_count() == count + 2
            panel.get_by_role('button', name='New Game').click()
            expect(panel).to_have_count(0)
            expect(board.locator('.cg-piece')).to_have_count(32)
            assert stats_count() == count + 2
            assert not errors, errors
            browser.close()
            print('PASS: result card, 3D overlay, responsive fit, dismissal/reopen, localization, rematch/new game and idempotent stats.')
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
