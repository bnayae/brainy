import numpy as np, sys
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter
from PIL import Image, ImageDraw
from shape import P
rng=np.random.default_rng(7)
X0,X1,Y0,Y1=-6.,31.,-2.,19.; K=112; W,H=int((X1-X0)*K),int((Y1-Y0)*K); BORDER=1.25
px=lambda x,y:((x-X0)*K,(Y1-y)*K)
def main():
  global lab,d,b,idm,gapm,seeds
  lab=Image.new('L',(W,H),0); d=ImageDraw.Draw(lab)
  b=BORDER; d.rectangle([*px(X0+b,Y1-b),*px(X1-b,Y0+b)],fill=1)          # 0 border, 1 night, 2.. fox
  for i,(n,c,p) in enumerate(P): d.polygon([px(*q) for q in p],fill=i+2)
  lab=np.array(lab); 
  def field(mask,sig):
      di=distance_transform_edt(mask); g=gaussian_filter(di,sig); gy,gx=np.gradient(g); return di,np.arctan2(gy,gx)
  def lay(mask,size,ang,dist,iters=14,q=4):
      """Oriented square tiles: seeds move to the middle of what is theirs, by the bigger of two distances along the field."""
      ys,xs=np.nonzero(mask[::q,::q]); xs=xs*q;ys=ys*q; n=max(1,int(len(xs)*q*q/size**2)); pick=rng.choice(len(xs),n,replace=False)
      s=np.c_[xs[pick],ys[pick]].astype(float); pts=np.c_[xs,ys].astype(float)
      def owner(pts,s,k=9):
          k=min(k,len(s)); D,I=cKDTree(s).query(pts,k=k); 
          if k==1: return I
          sy=np.clip(s[:,1].astype(int),0,H-1); sx=np.clip(s[:,0].astype(int),0,W-1); a=ang[sy,sx]; ca,sa=np.cos(a),np.sin(a)
          dx=pts[:,None,0]-s[I,0]; dy=pts[:,None,1]-s[I,1]; u=np.abs(dx*ca[I]+dy*sa[I]); v=np.abs(-dx*sa[I]+dy*ca[I])
          m=np.maximum(u,v)+.12*np.minimum(u,v); j=np.argpartition(m,1,axis=1)[:,:2]; r=np.arange(len(pts)); a0,a1=m[r,j[:,0]],m[r,j[:,1]]
          f=a0<=a1; best=np.where(f,I[r,j[:,0]],I[r,j[:,1]]); gap=np.abs(a1-a0); return best,gap
      for _ in range(iters):
          o,_g=owner(pts,s); c=np.maximum(np.bincount(o,minlength=n),1); s=np.c_[np.bincount(o,pts[:,0],n)/c,np.bincount(o,pts[:,1],n)/c]
      Y,X=np.nonzero(mask); o=np.empty(len(X),int); gap=np.empty(len(X))
      for a in range(0,len(X),400000): o[a:a+400000],gap[a:a+400000]=owner(np.c_[X[a:a+400000],Y[a:a+400000]].astype(float),s)
      return Y,X,o,gap,s
  idm=np.zeros((H,W),np.int32); gapm=np.zeros((H,W),np.float32); seeds=[(0,0,0)]; 
  def put(mask,size,sig):
      di,ang=field(mask,sig); Y,X,o,g,s=lay(mask,size,ang,di); off=len(seeds); idm[Y,X]=o+off; g=np.minimum(g,di[Y,X]*1.2); gapm[Y,X]=g
      r=int(lab[Y[0],X[0]]); seeds.extend((r,a,b) for a,b in s); print(r,len(s),flush=True)
  put(lab==1,K*.36,10)
  for i in range(len(P)): put(lab==i+2,K*.27,5)
  np.savez('tiles.npz',lab=lab,idm=idm,gap=gapm,seeds=np.array(seeds))

if __name__=='__main__': main()
