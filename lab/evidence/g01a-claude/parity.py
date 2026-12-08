"""G4 — every text node of the pinned source <section id="daily-wird"> must appear verbatim
(after entity decoding, NBSP and all) in the candidate's text, in source order. usage: parity.py BLOB_HTML CANDIDATE"""
import sys, re, html, json
from html.parser import HTMLParser
class T(HTMLParser):
    def __init__(s): super().__init__(convert_charrefs=True); s.t=[]; s.skip=0
    def handle_starttag(s,t,a):
        if t in('script','style'): s.skip+=1
    def handle_endtag(s,t):
        if t in('script','style'): s.skip-=1
    def handle_data(s,d):
        if not s.skip and d.strip(): s.t.append(d.strip(' \t\r\n'))
def texts(h): p=T(); p.feed(h); return p.t
def run(src_html, cand_html):
    sec=re.search(r'<section id="daily-wird".*?</section>',src_html,re.S).group(0)
    want=texts(sec); got='\x00'.join(texts(cand_html))
    pos=0; miss=[]; order=True
    for w in want:
        i=got.find(w,pos)
        if i<0:
            if got.find(w)<0: miss.append(w)
            else: order=False
        else: pos=i+len(w)
    return {'sourceTexts':len(want),'missing':miss,'inOrder':order,'pass':not miss and order}
if __name__=='__main__':
    src=open(sys.argv[1],encoding='utf-8').read(); cand=open(sys.argv[2],encoding='utf-8').read()
    r=run(src,cand)
    # mutation controls: the check must fail when the candidate loses the NBSP or one Arabic mark
    nb=cand.replace('/ ʿ','/ ʿ'); r['control_nbsp_removed_fails']=not run(src,nb)['pass'] if nb!=cand else 'n/a (no NBSP in candidate)'
    mk=cand.replace('ٱلْعَظِيمَ','ٱلعَظِيمَ',1); r['control_mark_removed_fails']=not run(src,mk)['pass']
    print(json.dumps(r,ensure_ascii=True,indent=1)); sys.exit(0 if r['pass'] else 1)
