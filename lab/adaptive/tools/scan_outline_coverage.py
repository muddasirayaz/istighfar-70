#!/usr/bin/env python3
"""Fast raw coverage diagnostic for the existing glyph dictionary. Not a shaping proof."""
import argparse,json,re,pathlib,sys

def scan(html,q):
    blocks=re.findall(r'<p\b[^>]*\bclass="[^"]*\bar\b[^"]*"[^>]*>([\s\S]*?)</p>',html)
    tokens=[t for b in blocks for t in re.sub(r'<[^>]+>',' ',b).strip().split() if re.search(r'[\u0600-\u06ff]',t)]
    unique=set(tokens);missing=sorted(unique-set(q['w']))
    return {'blocks':len(blocks),'token_occurrences':len(tokens),'unique_tokens':len(unique),'exact_unique_matches':len(unique)-len(missing),'exact_occurrence_matches':sum(t in q['w'] for t in tokens),'missing':missing,'glyphs':len(q['g']),'dictionary_entries':len(q['w']),'units_per_em':q['upem'],'limitations':'Raw regex, not canonical tokenizer; does not verify headings, context, kashida, punctuation, poetry, line breaking or glyph positions.'}

def main():
    p=argparse.ArgumentParser();p.add_argument('html',nargs='?');p.add_argument('glyphs',nargs='?');p.add_argument('--self-test',action='store_true');a=p.parse_args()
    if a.self_test:
        q={'w':{'سلام':'x'},'g':[],'upem':2048};h='<p class="ar">سلام <b>سلام</b> عليكم</p>';r=scan(h,q);assert r['blocks']==1 and r['token_occurrences']==3 and r['exact_occurrence_matches']==2 and r['missing']==['عليكم'];print('PASS: mixed coverage synthetic control');return
    if not a.html or not a.glyphs:p.error('html and glyphs required')
    print(json.dumps(scan(pathlib.Path(a.html).read_text(),json.loads(pathlib.Path(a.glyphs).read_text())),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
