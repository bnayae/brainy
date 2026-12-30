"""look at a piece of a drawing with a grid in its own px: grid.py drawing.png x y w h scale out [step]"""
import sys; from PIL import Image,ImageDraw,ImageFont
n,x,y,w,h,s,out=sys.argv[1],*map(float,sys.argv[2:7]),sys.argv[7]; st=int(sys.argv[8]) if len(sys.argv)>8 else 50
i=Image.open(n).convert('RGB').crop((int(x),int(y),int(x+w),int(y+h))).resize((int(w*s),int(h*s)),Image.LANCZOS); d=ImageDraw.Draw(i,'RGBA'); f=ImageFont.load_default(15)
for g in range(int(x)//st*st,int(x+w)+1,st):
    X=(g-x)*s; d.line([(X,0),(X,h*s)],fill=(0,255,255,70)); d.text((X+2,2),str(g),fill=(255,255,0),font=f,stroke_width=2,stroke_fill=(0,0,0))
for g in range(int(y)//st*st,int(y+h)+1,st):
    Y=(g-y)*s; d.line([(0,Y),(w*s,Y)],fill=(0,255,255,70)); d.text((2,Y+2),str(g),fill=(255,255,0),font=f,stroke_width=2,stroke_fill=(0,0,0))
i.save(out)
