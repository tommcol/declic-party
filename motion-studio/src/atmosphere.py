import math, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
w,h=480,270
proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','24','-i','-','-an','-c:v','libvpx-vp9','-crf','35','-b:v','0',str(Path(__file__).resolve().parents[1] / 'site/media/atmosphere.webm')],stdin=subprocess.PIPE)
for i in range(144):
    a=math.tau*i/144
    im=Image.new('RGB',(w,h))
    dr=ImageDraw.Draw(im)
    for j in range(7):
        x=w*(.5+.43*math.cos(a+j*1.6));y=h*(.68+.21*math.sin(2*a+j))
        dr.ellipse((x-100,y-15,x+100,y+15),fill=(45+j*5,41+j*5,40+j*4))
    proc.stdin.write(im.filter(ImageFilter.GaussianBlur(24)).tobytes())
proc.stdin.close()
assert proc.wait()==0
