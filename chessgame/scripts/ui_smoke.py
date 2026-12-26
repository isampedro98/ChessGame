"""Optional automated UI regression against the static export (Chromium).
Install Playwright in a separate test environment; see components/README.md.
"""
import functools
import http.server
import os
import pathlib
import threading

from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[1] / 'out'
if not (ROOT / 'index.html').is_file():
    raise SystemExit('Run npm run build without GITHUB_REPOSITORY first.')

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0),
        functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            executable = os.getenv('CHESS_BROWSER_EXECUTABLE')
            browser = p.chromium.launch(**({'executable_path': executable} if executable else {}), args=['--no-sandbox'])
            page = browser.new_page(viewport={'width': 1440, 'height': 900})
            page.set_default_timeout(8000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.add_init_script("""window.__soundStarts = 0;
                window.__pieceAnimations = 0;
                const animate = Element.prototype.animate;
                Element.prototype.animate = function(...args) {
                  if (this.classList.contains('cg-piece')) window.__pieceAnimations++;
                  return animate.apply(this,args);
                };
                const original = AudioBufferSourceNode.prototype.start;
                AudioBufferSourceNode.prototype.start = function(...args) {
                  window.__soundStarts++; return original.apply(this,args);
                };""")
            page.goto(url)
            board = page.locator('.cg-board')
            square = lambda name: board.locator(f'[data-square={name}]')
            piece = lambda name: square(name).locator('.cg-piece')
            def center(name):
                box = square(name).bounding_box()
                assert box
                return box['x'] + box['width']/2, box['y'] + box['height']/2
            def drag(origin, destination=None, cancel=False):
                x,y = center(origin)
                page.mouse.move(x,y)
                page.mouse.down()
                end = center(destination) if destination else (5,5)
                page.mouse.move(*end,steps=8)
                expect(page.locator('.cg-drag-preview')).to_be_visible()
                if cancel:
                    page.keyboard.press('Escape')
                page.mouse.up()
                expect(page.locator('.cg-drag-preview')).to_have_count(0)
            def load_fen(fen):
                page.get_by_role('button', name='Import', exact=True).click()
                page.locator('#fen-input').fill(fen)
                page.get_by_role('button', name='Load position').click()
            def new_game():
                page.get_by_role('button', name='New Game').click()
            expect(board.locator('button')).to_have_count(64)
            expect(board.locator('.cg-piece')).to_have_count(32)
            assert len(set(board.locator('.cg-piece').evaluate_all('(els)=>els.map(e=>e.dataset.team+e.dataset.piece)'))) == 12
            # Legal, illegal and cancelled drops; clicks and keyboard still work.
            drag('e2','e5')
            expect(piece('e2')).to_have_count(1)
            drag('e2')
            expect(piece('e2')).to_have_count(1)
            drag('e2',cancel=True)
            expect(piece('e2')).to_have_count(1)
            square('d2').click()
            drag('e2','e4')
            expect(piece('e4')).to_have_attribute('data-piece','PAWN')
            expect(piece('e2')).to_have_count(0)
            expect(square('e2')).to_have_attribute('data-last','true')
            square('e7').click()
            expect(square('e5')).to_have_attribute('data-target','true')
            square('e5').click()
            expect(piece('e5')).to_have_count(1)
            page.get_by_role('button',name='Undo').click()
            expect(piece('e7')).to_have_count(1)
            page.get_by_role('button',name='Flip board').click()
            expect(board.locator('button').first).to_have_attribute('data-square','h1')
            drag('e7','e5')
            expect(piece('e5')).to_have_count(1)
            square('g1').focus()
            page.keyboard.press('Enter')
            expect(square('f3')).to_have_attribute('data-target','true')
            square('f3').focus(); page.keyboard.press('Enter')
            expect(piece('f3')).to_have_attribute('data-piece','KNIGHT')
            # Settings, persistent palette, slow/off and audio via genuine user gesture.
            page.get_by_role('button',name='Settings').click()
            dialog = page.get_by_role('dialog')
            dialog.get_by_role('button',name='Porcelain').click()
            dialog.get_by_label('Board theme').select_option('wood')
            dialog.get_by_label('2D animation speed').select_option('slow')
            dialog.get_by_label('Game sound effects').check()
            dialog.get_by_label('Volume').fill('70')
            dialog.get_by_role('button',name='Close').click()
            expect(board).to_have_attribute('data-theme','wood')
            expect(piece('e1')).to_have_attribute('data-piece-style','porcelain')
            page.reload()
            expect(board).to_have_attribute('data-theme','wood')
            expect(piece('e1')).to_have_attribute('data-piece-style','porcelain')
            square('e2').click(); square('e4').click()
            expect(piece('e4')).to_have_count(1)
            page.wait_for_function('window.__soundStarts > 0', timeout=8000)
            assert page.evaluate('window.__pieceAnimations') > 0
            # Capture and en passant/castle/promotion through the same drag path.
            load_fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
            drag('e1','g1')
            expect(piece('g1')).to_have_attribute('data-piece','KING')
            expect(piece('f1')).to_have_attribute('data-piece','ROOK')
            load_fen('7k/8/8/3pP3/8/8/8/7K w - d6 0 1')
            drag('e5','d6')
            expect(piece('d6')).to_have_attribute('data-piece','PAWN')
            expect(piece('d5')).to_have_count(0)
            load_fen('7k/P7/8/8/8/8/8/7K w - - 0 1')
            drag('a7','a8')
            dialog = page.get_by_role('dialog')
            expect(dialog.locator('svg[data-team=WHITE]')).to_have_count(4)
            dialog.get_by_role('button',name='Cancel').click()
            expect(piece('a7')).to_have_count(1)
            drag('a7','a8')
            page.get_by_role('dialog').get_by_role('button',name='Queen').click()
            expect(piece('a8')).to_have_attribute('data-piece','QUEEN')
            page.emulate_media(reduced_motion='reduce')
            new_game()
            before=page.evaluate('window.__pieceAnimations')
            square('e2').click(); square('e4').click()
            expect(piece('e4')).to_have_count(1)
            assert piece('e4').evaluate('e=>e.getAnimations().length') == 0
            assert page.evaluate('window.__pieceAnimations') == before
            page.get_by_role('button',name='Settings').click()
            dialog=page.get_by_role('dialog')
            dialog.get_by_label('Game sound effects').uncheck()
            dialog.get_by_label('2D animation speed').select_option('off')
            dialog.get_by_role('button',name='Close').click()
            starts=page.evaluate('window.__soundStarts')
            square('e7').click(); square('e5').click()
            expect(piece('e5')).to_have_count(1)
            assert page.evaluate('window.__soundStarts') == starts
            # Bot plays White when human chooses Black; normal turn guards apply.
            new_game()
            page.get_by_label('Play as').select_option('BLACK')
            page.get_by_label('Bot difficulty').select_option('novice')
            page.get_by_role('button',name='Train vs AI').click()
            expect(page.get_by_label('Play as')).to_be_disabled()
            expect(board.locator('button').first).to_have_attribute('data-square','h1')
            expect(page.get_by_text('Black to move',exact=True)).to_be_visible(timeout=10000)
            expect(page.get_by_role('button',name='Undo')).to_be_disabled()
            drag('e7','e5')
            expect(piece('e5')).to_have_count(1)
            page.get_by_role('button',name='Training: ON').click()
            new_game()
            page.get_by_label('Play as').select_option('WHITE')
            page.get_by_role('button',name='Train vs AI').click()
            expect(board.locator('button').first).to_have_attribute('data-square','a8')
            expect(piece('e2')).to_have_count(1)
            load_fen('7k/8/5KQ1/8/8/8/8/8 w - - 0 1')
            square('g6').click(); square('g7').click()
            page.get_by_role('button',name='Rematch (swap colors)').click()
            expect(board.locator('button').first).to_have_attribute('data-square','h1')
            expect(page.get_by_label('Play as')).to_have_value('BLACK')
            page.get_by_role('button',name='Training: ON').click()
            new_game()
            page.get_by_label('Play as').select_option('RANDOM')
            page.get_by_role('button',name='Train vs AI').click()
            expect(page.get_by_label('Play as')).to_have_value('RANDOM')
            page.get_by_role('button',name='Training: ON').click()
            new_game()
            page.get_by_role('button',name='Español').click()
            expect(page.get_by_role('button',name='Ajustes')).to_be_visible()
            assert not errors, errors

            mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
            mobile.goto(url)
            mobile.locator('#board-theme').select_option('classic')
            assert mobile.evaluate('document.documentElement.scrollWidth === innerWidth')
            a=mobile.locator('[data-square=d2]').bounding_box()
            b=mobile.locator('[data-square=d4]').bounding_box()
            assert a and b
            x,y=a['x']+a['width']/2,a['y']+a['height']/2
            ex,ey=b['x']+b['width']/2,b['y']+b['height']/2
            cdp=mobile.context.new_cdp_session(mobile)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            for i in range(1,9):
                cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(ex-x)*i/8,'y':y+(ey-y)*i/8}]})
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            expect(mobile.locator('[data-square=d4] .cg-piece')).to_have_attribute('data-piece','PAWN')
            mobile.locator('[data-square=d7]').tap(); mobile.locator('[data-square=d5]').tap()
            expect(mobile.locator('[data-square=d5] .cg-piece')).to_have_count(1)
            if os.getenv('CHESS_SMOKE_SCREENSHOT'):
                mobile.screenshot(path=os.environ['CHESS_SMOKE_SCREENSHOT'],full_page=True)
            browser.close()
            print('PASS: desktop/touch drag, cancel/illegal, keyboard/tap, flip/undo, FEN special moves, preferences, motion, sound, bot sides, Spanish and mobile layout.')
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
