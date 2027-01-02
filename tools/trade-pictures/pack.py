from PIL import Image
import numpy as np, os, shutil
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../apps/mobile/assets/')
os.makedirs(A+'trades',exist_ok=True); os.makedirs(A+'rooms',exist_ok=True)
t=0
W=A+'../../web/public/images/'
for n in 'cleaning electrical painting plumbing photography catering dj decoration planning hair garden car computer teaching stage video webdesign graphic marketing repair network film studio advice accounts drum carpentry tailoring building vet other'.split():
    im=np.asarray(Image.open(f'out/{n}.png').convert('RGBA')).astype(float); h,w,_=im.shape
    a=im[...,3]/255; dark=im[...,:3].max(-1)<30
    y,x=np.mgrid[0:h,0:w]; e=np.minimum.reduce([x,y,w-1-x,h-1-y])/w
    f=np.clip(e/.16,0,1); f=f*f*(3-2*f)
    sh=dark&(a<.8)   # floor shadow only: fades out before the edge
    a=np.where(sh,np.clip(a-.05,0,1)*f*.8,a); im[...,3]=a*255
    p=A+f'trades/{n}.webp'; Image.fromarray(im.astype('uint8')).resize((420,420),Image.LANCZOS).save(p,quality=84,method=6); t+=os.path.getsize(p)
for n in 'home party work tech studio office welcome'.split():
    p=A+f'rooms/{n}.webp'; Image.open(f'out/room-{n}.png').convert('RGB').save(p,quality=80,method=6); t+=os.path.getsize(p)
for d in ('trades','rooms'): shutil.copytree(A+d,W+d,dirs_exist_ok=True)  # the website shows the same pictures
print('total KB',t//1024)
