"""3D interaction regression against the actual static-export canvas.

Uses real pointer events with independently projected board coordinates for
the documented fixed cameras. Software WebGL is not a physical-GPU benchmark.
"""
import functools
import http.server
import math
import os
import pathlib
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1] / 'out'

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def dot(a, b):
    return sum(x*y for x, y in zip(a, b))

def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])

def unit(v):
    n = math.sqrt(dot(v, v))
    return tuple(x/n for x in v)

def screen_point(box, square, side, mode, height=.025, offset_x=0):
    # Same documented 42-degree perspective and 90% fitted envelope as scene.ts.
    # Compute independently here rather than inserting test-only DOM overlays.
    sign = 1 if side == 'white' else -1
    back = unit((7.5*sign, 10.5, -9.5*sign) if mode == 'studio' else (0, 10, -8*sign))
    right = unit(cross((0, 1, 0), back))
    up = unit(cross(back, right))
    tangent = math.tan(math.radians(21))
    aspect = box['width']/box['height']
    target = (0, .3, 0)
    corners = ((x, y-.3, z) for x in (-4.34, 4.34)
               for z in (-4.34, 4.34) for y in (-.24, 1.455))
    distance = max(dot(c, back) + max(abs(dot(c, right))/(.9*tangent*aspect),
                                      abs(dot(c, up))/(.9*tangent)) for c in corners)
    point = (ord(square[0])-ord('a')-3.5+offset_x, height-target[1], int(square[1])-1-3.5)
    depth = distance-dot(point, back)
    x = dot(point, right)/(depth*tangent*aspect)
    y = dot(point, up)/(depth*tangent)
    return (box['x']+(x+1)*box['width']/2, box['y']+(1-y)*box['height']/2)

def main():
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            exe = os.getenv('CHESS_BROWSER_EXECUTABLE')
            browser = p.chromium.launch(**({'executable_path': exe} if exe else {}),
                args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle',
                      '--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1280, 'height': 900})
            page.set_default_timeout(20000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            board = page.locator('.cg-board')
            canvas = page.locator('.cg-scene-stage canvas')
            def view_3d(mode='player'):
                page.get_by_role('button', name='3D', exact=True).click()
                expect(canvas).to_be_visible(timeout=60000)
                page.get_by_role('button', name=mode.title(), exact=True).click()
                page.wait_for_timeout(350)
            def view_2d():
                page.get_by_role('button', name='2D', exact=True).click()
                expect(board).to_be_visible()
            def turn(side):
                expect(page.get_by_text(f'{side.title()} to move', exact=True)).to_be_visible()
                # Allow the fixed camera and move tween to complete.
                page.wait_for_timeout(350)
            def pick(square, side, mode, height=.025, offset_x=0):
                canvas.scroll_into_view_if_needed()
                box = canvas.bounding_box()
                assert box
                x, y = screen_point(box, square, side, mode, height, offset_x)
                assert box['x'] < x < box['x']+box['width']
                page.mouse.click(x, y)
            def load_fen(fen):
                page.get_by_role('button', name='Import', exact=True).click()
                page.locator('#fen-input').fill(fen)
                page.get_by_role('button', name='Load position').click()
                page.wait_for_timeout(350)
            def piece(square, kind, team='WHITE'):
                icon = board.locator(f'[data-square={square}] .cg-piece')
                expect(icon).to_have_attribute('data-piece', kind)
                expect(icon).to_have_attribute('data-team', team)

            # Real picks through a fixed camera on each turn.
            view_3d()
            turn('white')
            pick('e2','white','player',.42)
            pick('e4','white','player')
            turn('black')
            pick('d7','black','player',.42)
            pick('d5','black','player')
            turn('white')
            pick('e4','white','player',.42)
            pick('d5','white','player',.42)
            turn('black')
            view_2d()
            piece('d5','PAWN')
            expect(board.locator('[data-square=e4] .cg-piece')).to_have_count(0)
            expect(board.locator('[data-square=d7] .cg-piece')).to_have_count(0)
            page.get_by_role('button', name='Undo').click()
            piece('e4','PAWN')
            piece('d5','PAWN','BLACK')

            # Orbit without moving any chess piece, then return to a fixed camera.
            view_3d('studio')
            page.get_by_role('button', name='Free', exact=True).click()
            box=canvas.bounding_box(); assert box
            x, y = box['x']+box['width']*.5, box['y']+box['height']*.5
            page.mouse.move(x,y); page.mouse.down()
            page.mouse.move(x+55,y+25,steps=8); page.mouse.up()
            page.get_by_role('button', name='Studio', exact=True).click()
            turn('white')
            # Import while 3D remains mounted; castling must move both pieces.
            load_fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
            pick('e1','white','studio',.55)
            pick('g1','white','studio')
            turn('black')
            view_2d()
            piece('g1','KING'); piece('f1','ROOK')

            # Narrow viewport, promotion using actual 3D picks.
            page.set_viewport_size({'width':390,'height':844})
            page.emulate_media(reduced_motion='reduce')
            load_fen('7k/P7/8/8/8/8/8/7K w - - 0 1')
            view_3d('studio')
            turn('white')
            pick('a7','white','studio',.42)
            pick('a8','white','studio',offset_x=.24)
            dialog=page.get_by_role('dialog')
            expect(dialog).to_be_visible()
            dialog.get_by_role('button', name='Queen').click()
            turn('black')
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            view_2d()
            piece('a8','QUEEN')
            assert not errors, errors
            browser.close()
            print('PASS: real 3D mouse picks, alternating cameras, capture, undo, orbit-to-fixed, import, castling, mobile-viewport promotion and 2D continuity.')
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
