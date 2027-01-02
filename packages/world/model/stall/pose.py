"""The parts of the monkey as it hangs in the drawing, and where each of them is there"""
import numpy as np
from PIL import Image
src=open('things.py').read().split('sh={')[0];exec(src)
a=np.asarray(pic('pose-parts')).astype(np.float32);c,t=key(a);l,n=ni.label(t>.3)
S=5.05
# piece: label box in the sheet, and where its corner is in the painting
B=dict(armR=([1218,87,1744,844],(933,432)),head=([103,91,569,590],(868,504)),body=([566,432,1166,1457],(860,568)),armL=([1545,459,2211,1097],(770.5,576)),tail=([2083,786,2547,1409],(780,680)))
def piece(n,pad=6):
    b,p=B[n];x0,y0,x1,y1=b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad
    m=np.zeros_like(t,bool);ids=np.unique(l[b[1]:b[3],b[0]:b[2]]);ids=ids[ids>0]
    for i in ids:
        ys,xs=np.where(l==i);cx,cy=xs.mean(),ys.mean()
        if b[0]<=xs.min() +3 and xs.max()<=b[2]+3 and b[1]<=ys.min()+3 and ys.max()<=b[3]+3: m|=l==i
    m=ni.binary_dilation(m,iterations=5);T=np.where(m,t,0)[y0:y1,x0:x1];return c[y0:y1,x0:x1],T,(p[0]-pad/S,p[1]-pad/S)
