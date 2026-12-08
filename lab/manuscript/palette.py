"""Living Manuscript light model: two materials (laid paper, indigo parchment) x four illuminants = eight appearances.
pigment (sRGB reflectance, as seen under D65) x illuminant (Planckian CCT, partially adapted) x exposure -> sRGB.
Asserts WCAG contrast for every text role. Output: CSS custom properties. Deterministic, no AI, no network."""
import json, sys

def s2l(c): c/=255; return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
def l2s(c): c=max(0.0,min(1.0,c)); v=12.92*c if c<=0.0031308 else 1.055*c**(1/2.4)-0.055; return round(v*255)
def hx(h): return [int(h[i:i+2],16) for i in (1,3,5)]
def tohex(rgb): return '#%02X%02X%02X'%tuple(rgb)
def lum(rgb): r,g,b=[s2l(c) for c in rgb]; return 0.2126*r+0.7152*g+0.0722*b
def cr(a,b): la,lb=lum(a),lum(b); return (max(la,lb)+0.05)/(min(la,lb)+0.05)

def cct_xy(T):  # Kim et al. 2002 Planckian locus approximation, 1667-25000K
    if T<=4000: x=-0.2661239e9/T**3-0.2343589e6/T**2+0.8776956e3/T+0.179910
    else:       x=-3.0258469e9/T**3+2.1070379e6/T**2+0.2226347e3/T+0.240390
    if T<=2222: y=-1.1063814*x**3-1.34811020*x**2+2.18555832*x-0.20219683
    elif T<=4000: y=-0.9549476*x**3-1.37418593*x**2+2.09137015*x-0.16748867
    else: y=3.0817580*x**3-5.87338670*x**2+3.75112997*x-0.37001483
    return x,y
def xy_lin(x,y):
    X,Y,Z=x/y,1.0,(1-x-y)/y
    r= 3.2406*X-1.5372*Y-0.4986*Z; g=-0.9689*X+1.8758*Y+0.0415*Z; b=0.0557*X-0.2040*Y+1.0570*Z
    return r,g,b
D65=xy_lin(*cct_xy(6504))
def illum(T, adapt):
    r,g,b=xy_lin(*cct_xy(T)); n=[r/D65[0],g/D65[1],b/D65[2]]; m=0.2126*n[0]+0.7152*n[1]+0.0722*n[2]
    n=[c/m for c in n]                                  # equal luminance, only colour of the light changes
    return [1+(c-1)*(1-adapt) for c in n]               # the reader's eye adapts most of the way

def lit(pig, E, k):  return tohex([l2s(s2l(c)*e*k) for c,e in zip(hx(pig),E)])

# Pigments as they are on the desk (D65 appearance). Day folio: laid paper, iron-gall ink, shell/leaf gold, vermilion.
P = dict(paper='#EFE6D3', paper2='#E6DAC3', ink='#231A12', inkSoft='#4A3D2E', gold='#94702E', goldHi='#E9CF86', red='#A8321F', rule='#2B2117')
# Night folio: indigo-dyed parchment written in gold (the Blue Qur'an's materials), silvered gloss for secondary lines.
N = dict(paper='#121829', paper2='#0D1220', ink='#E2C67E', inkSoft='#CABF9F', gold='#C9A452', goldHi='#F2DC97', red='#D9705A', rule='#E2C67E')
MATERIALS = {'paper': P, 'indigo': N}       # two folios; nothing on the page is coloured except by one of them under one light
LIGHTS = {  # name: (CCT K, eye adaptation, exposure after adaptation, azimuth deg [0=right, 90=top], elevation deg) - shared by every material
  'dawn':  (12000, .52, .94, 20, 28),
  'day':   (5600, .86, 1.00, 90, 55),
  'dusk':  (3300, .72, .975, 160, 22),
  'night': (2400, .84, .72, 230, 35),       # a lamp on the desk, low and warm
}
ROLES = [('ink','paper',7.0,'Arabic & body text (AAA)'),('ink','paper2',7.0,'text on shaded paper (AAA)'),
         ('inkSoft','paper',7.0,'transliteration & translation (AAA)'),('red','paper',4.5,'rubric labels (AA)'),
         ('gold','paper',3.0,'gilt rules & large numerals (non-text / large, AA)'),('rule','paper',7.0,'hairline ruling')]
out, report, ok = {}, [], True
for mat, pig in MATERIALS.items():
    for name,(T,ad,ex,az,el) in LIGHTS.items():
        E=illum(T,ad); c={k:lit(v,E,ex) for k,v in pig.items()}
        c['az'],c['el']=az,el; out[f'{mat}.{name}']=c
        for fg,bg,need,why in ROLES:
            r=cr(hx(c[fg]),hx(c[bg])); passed=r>=need; ok&=passed
            report.append(f"{mat:6} {name:6} {fg:7} on {bg:6} {r:5.2f}:1  need {need}  {'PASS' if passed else 'FAIL'}  {why}")
def lab(h):
    r,g,b=[s2l(c) for c in hx(h)]
    X=(0.4124*r+0.3576*g+0.1805*b)/0.95047; Y=0.2126*r+0.7152*g+0.0722*b; Z=(0.0193*r+0.1192*g+0.9505*b)/1.08883
    f=lambda v: v**(1/3) if v>0.008856 else 7.787*v+16/116
    return 116*f(Y)-16, 500*(f(X)-f(Y)), 200*(f(Y)-f(Z))
def de2000(a,b):
    import math
    L1,a1,b1=lab(a); L2,a2,b2=lab(b); C1=math.hypot(a1,b1); C2=math.hypot(a2,b2); Cm=(C1+C2)/2
    G=0.5*(1-math.sqrt(Cm**7/(Cm**7+25**7))); a1p,a2p=a1*(1+G),a2*(1+G); C1p,C2p=math.hypot(a1p,b1),math.hypot(a2p,b2)
    h1=math.degrees(math.atan2(b1,a1p))%360; h2=math.degrees(math.atan2(b2,a2p))%360
    dL=L2-L1; dC=C2p-C1p; dh=h2-h1
    if C1p*C2p==0: dh=0
    elif dh>180: dh-=360
    elif dh<-180: dh+=360
    dH=2*math.sqrt(C1p*C2p)*math.sin(math.radians(dh/2)); Lm=(L1+L2)/2; Cmp=(C1p+C2p)/2
    hm=(h1+h2)/2 if abs(h1-h2)<=180 else (h1+h2+360)/2
    T=1-0.17*math.cos(math.radians(hm-30))+0.24*math.cos(math.radians(2*hm))+0.32*math.cos(math.radians(3*hm+6))-0.20*math.cos(math.radians(4*hm-63))
    SL=1+0.015*(Lm-50)**2/math.sqrt(20+(Lm-50)**2); SC=1+0.045*Cmp; SH=1+0.015*Cmp*T
    RT=-2*math.sqrt(Cmp**7/(Cmp**7+25**7))*math.sin(math.radians(60*math.exp(-((hm-275)/25)**2)))
    return math.sqrt((dL/SL)**2+(dC/SC)**2+(dH/SH)**2+RT*(dC/SC)*(dH/SH))
SEEN = {'paper': 'paper', 'indigo': 'ink'}   # where a change of light is seen: the brightest pigment of each folio (paper; the gold ink on indigo)
for mat in MATERIALS:
    names=[n for n in LIGHTS]; key=SEEN[mat]
    for i in range(len(names)):
        for j in range(i+1,len(names)):
            e=de2000(out[f'{mat}.{names[i]}'][key],out[f'{mat}.{names[j]}'][key]); passed=e>=4.0; ok&=passed
            report.append(f"{mat:6} {key:5} {names[i]:5} vs {names[j]:5}  dE00 {e:5.1f}  need 4.0  {'PASS' if passed else 'FAIL'}  the lights must be told apart")
css=[]
for key,c in out.items():
    mat,name=key.split('.')
    sel=f"[data-folio={mat}][data-light={name}]" + (",:root:not([data-light])" if key=='paper.day' else "")
    css.append(f"{sel}{{--paper:{c['paper']};--paper-2:{c['paper2']};--ink:{c['ink']};--ink-soft:{c['inkSoft']};"
               f"--gold:{c['gold']};--gold-hi:{c['goldHi']};--red:{c['red']};--rule:{c['rule']};--az:{c['az']};--el:{c['el']}}}")
print('\n'.join(report)); print('ALL PASS' if ok else 'CONTRAST FAILURE')
json.dump(out, open(sys.argv[1] if len(sys.argv)>1 else '/dev/null','w'), indent=1)
open((sys.argv[2] if len(sys.argv)>2 else '/dev/null'),'w').write('\n'.join(css)+'\n')
sys.exit(0 if ok else 1)
