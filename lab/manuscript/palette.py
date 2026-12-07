"""Living Manuscript light model: the same pigments under four illuminants.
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
N = dict(paper='#121829', paper2='#0D1220', ink='#E2C67E', inkSoft='#C3B796', gold='#C9A452', goldHi='#F2DC97', red='#D9705A', rule='#E2C67E')
LIGHTS = {  # name: (CCT K, adaptation, exposure, azimuth deg [0=right,90=top], elevation deg, pigments)
  'dawn': (7600, .80, .97, 20, 28, P),
  'day':  (5600, .86, 1.00, 90, 55, P),
  'dusk': (3300, .78, .975, 160, 22, P),
  'night':(2500, .86, 1.00, 230, 35, N),
}
ROLES = [('ink','paper',7.0,'Arabic & body text (AAA)'),('ink','paper2',7.0,'text on shaded paper (AAA)'),
         ('inkSoft','paper',7.0,'transliteration & translation (AAA)'),('red','paper',4.5,'rubric labels (AA)'),
         ('gold','paper',3.0,'gilt rules & large numerals (non-text / large, AA)'),('rule','paper',7.0,'hairline ruling')]
out, report, ok = {}, [], True
for name,(T,ad,ex,az,el,pig) in LIGHTS.items():
    E=illum(T,ad); c={k:lit(v,E,ex) for k,v in pig.items()}
    c['az'],c['el']=az,el; out[name]=c
    for fg,bg,need,why in ROLES:
        r=cr(hx(c[fg]),hx(c[bg])); passed=r>=need; ok&=passed
        report.append(f"{name:6} {fg:7} on {bg:6} {r:5.2f}:1  need {need}  {'PASS' if passed else 'FAIL'}  {why}")
css=[]
for name,c in out.items():
    sel=f":root:not([data-light]),[data-light={name}]" if name=='day' else f"[data-light={name}]"
    css.append(f"{sel}{{--paper:{c['paper']};--paper-2:{c['paper2']};--ink:{c['ink']};--ink-soft:{c['inkSoft']};"
               f"--gold:{c['gold']};--gold-hi:{c['goldHi']};--red:{c['red']};--rule:{c['rule']};--az:{c['az']};--el:{c['el']}}}")
print('\n'.join(report)); print('ALL PASS' if ok else 'CONTRAST FAILURE')
json.dump(out, open(sys.argv[1] if len(sys.argv)>1 else '/dev/null','w'), indent=1)
open((sys.argv[2] if len(sys.argv)>2 else '/dev/null'),'w').write('\n'.join(css)+'\n')
sys.exit(0 if ok else 1)
