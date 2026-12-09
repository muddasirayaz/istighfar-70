"""Lighting module: the original's own pigments (its day tokens) seen under the hour's light.
Each token is treated as a pigment's appearance under day light (5600 K); dawn/dusk/night re-light it by the ratio of
the illuminants (Planckian CCT, partially adapted eye) and an exposure. Day is the original, byte for byte.
Gates: a role at AAA by day (>= 7) stays AAA; any other role stays at AA (3 for large gold) and within 0.3 of its day value;
the hours must be told apart (CIEDE2000 >= 4 on the page's dominant surface). Emits CSS (+ JSON report).
Model and colour science from lab/manuscript/palette.py (C01). Deterministic; no network."""
import json, math, re, sys
def s2l(c): c/=255; return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
def l2s(c): c=max(0.0,min(1.0,c)); v=12.92*c if c<=0.0031308 else 1.055*c**(1/2.4)-0.055; return round(v*255)
def hx(h): return [int(h[i:i+2],16) for i in (1,3,5)]
def tohex(rgb): return '#%02X%02X%02X'%tuple(rgb)
def lum(rgb): r,g,b=[s2l(c) for c in rgb]; return 0.2126*r+0.7152*g+0.0722*b
def cr(a,b): la,lb=lum(hx(a)),lum(hx(b)); return (max(la,lb)+0.05)/(min(la,lb)+0.05)
def cct_xy(T):
    if T<=4000: x=-0.2661239e9/T**3-0.2343589e6/T**2+0.8776956e3/T+0.179910
    else:       x=-3.0258469e9/T**3+2.1070379e6/T**2+0.2226347e3/T+0.240390
    if T<=2222: y=-1.1063814*x**3-1.34811020*x**2+2.18555832*x-0.20219683
    elif T<=4000: y=-0.9549476*x**3-1.37418593*x**2+2.09137015*x-0.16748867
    else: y=3.0817580*x**3-5.87338670*x**2+3.75112997*x-0.37001483
    return x,y
def xy_lin(x,y):
    X,Y,Z=x/y,1.0,(1-x-y)/y
    return 3.2406*X-1.5372*Y-0.4986*Z, -0.9689*X+1.8758*Y+0.0415*Z, 0.0557*X-0.2040*Y+1.0570*Z
D65=xy_lin(*cct_xy(6504))
def illum(T, adapt):
    r,g,b=xy_lin(*cct_xy(T)); n=[r/D65[0],g/D65[1],b/D65[2]]; m=0.2126*n[0]+0.7152*n[1]+0.0722*n[2]
    return [1+(c/m-1)*(1-adapt) for c in n]
def lab(h):
    r,g,b=[s2l(c) for c in hx(h)]
    X=(0.4124*r+0.3576*g+0.1805*b)/0.95047; Y=0.2126*r+0.7152*g+0.0722*b; Z=(0.0193*r+0.1192*g+0.9505*b)/1.08883
    f=lambda v: v**(1/3) if v>0.008856 else 7.787*v+16/116
    return 116*f(Y)-16, 500*(f(X)-f(Y)), 200*(f(Y)-f(Z))
def de2000(a,b):
    L1,a1,b1=lab(a); L2,a2,b2=lab(b); C1=math.hypot(a1,b1); C2=math.hypot(a2,b2); Cm=(C1+C2)/2
    G=0.5*(1-math.sqrt(Cm**7/(Cm**7+25**7))); a1p,a2p=a1*(1+G),a2*(1+G); C1p,C2p=math.hypot(a1p,b1),math.hypot(a2p,b2)
    h1=math.degrees(math.atan2(b1,a1p))%360; h2=math.degrees(math.atan2(b2,a2p))%360; dL=L2-L1; dC=C2p-C1p; dh=h2-h1
    if C1p*C2p==0: dh=0
    elif dh>180: dh-=360
    elif dh<-180: dh+=360
    dH=2*math.sqrt(C1p*C2p)*math.sin(math.radians(dh/2)); Lm=(L1+L2)/2; Cmp=(C1p+C2p)/2
    hm=(h1+h2)/2 if abs(h1-h2)<=180 else (h1+h2+360)/2
    T=1-0.17*math.cos(math.radians(hm-30))+0.24*math.cos(math.radians(2*hm))+0.32*math.cos(math.radians(3*hm+6))-0.20*math.cos(math.radians(4*hm-63))
    SL=1+0.015*(Lm-50)**2/math.sqrt(20+(Lm-50)**2); SC=1+0.045*Cmp; SH=1+0.015*Cmp*T
    RT=-2*math.sqrt(Cmp**7/(Cmp**7+25**7))*math.sin(math.radians(60*math.exp(-((hm-275)/25)**2)))
    return math.sqrt((dL/SL)**2+(dC/SC)**2+(dH/SH)**2+RT*(dC/SC)*(dH/SH))

# The original's own day tokens (weekly-awraad/index.html, 98dfcec): light theme and dark theme.
TOK = ['paper','paper-light','paper-edge','ink','ink-soft','ink-mid','ink-faint','gold','gold-light','gold-dark','ruling','teal','lapis','lapis-light','lapis-dark']
def tokens(html, sel):
    css='\n'.join(re.findall(r'<style[^>]*>(.*?)</style>',html,re.S)); m=re.search(sel+r'\s*\{([^{}]*)\}',css)
    v=dict(re.findall(r'--([\w-]+)\s*:\s*([^;]+);',m.group(1))); return {k:v[k].strip() for k in TOK+['gold-faint']}
# Lights relative to the day. (CCT K, eye adaptation, exposure). Day = (5600, .86, 1.0): the original.
LIGHTS = {'dawn': (12000, .52, .96), 'day': (5600, .86, 1.00), 'dusk': (3300, .78, .985), 'night': (2400, .84, .83)}
DARK_EXPOSURE = {'dawn': 1.0, 'day': 1.0, 'dusk': 1.0, 'night': .97}   # the dark page is the room at night already: only its tint turns
ROLES = [('ink','paper','body & Arabic'),('ink','paper-light','body on light paper'),('ink-soft','paper','transliteration'),('ink-mid','paper','secondary'),
         ('ink-faint','paper','faint labels'),('gold-dark','paper','gilt text'),('gold','paper','gold numerals (large)'),('ruling','paper','rubric rule'),('lapis','paper','lapis labels')]
AA = {'gold': 3.0}
def gate(T0, fg, bg):
    r0=cr(T0[fg],T0[bg]); aa=AA.get(fg,4.5); return 7.0 if r0>=7.0 else (max(aa, r0-0.3) if r0>=aa else r0-0.3)
def relight(c, T, ad, ex, base):
    E=illum(T,ad); B=illum(*base); return tohex([l2s(s2l(v)*e/b*ex) for v,e,b in zip(hx(c),E,B)])
def build(orig_html):
    light=tokens(orig_html, r'/\* Layout: single-column folio with jadwal ruling, Kindle reading mechanics \*/\s*:root')
    dark=tokens(orig_html, r':root\[data-theme="dark"\]')
    out, rep, ok = {}, [], True
    for th, T0 in (('light', light), ('dark', dark)):
        for p,(T,ad,ex) in LIGHTS.items():
            if p=='day': out[f'{th}.day']={k:T0[k] for k in TOK}; continue
            e=ex if th=='light' else DARK_EXPOSURE[p]
            # the lamp: the paper takes the light's exposure; the written pigments are held to the day's legibility by the
            # smallest change of their own exposure that clears every gate (darker ink on a dimmer page, brighter on a dark one)
            for k_ in [1 + i * (-.01 if th == 'light' else .01) for i in range(0, 41)]:
                c={k:relight(T0[k],T,ad,e*(1 if k.startswith('paper') else k_),(5600,.86)) for k in TOK}
                if all(cr(c[fg],c[bg]) >= gate(T0, fg, bg) - 1e-9 for fg,bg,_ in ROLES): break
            out[f'{th}.{p}']=c; out[f'{th}.{p}']['_k']=round(k_,2)
        for p in LIGHTS:
            c=out[f'{th}.{p}']
            for fg,bg,why in ROLES:
                r=cr(c[fg],c[bg]); r0=cr(T0[fg],T0[bg]); need=gate(T0, fg, bg)
                passed=r>=need-1e-9; ok&=passed; rep.append(dict(theme=th,hour=p,role=f'{fg} on {bg}',ratio=round(r,2),day=round(r0,2),need=round(need,2),passed=passed,why=why))
        seen='paper' if th=='light' else 'ink'
        for p in ('dawn','dusk','night'):
            d=de2000(out[f'{th}.day'][seen],out[f'{th}.{p}'][seen]); passed=d>=4.0; ok&=passed
            rep.append(dict(theme=th,hour=p,role=f'{seen} vs day dE00',ratio=round(d,1),need=4.0,passed=passed,why='the hour must be seen'))
    return out, rep, ok, light, dark
def faint(base_rgba, newgold):
    a=re.search(r'rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\)',base_rgba).group(1); r,g,b=hx(newgold); return f'rgba({r},{g},{b},{a})'
# ── the paper's ambient layers (mottle, foxing, stain) are pre-blended against the solid page colour in the render-salvage
#    copy (no per-frame blend). When the lamp relights the paper, they are pre-blended again against that hour's paper, with the
#    same exact formulas: multiply (light theme) and soft-light (dark theme), per channel, in sRGB as CSS blends.
FOX_A, FOX_B = '#8B7355', '#7A6B50'
def _sl_D(b): return ((16*b-12)*b+4)*b if b<=.25 else b**.5
def _softlight(cs, cb): return cb-(1-2*cs)*cb*(1-cb) if cs<=.5 else cb+(2*cs-1)*(_sl_D(cb)-cb)
def ambient(th, paper):
    P=[v/255 for v in hx(paper)]
    if th=='light': blend=lambda s: [s[i]*P[i] for i in range(3)]
    else: blend=lambda s: [_softlight(s[i], P[i]) for i in range(3)]
    pre=lambda h: '#'+''.join(f'{round(v*255):02X}' for v in blend([x/255 for x in hx(h)]))
    if th=='light': fn=''.join(f'<feFunc{ch} type="linear" slope="{P[i]:.6f}"/>' for i,ch in enumerate('RGB'))
    else: fn=''.join(f'<feFunc{ch} type="table" tableValues="{P[i]*P[i]:.6f} {P[i]:.6f} {_sl_D(P[i]):.6f}"/>' for i,ch in enumerate('RGB'))
    return pre(FOX_A), pre(FOX_B), fn
MOTTLE = '<feTurbulence type="fractalNoise" baseFrequency="0.04 0.03" numOctaves="2" seed="17" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>'
def filters(out):
    return ''.join(f'<filter id="m-{th[0]}-{p}">{MOTTLE}<feComponentTransfer color-interpolation-filters="sRGB">{ambient(th, out[f"{th}.{p}"]["paper"])[2]}</feComponentTransfer></filter>'
                   for p in ('dawn','dusk','night') for th in ('light','dark'))
def css(out, light, dark):
    L=[]
    for p in ('dawn','dusk','night'):
        for th, sels in (('light', [f'html[data-mod-light][data-hour="{p}"][data-theme="light"]', None]), ('dark', [f'html[data-mod-light][data-hour="{p}"][data-theme="dark"]', None])):
            c=out[f'{th}.{p}']; base=light if th=='light' else dark
            decl=' '.join(f'--{k}:{c[k]};' for k in TOK if not k.startswith('_'))+f" --gold-faint:{faint(base['gold-faint'], c['gold'])}; background:{c['paper']};"
            fa, fb, _ = ambient(th, c['paper']); decl += f" --rs-a:{fa}; --rs-b:{fb}; --rs-mottle:url(#m-{th[0]}-{p});"
            L.append(f'{sels[0]} {{ {decl} }}')
            if th=='light': L.append(f'@media not (prefers-color-scheme: dark) {{ html[data-mod-light][data-hour="{p}"]:not([data-theme="dark"]) {{ {decl} }} }}')
            else: L.append(f'@media (prefers-color-scheme: dark) {{ html[data-mod-light][data-hour="{p}"]:not([data-theme="light"]) {{ {decl} }} }}')
    return '\n'.join(L)
if __name__=='__main__':
    html=open(sys.argv[1],encoding='utf-8').read(); out, rep, ok, light, dark = build(html)
    for r in rep:
        if not r['passed'] or '--v' in sys.argv: print(r)
    print(json.dumps({k:{t:out[k].get(t) for t in ('paper','ink','gold','_k')} for k in out}))
    print('ALL GATES PASS' if ok else 'GATES FAIL'); sys.exit(0 if ok else 1)
