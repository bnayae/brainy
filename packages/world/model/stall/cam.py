import numpy as np
# the camera of the painting, in the frame of the stand; painting 1536x2730 is rows 190..1790 of a phone frame of 900x1950
F=np.array([0,8.7,14.1]);A=np.array([0,.35,3.1]);FOV=54
f=A-F;f/=np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,f);k=1/np.tan(np.radians(FOV/2))
def proj(p):
    p=np.asarray(p,float)-F;d=p@f;X=(p@r)/d*k*975+450;Y=975-(p@u)/d*k*975
    return np.stack([X*1536/900,(Y-190)*2730/1600],-1)
def ray(q):
    q=np.asarray(q,float);X=q[...,0]*900/1536;Y=q[...,1]*1600/2730+190
    v=f+r*((X-450)/975/k)[...,None]+u*((975-Y)/975/k)[...,None];return v
def on(q,axis,val):
    v=ray(q);t=(val-F[axis])/v[...,axis];return F+v*t[...,None]
