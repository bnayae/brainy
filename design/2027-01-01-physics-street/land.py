# The lie of the land of the physics street: heights, the path, and where everything stands. Metres, y up, away is -z.
import numpy as np
from world import n2, ss, curve, noise
from scipy.spatial import cKDTree
PA=curve([(0,0,13),(0,0,7),(0,0,0),(0,0,-6),(0,0,-11),(-.9,0,-15),(-2.6,0,-19),(-1.6,0,-23.5),(1.6,0,-27),(3.4,0,-31.5),(1.6,0,-36.5),(.4,0,-40.5),(1.7,0,-45)],30)
KT=cKDTree(PA[:,[0,2]])
dp=lambda x,z:KT.query(np.c_[x,z])[0]
TOP=(1.7,-46.5); HIGH=12.6
def high(x,z):
    x,z=np.asarray(x,float),np.asarray(z,float); r=np.hypot(x,z-1)
    b=HIGH*ss(-12.5,-47,z)*(1+.10*np.sin(x*.16+1)*ss(4,14,np.abs(x)))
    side=ss(4.2,13,np.abs(x))*1.5*(1+.3*np.sin(z*.5+np.sign(x)))+ss(13,34,np.abs(x))*4.2
    back=ss(11,26,z)*3.2
    rough=(.55*n2(x,z,.16,3,3)+.10*n2(x,z,.55,3,5))*ss(3.4,8,np.maximum(np.abs(x),np.maximum(-z-9,z-6)))
    k=ss(6.0,3.6,np.hypot(x-TOP[0],z-TOP[1])); y=b+side+back+rough
    # the path runs in a shallow bed
    d=dp(x,z); y=y-.10*ss(1.9,1.0,d)*ss(-13,-17,z)
    return y*(1-k)+HIGH*k
path=lambda x,z:np.clip(np.maximum(ss(1.72,1.28,dp(x,z)+.26*n2(x,z,1.3,3,8)),ss(4.2,3.4,np.hypot(x-TOP[0],z-TOP[1])+.3*n2(x,z,1.3,3,8))),0,1)
Y=lambda x,z:float(high(np.array([float(x)]),np.array([float(z)]))[0])
# the tree of the story; then others like it: x, z, size, turn
HERO=(2.15,-4.9)
TREES=[(-5.4,-9.2,.86,1.0),(6.4,-10.5,.95,2.2),(-6.8,-3.2,.92,3.4),(7.0,-1.8,.9,4.4),(-6.4,-15.5,.9,5.1),(6.2,-17.5,1.0,.4),(-7.2,3.6,.95,2.7),(6.9,5.0,.9,1.6),(-10.5,-8.0,.95,4.0),(11.2,-6.5,1.0,5.6),(-4.4,11.6,.95,.7),(4.9,12.2,.9,3.1),(-9.4,-24,1.,1.9),(-11.5,9.5,1.,2.1),(11.5,9.0,1.,.2)]
PINES=[(x,z,h,i%2) for i,(x,z,h) in enumerate(((-10.5,-32,7),(-12.6,-37,8),(11,-30,7.5),(13,-35,8.5),(9.6,-38,6.6),(-8.6,-41,6.5),(15.5,-24,7.6),(-15.5,-26,8),(-17,-16,7.5),(18,-14,8),(-19,-4,8),(20,-2,7.4),(-18,8,8),(18.5,10,8),(-13,18,7.6),(12.5,19,8),(-4.5,20.5,7),(5,21.5,7.8),(-22,-38,9),(22,-40,9),(-7.5,-49,6),(9,-50,6.6),(-23,14,8.6),(24,16,9),(-14,-50,7),(16,-48,7.4)))]
WALLS=[((-2.7,-7.3),(-9.5,-8.9),.95),((3.1,-7.2),(9.5,-8.6),.95),((-3.35,1.2),(-3.5,6.9),.72),((3.45,1.6),(3.55,6.9),.72)]
LAMPS=[(-2.6,-5.9),(2.75,-.2),(-2.75,-12.9),(2.8,-12.9),(-4.3,-20.6),(4.9,-32.6)]
SUN=np.array([-.62,.42*1.25,.55]); SUN/=np.linalg.norm(SUN)   # towards it
