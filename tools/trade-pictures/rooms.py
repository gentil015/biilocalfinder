from objects import *
import lib,objects,os
def room(wall,floor,lite):
    w=mat('wall',wall,.85);f=mat('floor',floor,.55)
    fin(obj('w',[(-30,1.9,-2),(30,1.9,-2),(30,1.9,20),(-30,1.9,20)],[(0,1,2,3)]),w,False); fin(obj('t',[(-30,-30,0),(30,-30,0),(30,1.9,0),(-30,1.9,0)],[(0,1,2,3)]),f,False)
    # window light with a cross, as from a sunny window
    s=bpy.data.lights.new('sun','SUN'); s.energy=4.2; s.angle=.012; s.color=lite; o=bpy.data.objects.new('sun',s); bpy.context.collection.objects.link(o); o.rotation_euler=(math.radians(50),math.radians(-4),math.radians(-38))
def frame(x,z,w,h,c):
    box(w,.06,h,mat('fr','#EFE6D8',.5),(x,1.84,z),bevel=.02); box(w-.16,.03,h-.16,mat('pic',c,.8),(x,1.8,z),bevel=.005)
def plant(loc,sc=1):
    a=[lathe([(0,0),(.3,0),(.38,.5),(.36,.52),(.33,.46),(0,.44)],mat('pot','#F1ECE4',.6))]; g=mat('leaf','#3F7A4C',.5)
    for i in range(13):
        t=i*2.4; r=.35+.4*((i*7)%5)/5; h=.9+.7*((i*3)%5)/5
        a.append(tube([(0,0,.42),(.4*r*math.cos(t),.4*r*math.sin(t),.42+h*.6),(r*math.cos(t),r*math.sin(t),.42+h)],.015,g)); l=ball(.17,g,(r*1.05*math.cos(t),r*1.05*math.sin(t),.45+h),(1,.12,1.5)); l.rotation_euler=(.5*math.sin(t),.5*math.cos(t),t); a.append(l)
    return group(a,loc,(0,0,0),sc)
def shot(name,w,h,look,dist,width,elev=.2):
    c=Vector(look);d=Vector((0,-1,elev)).normalized()*dist; camera(c+d,c,36/width*dist*(1 if w>=h else w/h)); render(f'out/{name}.png',w,h,int(os.environ.get('SP','48')),False)
R={}
def home():
    room('#A08A76','#7A5335',(1,.86,.68)); world(.42,(1,.93,.85)); light((-5,-6,7),5,420,(1,0,.6),(1,.9,.78))
    place('other',(1.55,.75,0),.12,1.15); place('painting',(3.45,.3,0),-.1,.95); place('cleaning',(1.35,-.95,0),.2,.6); plant((4.55,1.2,0),1.1); frame(1.25,2.72,.8,.95,'#C9713F'); frame(2.35,2.85,.75,.75,'#3F6B62')
R['home']=(home,1200,640,(1.55,0,1.3),14,6.7)
def party():
    room('#C4663F','#8E4A2C',(1,.87,.7)); world(.42,(1,.93,.86)); light((-5,-6,7),5,420,(1,0,.6),(1,.9,.8))
    place('planning',(1.75,.3,0),0,1.05); place('decoration',(3.55,.9,0),.1,1.12); place('photography',(3.35,-.85,0),-.15,.62)
R['party']=(party,1200,640,(1.55,0,1.3),14,6.7)
def work():
    room('#2F4A45','#C69A68',(1,.9,.74)); world(.45,(.95,1,.98)); light((-5,-6,7),5,460,(1,0,.6),(1,.94,.85))
    place('plumbing',(3.4,.5,0),0,1.0); place('electrical',(1.75,.35,0),0,.9); place('catering',(2.75,-1.0,0),0,.42); plant((4.6,1.2,0),1.05)
R['work']=(work,1200,640,(1.55,0,1.3),14,6.7)
def tech():
    room('#33506B','#B98A5A',(1,.9,.76)); world(.45,(.95,.98,1)); light((-5,-6,7),5,460,(1,0,.6),(1,.94,.86))
    place('computer',(2.75,.15,0),-.12,1.25); plant((4.6,1.2,0),1.05); frame(1.5,2.75,.85,.95,'#E9A51B')
R['tech']=(tech,1200,640,(1.55,0,1.3),14,6.7)
def studio():
    room('#6E3A4B','#A9744A',(1,.88,.74)); world(.45,(1,.95,.93)); light((-5,-6,7),5,460,(1,0,.6),(1,.92,.85))
    place('video',(1.75,.45,0),.1,1.0); place('stage',(3.55,.35,0),0,1.12); place('dj',(2.75,-1.0,0),0,.5); plant((4.75,1.3,0),1.0)
R['studio']=(studio,1200,640,(1.55,0,1.3),14,6.7)
def office():
    room('#8A7A52','#6B4A30',(1,.9,.74)); world(.45,(1,.97,.9)); light((-5,-6,7),5,460,(1,0,.6),(1,.94,.84))
    place('advice',(1.45,.45,0),0,1.05); place('accounts',(3.7,.1,0),-.1,1.0); plant((4.75,1.25,0),1.05); frame(1.5,2.85,.85,.9,'#0E7467')
R['office']=(office,1200,640,(1.55,0,1.3),14,6.7)
def welcome():
    room('#B49C85','#80573A',(1,.86,.68)); world(.45,(1,.94,.87)); light((-5,-6,8),5,520,(0,0,1),(1,.9,.8))
    place('other',(-.75,.7,0),.1,1.0); place('painting',(1.35,.55,0),-.1,.9); place('cleaning',(-1.35,-.75,0),.2,.68); place('photography',(.4,-.95,0),.1,.62); place('electrical',(1.55,-.85,0),0,.55); plant((-2.25,1.2,0),1.2); frame(-.75,3.05,.95,1.2,'#C9713F'); frame(.55,3.35,.85,.85,'#3F6B62'); frame(1.65,3.0,.7,1.0,'#E9A51B')
R['welcome']=(welcome,900,1000,(0,0,1.62),14,4.9)
if __name__=='__main__':
    k=float(sys.argv[1])
    for n in sys.argv[2:]:
        reset();lib.EXP=.1;objects.M();f,w,h,*c=R[n];f();shot('room-'+n,int(w*k),int(h*k),*c)
