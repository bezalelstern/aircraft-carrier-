import glob
from PIL import Image,ImageDraw
a=sorted(int(p[:-4]) for p in glob.glob('*.jpg') if p[:-4].isdigit())
m=Image.new('RGB',(800,120*((len(a)+3)//4)))
for j,i in enumerate(a):
 try:
  im=Image.open(f'{i}.jpg');im.thumbnail((199,100));x=j%4*200;y=j//4*120;m.paste(im,(x,y));ImageDraw.Draw(m).text((x,y+100),str(i))
 except:pass
m.save('sheet.jpg')
