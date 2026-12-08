# Ajoute de nouveaux textes : python3 ajouter.py nouveaux.json
# nouveaux.json = {"texte français": {"en":"…","es":"…","de":"…","it":"…","pt":"…","nl":"…"}, …}
# → ajoute la clé à work.json (si absente) et la traduction à chaque i18n/<langue>.json existant (sans écraser l'existant).
# Penser aussi à supplement.json (outils/) si le texte est assemblé à l'exécution, puis : node i18n/outils/extraire.js
import json,sys,os,re
H=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.abspath(os.path.join(H,'..','..'))
new=json.load(open(sys.argv[1],encoding='utf-8'))
wp=os.path.join(H,'work.json');w=json.load(open(wp,encoding='utf-8'));have=set(w)
add=[k for k in new if k not in have];w+=add
json.dump(w,open(wp,'w',encoding='utf-8'),ensure_ascii=False,indent=0)
ph=lambda s:sorted(re.findall(r'\{\d+',s))
for lang in ['en','es','de','it','pt','nl']:
    p=os.path.join(ROOT,lang+'.json')
    if not os.path.exists(p):continue
    d=json.load(open(p,encoding='utf-8'));n=0
    for k,t in new.items():
        v=t.get(lang)
        if not v or k in d:continue
        if ph(k)!=ph(v) and not re.search(r'\{\d+\|',v):print('  ! variables',lang,k,'->',v)
        d[k]=v;n+=1
    open(p,'w',encoding='utf-8').write('{\n'+',\n'.join(json.dumps(k,ensure_ascii=False)+': '+json.dumps(v,ensure_ascii=False) for k,v in d.items())+'\n}\n')
    print(lang,'+',n)
print('work.json +',len(add),'→',len(w))
