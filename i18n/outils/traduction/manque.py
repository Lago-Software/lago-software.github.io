# Affiche, dans le lot N (200 textes), ceux qui ne sont pas encore traduits dans i18n/<langue>.json :
#   python3 manque.py <langue> N [taille]     (même numérotation que show.py)
import json,sys,os
H=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.abspath(os.path.join(H,'..','..'))
w=json.load(open(os.path.join(H,'work.json'),encoding='utf-8'))
lang=sys.argv[1];n=int(sys.argv[2]);S=int(sys.argv[3]) if len(sys.argv)>3 else 200
p=os.path.join(ROOT,lang+'.json');d=json.load(open(p,encoding='utf-8')) if os.path.exists(p) else {}
k=0
for i in range(n*S,min(len(w),(n+1)*S)):
    if w[i] not in d: print(f"{i}|{w[i]}");k+=1
print(f"# lot {n} : {k} à traduire",file=sys.stderr)
