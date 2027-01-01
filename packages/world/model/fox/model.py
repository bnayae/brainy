"""The skin in two weights: a fine one that carries the paint, and the light one of the game, with its joints."""
import numpy as np, bpy, sys
from scipy.sparse import coo_matrix, diags
from body import skin, HEAD
from flow import flow, H
def normals(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V)
    for k in range(3): np.add.at(N,F[:,k],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-9)
def smooth(V,F,n,amount=None):
    e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(V),)*2).tocsr(); A.data[:]=1; L=diags(1/np.asarray(A.sum(1)).ravel())@A
    k=1 if amount is None else amount[:,None]
    for i in range(n): V=V+(.55 if i%2==0 else -.57)*k*(L@V-V)
    return V
V,F=skin(.3); X=H((30,46,0)); d=np.linalg.norm(V-X,axis=1); near=np.clip((d-9)/8,0,1); V=smooth(V,F,60,near*.9+.1); V=smooth(V,F,14)
np.savez('fine.npz',V=V,F=F,N=normals(V,F)); print('fine',len(V),len(F))
# the head is blown up while the corners are thinned out, so more of them stay there
rr=np.linspace(0,200,4001); big=rr+np.minimum(rr,14)*1.4; grow=lambda P,a,b:X+(P-X)*(np.interp(np.linalg.norm(P-X,axis=1),a,b)/(np.linalg.norm(P-X,axis=1)+1e-9))[:,None]
W_=grow(V,rr,big)
bpy.ops.wm.read_factory_settings(use_empty=True); m=bpy.data.meshes.new('fox'); m.from_pydata(np.c_[W_[:,0],-W_[:,2],W_[:,1]].tolist(),[],F.tolist()); o=bpy.data.objects.new('fox',m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
g=o.vertex_groups.new(name='keep'); w=1-np.clip((d-6)/12,0,1)*.8; paw=np.clip((4.5-V[:,1])/2,0,1)*.6; w=np.maximum(w,paw+.2)
for a in range(0,11): 
    idx=np.nonzero(np.round(w*10)==a)[0]
    if len(idx): g.add(idx.tolist(),a/10,'REPLACE')
T=int(sys.argv[1]) if len(sys.argv)>1 else 9000
md=o.modifiers.new('d','DECIMATE'); md.ratio=T/len(F); md.use_symmetry=False; bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.006,area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT')
m=o.data; v=np.array([p.co for p in m.vertices]); v=grow(np.c_[v[:,0],v[:,2],-v[:,1]],big,rr); f=np.array([p.vertices[:] for p in m.polygons]); uv=np.array([l.uv[:] for l in m.uv_layers.active.data]).reshape(-1,3,2)
np.savez('light.npz',V=v,F=f,UV=uv,N=normals(v,f)); print('light',len(v),len(f))
