# Fusionne les lots « id|traduction » (dossier TXT/<langue>/*.txt) dans i18n/<langue>.json, en conservant
# ce que le fichier contient déjà : python3 merge.py <langue> [nb_problèmes_à_afficher]
import json,sys,re,glob,os
H=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.abspath(os.path.join(H,'..','..'))
TXT=os.environ.get('LAGO_TXT','/tmp/i18nwork/L')
lang=sys.argv[1]
w=json.load(open(os.path.join(H,'work.json'),encoding='utf-8'))
p=os.path.join(ROOT,f'{lang}.json')
old=json.load(open(p,encoding='utf-8')) if os.path.exists(p) else {}
d={};bad=[]
for f in sorted(glob.glob(f'{TXT}/{lang}/*.txt')):
    for ln in open(f,encoding='utf-8').read().split('\n'):
        if not ln.strip(): continue
        m=re.match(r'^(\d+)\|(.*)$',ln)
        if not m: bad.append(('format',ln[:80]));continue
        i=int(m.group(1));v=m.group(2).strip()
        if i>=len(w): bad.append(('id',ln[:60]));continue
        d[i]=v
ph=lambda s:sorted(re.findall(r'\{\d+',s))
out=dict(old)
for i,v in d.items():
    k=w[i]
    kp=set(ph(k));vp=set(ph(v))
    if not vp<=kp: bad.append(('ph+',i,k[:60],v[:80]))
    miss=[q for q in kp-vp if not re.search(r'[A-Za-zÀ-ÿ)]\{'+q[1:]+r'\}',k) and not re.search(q+r'\|',v)]
    if miss: bad.append(('ph-',i,k[:60],v[:80],miss))
    rest=re.sub(r'\{\d+\|[^{}|]*\|[^{}|]*\}','',v);rest=re.sub(r'\{\d+\}','',rest)
    if '{' in rest or '}' in rest or ('|' in rest.replace(' | ','') and '|' not in k): bad.append(('syntaxe',i,k[:50],v[:90]))
    out[k]=v
with open(p,'w',encoding='utf-8') as f:
    f.write('{\n'+',\n'.join(json.dumps(k,ensure_ascii=False)+': '+json.dumps(v,ensure_ascii=False) for k,v in out.items())+'\n}\n')
n=sum(1 for k in w if k in out)
print(lang,n,'/',len(w),'| problèmes :',len(bad))
for b in bad[:int(sys.argv[2]) if len(sys.argv)>2 else 15]: print(' ',b)
