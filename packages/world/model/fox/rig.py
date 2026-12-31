"""The joints of the fox, and how much each corner follows each of them."""
import bpy, numpy as np
from scipy.spatial import cKDTree
from flow import H
# name: (parent, where it is, where the next one is)
def p(x,y,z=0): return (x,y,z)
J={'hips':(None,p(-15.5,31.5),p(-6,32.2)),'spine':('hips',p(-6,32.2),p(4,32.2)),'chest':('spine',p(4,32.2),p(14,34.6)),'neck':('chest',p(14,34.6),p(20,39)),'neck2':('neck',p(20,39),p(25.2,43.2)),'head':('neck2',p(25.2,43.2),tuple(H((41.5,43.8,0)))),
'tail1':('hips',p(-20.5,33.3),p(-28.5,30.9)),'tail2':('tail1',p(-28.5,30.9),p(-37,26.2)),'tail3':('tail2',p(-37,26.2),p(-45.5,20.8)),'tail4':('tail3',p(-45.5,20.8),p(-53.5,16.0)),'tail5':('tail4',p(-53.5,16.0),p(-61.5,12.3))}
for s,k in (('R',1),('L',-1)):
    J['ear'+s]=('head',tuple(H((27.0,48.6,k*3.1))),tuple(H((25.3,56.9,k*4.9))))
    J['arm'+s]=('chest',p(11.2,30.5,k*3.8),p(8.8,23.0,k*4.7)); J['fore'+s]=('arm'+s,p(8.8,23.0,k*4.7),p(11.4,11.4,k*4.3)); J['wrist'+s]=('fore'+s,p(11.4,11.4,k*4.3),p(12.4,3.4,k*4.3)); J['paw'+s]=('wrist'+s,p(12.4,3.4,k*4.3),p(16.6,1.5,k*4.4))
    J['thigh'+s]=('hips',p(-15.0,31.0,k*3.4),p(-10.6,21.4,k*4.8)); J['shin'+s]=('thigh'+s,p(-10.6,21.4,k*4.8),p(-19.4,12.4,k*4.4)); J['hock'+s]=('shin'+s,p(-19.4,12.4,k*4.4),p(-17.4,3.4,k*4.4)); J['toe'+s]=('hock'+s,p(-17.4,3.4,k*4.4),p(-13.2,1.5,k*4.5))
names=list(J)
if __name__=='__main__':
    L=np.load('light.npz'); V,F=L['V'],L['F']; bpy.ops.wm.read_factory_settings(use_empty=True); b=lambda v:(v[0],-v[2],v[1])
    m=bpy.data.meshes.new('fox'); m.from_pydata([b(v) for v in V.tolist()],[],F.tolist()); o=bpy.data.objects.new('fox',m); bpy.context.collection.objects.link(o)
    a=bpy.data.armatures.new('a'); r=bpy.data.objects.new('a',a); bpy.context.collection.objects.link(r); bpy.context.view_layer.objects.active=r; bpy.ops.object.mode_set(mode='EDIT')
    for n,(q,h,t) in J.items(): e=a.edit_bones.new(n); e.head,e.tail=b(h),b(t); e.parent=a.edit_bones[q] if q else None
    bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(True); r.select_set(True); bpy.context.view_layer.objects.active=r; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    W=np.zeros((len(V),len(J))); gi={g.index:names.index(g.name) for g in o.vertex_groups}
    for v in o.data.vertices:
        for g in v.groups: W[v.index,gi[g.group]]=g.weight
    print('without',(W.sum(1)<.01).sum())
    # a left leg never pulls the right side, and the belly stays with the spine
    x,y,z=V.T
    for n in names:
        i=names.index(n)
        if n[-1]=='R' and n not in('R',): W[z<-.8,i]=0
        if n[-1]=='L': W[z>.8,i]=0
    bad=W.sum(1)<.01
    if bad.any(): W[bad]=W[~bad][cKDTree(V[~bad]).query(V[bad])[1]]
    # smooth it over the neighbours
    _,n=cKDTree(V).query(V,k=9); 
    for _ in range(3): W=.5*W+.5*W[n].mean(1)
    A=np.load('all.npz'); fine=np.load('fine.npz')['V']; t=cKDTree(V); root=A['root']; sk=int(A['skin']); at=np.where((root>=0)[:,None],fine[np.maximum(root,0)],A['V']); d,i=t.query(at,k=4); w=1/(d+.05)**2; w/=w.sum(1,keepdims=True); AW=(W[i]*w[...,None]).sum(1); EW=np.zeros((len(A['EV']),len(J))); EW[:,names.index('head')]=1
    def four(W): o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); return o.astype('u1'),(w/w.sum(1,keepdims=True)).astype('f4')
    s,w=four(AW); es,ew=four(EW)
    np.savez('rigged.npz',**{k:A[k] for k in A.files},S=s,W=w,ES=es,EW=ew); print(len(names),'joints')
