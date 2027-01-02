"""The four faces on the head of the painting: its collar stays, and a face that was painted on the sheet comes over it"""
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ni
import pose
from pose import piece
from pic import pic
m,mt=pose.key(np.asarray(pic('monkey-parts')).astype(np.float32))
q,T,p=piece('head');H,W=T.shape
def old(x): s=(slice(140,592),slice(x-8,x+412));return m[s],mt[s]
def place(o,t,s,x,y):
    w,h=round(o.shape[1]*s),round(o.shape[0]*s);C=np.zeros((H,W,3),np.float32);A=np.zeros((H,W),np.float32)
    im=np.asarray(Image.fromarray(o.clip(0,255).astype(np.uint8)).resize((w,h),Image.LANCZOS)).astype(np.float32);al=np.asarray(Image.fromarray((t*255).astype(np.uint8)).resize((w,h),Image.LANCZOS)).astype(np.float32)/255
    y0,x0=max(0,y),max(0,x);y1,x1=min(H,y+h),min(W,x+w);C[y0:y1,x0:x1]=im[y0-y:y1-y,x0-x:x1-x];A[y0:y1,x0:x1]=al[y0-y:y1-y,x0-x:x1-x];return C,A
# where the face of the sheet lies best on the head of the drawing, found by trying: how large, and how far to the side and down
s,x,y=1.15,-6,2
out={}
# a face with its eyes shut for a moment: lids in the colour around them, and the line of its lashes
o,t=old(1176);C,A=place(o,t,s,x,y);yy,xx=np.mgrid[:H,:W];k=np.zeros((H,W),np.float32)
for cx,cy,rx in((110,277,42),(219,277,46)): k=np.maximum(k,np.clip(1.6-1.6*np.hypot((xx-cx)/rx,(yy-cy)/33),0,1))
k=ni.gaussian_filter(k,2)[...,None];out['blink']=(q*(1-k)+(C*np.array([.97,.95,.93]))*k,T)
out['smile']=(q,T)
yy,xx=np.mgrid[:H,:W]
FR=lambda a:np.clip((a-.3)/.65,0,1)
for n,x0 in(('open',658),('happy',1176),('thinks',1694)):
    o,t=old(x0);C,A=place(o,t,s,x,y);A=FR(A)
    # of the painting only its collar stays: what is below its chin and to its right
    low=ni.gaussian_filter(((yy>505-85)|((xx>470)&(yy>300))).astype(np.float32),2);B=T*np.clip(low*2,0,1)
    a=A+B*(1-A);c=(C*A[...,None]+q*(B*(1-A))[...,None])/np.maximum(a,1e-3)[...,None];i=ni.distance_transform_edt(a<.02,return_distances=False,return_indices=True);c=np.where((a<.02)[...,None],c[i[0],i[1]],c);out[n]=(c,a)
