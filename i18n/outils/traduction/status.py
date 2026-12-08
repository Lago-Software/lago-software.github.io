# État d'avancement : python3 status.py
import json,os
H=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.abspath(os.path.join(H,'..','..'))
w=json.load(open(os.path.join(H,'work.json'),encoding='utf-8'))
for lang in ['es','de','it','pt','nl']:
    p=os.path.join(ROOT,f'{lang}.json')
    d=json.load(open(p,encoding='utf-8')) if os.path.exists(p) else {}
    first=next((i for i,k in enumerate(w) if k not in d),None)
    print(lang,sum(1 for k in w if k in d),'/',len(w),'| prochain lot :','—' if first is None else first//200)
