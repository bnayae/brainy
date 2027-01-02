import numpy as np; from PIL import Image; from scipy import ndimage as nd; from post import denoise,tone,kuwahara
S=384; A=np.zeros((2*S,4*S,4)); 
for i in range(6):
    a=np.load(f'out/card-{i}.npy'); hit=(a[...,6]>0).astype('f4'); c=denoise(np.nan_to_num(a[...,:3]),np.clip(a[...,7:10],0,1),a[...,3:6]); idx=nd.distance_transform_edt(hit<.5,return_indices=True,return_distances=False); c=c[tuple(idx)]
    s=tone(c*1.0)**(1/2.2); s=kuwahara(s,3)*.5+s*.5; w,h=(S,S) if i<4 else (S,2*S)
    al=nd.gaussian_filter(hit,.8 if i<4 else .6); q=np.dstack([s,al]); im=Image.fromarray((np.clip(q,0,1)*255).astype('uint8')).resize((w,h),Image.LANCZOS) if i<4 else Image.fromarray((np.clip(np.dstack([s,al]),0,1)*255).astype('uint8')).resize((w,h),Image.LANCZOS)
    x,y=((i%2)*S,(i//2)*S) if i<4 else ((2+i-4)*S,0); A[y:y+h,x:x+w]=np.asarray(im)/255.; print(i,'covers',round(float(hit.mean()),2))
Image.fromarray((A*255).astype('uint8')).save('out/leaves.png')
