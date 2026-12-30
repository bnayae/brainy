"""the little robot that the builder makes and sends. it is drawn in character-2.png, on his table. it walks on the same skeleton as the people"""
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','kit')); from head import *; from rest import *; import core,head
OUT=f'{core.WORK}/bot'; os.makedirs(OUT,exist_ok=True)
setup(name='bot',pic=f'{core.DRAW}/character-2.png',crop=(140,690,180),psi=21.,dele=4.,roll=0.,U0=700,V0=620,fitpsi=5.,hairw=(.26,.25)); setface(); face('#b5ada0'); volume(); head.OUT.clear(); head.MIR.clear()
for n in('hair','skin'): Image.new('RGB',(16,16),'#b5ada0').save(f'{OUT}/paint-{n}.png')
C.look=dict(ei0=[.2,.5,.6],ei1=[.6,.9,1.],ei2=[.4,.8,.9],lid=[.7,.7,.7],shine=.2,hi0=[.2,.2,.2],hi1=[.3,.3,.3],hull=[.055,.042,.045])
C.CX,C.HZ,C.DD=230.,860.,2400.; C.hairmove=0.
J=dict(Hips=(215,920,0),Neck=(222,800,0),LeftArm=(262,820,0),RightArm=(155,830,0),LeftForeArm=(290,860,0),LeftHand=(310,920,30),RightForeArm=(135,885,10),RightHand=(130,960,40),LeftLeg=(262,965,20),LeftFoot=(255,1020,0),RightLeg=(180,980,0),RightFoot=(180,1040,0))
rig(J,18.,prop=dict(torso=.68,shoulder=1.42,neck=.5,arm=.86,fore=.86,leg=.66,shin=.66,hip=1.15,hand=1.1))
atlas_size(1024,1.); at_={k:v*C.S for k,v in at.items()}; print({k:np.round(at_[k],3).tolist() for k in('Hips','Spine2','Neck','Head','LeftArm','LeftForeArm','LeftHand','LeftUpLeg','LeftLeg','LeftFoot')})
LT=own(metalpic(460,460,base='#bdb6a9',light='#ddd6c8',dark='#7d766c',seed=4,rust=.35,rustc='#d0712f')); DK='#38352f'; M1='#aaa398'
one=lambda n:{n:1.}; I3=np.eye(3)
# ---- the head: a round helmet, wide between the ears
h=at_['Head']+[0,.168,.0]; W=one('Head')
q_=block('shell',h,I3,(.345,.305,.330),W,LT,(.0,.0,.7,.7),bev=.72,n=18,m=36); block('jaw',h-[0,.112,-.006],I3,(.300,.100,.298),W,LT,(.3,.6,.5,.3),bev=.62,n=9,m=30)
q_.update(n_=18,m_=36); ringat(q_,.30,2.6); lineon(q_,[(.02,.86),(.045,.70),(.13,.66),(.20,.70)],2.4); lineon(q_,[(.50,.95),(.50,.60),(.50,.32)],2.2)
for g in(1,-1):
    e=h+[g*.078,.004,.0]; ex=nz(np.array([g*.20,.0,1.])); c=e+ex*.146
    lathe('eyeo',c,ex,[(-.02,.001),(-.02,.040),(.010,.040),(.014,.036),(.014,.030)],col='#55514b',mat='metal',W=W,m=26); lathe('eyein',c,ex,[(.006,.031),(.010,.030),(.010,.001)],col='#123c48',mat='toon',W=W,m=24); lathe('eyelight',c,ex,[(.011,.023),(.016,.018),(.018,.010),(.019,.001)],col='#a5f4ff',mat='plain',W=W,m=24)
    c=h+[g*.163,-.010,-.012]; x=np.array([g*1.,0,0]); lathe('earo',c,x,[(-.03,.001),(-.03,.062),(.006,.064),(.020,.058),(.020,.044)],col='#c4562a',mat='metal',W=W,m=30); lathe('earin',c,x,[(.012,.046),(.012,.001)],col='#4a4540',mat='metal',W=W,m=24)
rod('neck',at_['Neck']+[0,.040,0],(0,1,0),.050,.090,{'Neck':1.},DK,steps=4)
# ---- the body
t=at_['Spine2']; W=one('Spine2'); block('chest',t+[0,.044,.0],I3,(.330,.225,.245),W,LT,(.1,.2,.8,.8),bev=.52,taper=(.72,1.04),n=14,m=34); block('panel',t+[-.0,-.034,.106],I3,(.120,.062,.030),W,None,col='#5b5046',bev=.3); lathe('collar',at_['Neck']+[0,-.006,.0],(0,1,0),[(-.02,.001),(-.02,.085),(.004,.083),(.012,.070),(.012,.055)],col='#6d675e',mat='metal',W=W,m=28)
for k in range(3): pipe('vent',[t+[.074,.090-k*.013,.122],t+[.100,.090-k*.013,.116]],.0032,W,col='#2b2826',k=5,n=4)
for x,y in((-.08,.02),(-.105,.075),(.105,.02)): lathe('bolt',t+[x,y,.114],(x*.6,0,1),[(-.01,.012),(.006,.011),(.008,.007),(.008,.001)],col='#6d675e',mat='metal',W=W,m=12)
p=(at_['Spine']+at_['Spine1'])/2; rod('waist',p+[0,.01,0],(0,1,0),.072,.120,{'Spine':.5,'Spine1':.5},DK,steps=5)
H=at_['Hips']; W=one('Hips'); block('pelvis',H+[0,-.004,.0],I3,(.200,.110,.170),W,LT,(.2,.0,.6,.4),bev=.45,taper=(.66,1.02),n=10,m=26)
# ---- arms and legs
for s,g in(('Left',1),('Right',-1)):
    a,b,c=at_[s+'Arm'],at_[s+'ForeArm'],at_[s+'Hand']; u,U_=bone(s+'Arm',s+'ForeArm',(g,0,0)); f,F_=bone(s+'ForeArm',s+'Hand',(g,0,0)); WA,WF=one(s+'Arm'),one(s+'ForeArm'); X=np.array([g*1.,0,0])
    rod('sh',a-X*.050,X,.050,.070,{s+'Shoulder':.6,s+'Arm':.4},DK,steps=3); lathe('ball',a,X,[(-.045,.001),(-.045,.048),(-.02,.060),(.018,.060),(.036,.050),(.036,.034)],col='#bdb6a9',mat='metal',W=WA,m=28); lathe('balli',a,X,[(.034,.036),(.030,.030),(.030,.001)],col='#5a544d',mat='metal',W=WA,m=22)
    rod('ua',u(.6),U_[:,1],.022,.16,WA); block('uarm',u(.58),U_,(.062,.105,.066),WA,LT,(.1,.5,.4,.4),bev=.3,taper=(.86,1)); lathe('elb',b,X,[(-.036,.001),(-.036,.034),(-.012,.036),(-.012,.028),(.012,.028),(.012,.036),(.036,.034),(.036,.001)],col=M1,mat='metal',W={s+'Arm':.5,s+'ForeArm':.5},m=24)
    block('farm',f(.52),F_,(.108,.140,.108),WF,LT,(.5,.1,.45,.6),bev=.28,taper=(.86,1)); rod('wr',f(.94),F_[:,1],.026,.050,{s+'ForeArm':.5,s+'Hand':.5},DK,steps=2)
    m_=at_[s+'HandMiddle1']; al=nz(m_-c); sd=nz(at_[s+'HandIndex1']-at_[s+'HandPinky1']); sd=nz(sd-al*(sd@al)); nn=np.cross(sd,al); block('palm',c+al*.042,np.stack([sd,al,nn],1),(.070,.066,.036),one(s+'Hand'),LT,(.6,.5,.3,.3),bev=.36)
    for fn in('Index','Middle','Ring','Thumb'):
        ks=[1,2,3]; Pj=[at_[s+'Hand'+fn+str(k)] for k in ks]; Pj.append(Pj[2]+(Pj[2]-Pj[1])*.9)
        for k in range(3): d=Pj[k+1]-Pj[k]; L=np.linalg.norm(d); sf=np.stack([nz(np.cross(d,nn)),nz(d),nz(np.cross(np.cross(d,nn),d))],1); block('fin',(Pj[k]+Pj[k+1])/2,sf,(.019,L*.92,.021),one(s+'Hand'+fn+str(k+1)),None,col='#a7a095',mat='metal',bev=.42,n=6,m=10)
    hp,kn,an=at_[s+'UpLeg'],at_[s+'Leg'],at_[s+'Foot']; u,U_=bone(s+'UpLeg',s+'Leg',(g,0,0)); f,F_=bone(s+'Leg',s+'Foot',(g,0,0)); WU,WL=one(s+'UpLeg'),one(s+'Leg')
    lathe('hipj',hp,X,[(-.03,.001),(-.03,.046),(-.01,.054),(.022,.054),(.036,.046),(.036,.030)],col='#bdb6a9',mat='metal',W=WU,m=26); lathe('hipi',hp,X,[(.032,.032),(.030,.026),(.030,.001)],col='#5a544d',mat='metal',W=WU,m=20)
    rod('th',u(.6),U_[:,1],.024,np.linalg.norm(kn-hp)*.8,WU); block('thigh',u(.56),U_,(.080,np.linalg.norm(kn-hp)*.60,.088),WU,LT,(.0,.3,.4,.5),bev=.3,taper=(.86,1)); lathe('knee',kn,X,[(-.044,.001),(-.044,.036),(-.018,.040),(-.018,.030),(.018,.030),(.018,.040),(.044,.036),(.044,.001)],col=M1,mat='metal',W={s+'UpLeg':.5,s+'Leg':.5},m=24)
    L=np.linalg.norm(an-kn); block('shin',f(.50),F_,(.090,L*.66,.098),WL,LT,(.4,.2,.5,.6),bev=.28,taper=(1.04,.86)); lathe('ank',f(.92),X,[(-.040,.001),(-.040,.030),(.040,.030),(.040,.001)],col='#7a736a',mat='metal',W={s+'Leg':.5,s+'Foot':.5},m=20)
    fo=an*[1,0,1]; block('foot',fo+[0,.046,.020],I3,(.108,.092,.150),one(s+'Foot'),LT,(.1,.1,.5,.4),bev=.34,taper=(1,.62)); block('toe',fo+[0,.034,.108],I3,(.104,.066,.092),{s+'Foot':.4,s+'ToeBase':.6},LT,(.5,.5,.4,.3),bev=.34,taper=(1,.60)); block('sole',fo+[0,.006,.040],I3,(.112,.014,.210),one(s+'Foot'),None,col='#2e2b28',mat='toon',bev=.3)
C.views=dict(body=(80,660,350,930))
C.eye=1.1; take_head(); write(OUT)
