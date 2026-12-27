"""The logo pin in 3D, on nothing: python pin.py 1024 -> out/pin.png"""
from objects import *
import lib, objects, os
def curve(polys,depth,bevel,m,y=0):
    c=bpy.data.curves.new('p','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=depth; c.bevel_depth=bevel; c.bevel_resolution=6
    for pts in polys:
        s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
        for q,d in zip(pts,s.points): d.co=(*q,0,1)
    o=bpy.data.objects.new('p',c); bpy.context.collection.objects.link(o); c.materials.append(m); o.rotation_euler=(P/2,0,0); o.location=(0,y,0); return o
# The same shape as components/brand-mark.tsx: a 28 x 32 box, the head around (14, 13.6).
def bez(a,b,c,d,n=24): return [tuple((1-t)**3*p+3*(1-t)**2*t*q+3*(1-t)*t*t*r+t**3*s for p,q,r,s in zip(a,b,c,d)) for t in [i/n for i in range(n)]]
right=bez((14,0),(21.7,0),(28,6),(28,13.6))+bez((28,13.6),(28,23.5),(14.35,31.8),(14.35,31.8))
pin=right+[(28-x,y) for x,y in reversed(right)][:-1]
def at(p,k=1): return [((x-14)/10*k,(16-y)/10*k) for x,y in p]
def diamond(r): return [((x)/10,(16-13.8+y)/10) for x,y in((0,r),(r,0),(0,-r),(-r,0))]
if __name__=='__main__':
    size=int(sys.argv[1]); reset(); lib.EXP=0; lib.VIEW=('Standard','None'); M(); gold=mat('gold','#F5A400',.38,coat=.5); ink=mat('ink','#17181A',.35,coat=.4)
    curve([at(pin,.965),diamond(9.6)],.3,.085,gold); curve([diamond(9.5)],.05,.0,ink,.1); curve([diamond(4.1)],.24,.07,gold)
    world(.62); light((-3.4,-5,5.5),3.5,330,(0,0,.2)); light((4.5,-4,1.5),2.5,60,(0,0,0)); light((0,4,5),3,120,(0,0,0))
    d=Vector((-.24,-1,.12)).normalized()*12; camera(Vector((0,0,0))+d,(0,0,0),36/3.95*12)
    render('out/pin.png',size,size,int(os.environ.get('SP','64')))
