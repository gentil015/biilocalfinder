"""Every icon of the app and the website, from out/pin.png (see pin.py). Small ones use the flat logo."""
import os
from PIL import Image, ImageDraw, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../apps/')
NIGHT, GOLD, WHITE = (23, 24, 26, 255), (240, 168, 28, 255), (255, 255, 255, 255)
solid = Image.open('out/pin.png').convert('RGBA')
solid = solid.crop(solid.getbbox())

def curve(a, b, c, d, n=60):
    return [tuple((1-t)**3*p+3*(1-t)**2*t*q+3*(1-t)*t*t*r+t**3*s for p, q, r, s in zip(a, b, c, d)) for t in [i/n for i in range(n+1)]]

def flat(height, color):
    """The logo as in the website's header (28 x 32), with real holes."""
    k = height*4/32; m = Image.new('L', (round(28*k), round(32*k)), 0); d = ImageDraw.Draw(m)
    right = curve((14, 0), (21.7, 0), (28, 6), (28, 13.6))+curve((28, 13.6), (28, 23.5), (14, 32), (14, 32))
    d.polygon([(x*k, y*k) for x, y in right+[(28-x, y) for x, y in reversed(right)]], fill=255)
    for r, v in ((9.2, 0), (4.8, 255)):
        d.polygon([(14*k, (13.8-r)*k), ((14+r)*k, 13.8*k), (14*k, (13.8+r)*k), ((14-r)*k, 13.8*k)], fill=v)
    o = Image.new('RGBA', m.size, color); o.putalpha(m)
    return o.resize((round(28*height/32), round(height)), Image.LANCZOS)

def middle(size, pic, back=None):
    o = back.copy() if back else Image.new('RGBA', (size, size), (0, 0, 0, 0))
    o.alpha_composite(pic, ((size-pic.width)//2, (size-pic.height)//2)); return o

def pin(height): return solid.resize((round(solid.width*height/solid.height), round(height)), Image.LANCZOS)

def tile(size, part=.64):
    """The 3D pin on a dark tile, lit a little from above."""
    g = Image.new('L', (size, size), 0); ImageDraw.Draw(g).ellipse((-.1*size, -.5*size, 1.1*size, .7*size), fill=255)
    back = Image.composite(Image.new('RGBA', g.size, (58, 60, 65, 255)), Image.new('RGBA', g.size, NIGHT), g.filter(ImageFilter.GaussianBlur(size*.16)))
    p = pin(size*part); s = Image.new('RGBA', p.size, (0, 0, 0, 255)); s.putalpha(p.getchannel('A').point(lambda a: a*.55))
    lay = Image.new('RGBA', g.size, (0, 0, 0, 0)); lay.alpha_composite(s, ((size-p.width)//2, (size-p.height)//2+round(size*.035)))
    return middle(size, p, Image.alpha_composite(back, lay.filter(ImageFilter.GaussianBlur(size*.03))))

def rounded(im, part=.225):
    n = im.width; m = Image.new('L', (n*4, n*4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, n*4-1, n*4-1), n*4*part, fill=255)
    im = im.copy(); im.putalpha(m.resize((n, n), Image.LANCZOS)); return im

def small(size): return rounded(middle(size, flat(size*.76, GOLD), Image.new('RGBA', (size, size), NIGHT)))

def save(im, path, opaque=False): (im.convert('RGB') if opaque else im).save(R+path, optimize=True)

big = tile(1024)
save(big, 'mobile/assets/icon.png', True)
save(middle(1024, pin(480)), 'mobile/assets/adaptive-icon.png')          # inside the part no phone cuts off
save(middle(1024, flat(450, WHITE)), 'mobile/assets/monochrome-icon.png')  # for "themed icons" on Android
save(middle(1024, pin(760)), 'mobile/assets/splash.png')
save(middle(96, flat(84, WHITE)), 'mobile/assets/notification-icon.png')
save(small(64), 'mobile/assets/favicon.png')
for p, n in (('public/icon-192', 192), ('app/icon1', 192), ('public/icon-512', 512), ('app/icon2', 512)):
    save(rounded(big.resize((n, n), Image.LANCZOS)), f'web/{p}.png')
save(tile(1024, .52).resize((512, 512), Image.LANCZOS), 'web/public/icon-maskable-512.png', True)
for p in ('public/apple-icon-180', 'app/apple-icon'): save(big.resize((180, 180), Image.LANCZOS), f'web/{p}.png', True)
small(128).save(R+'web/app/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (128, 128)])
