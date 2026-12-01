#!/usr/bin/env python3
"""Contrôle : les photos de dalles du site (img/pos-d) et du logiciel (tiles) doivent rester identiques.

Usage :  python3 tiles/verif-site.py [dossier-du-site]      (par défaut : ../site)

Ce que le script vérifie (code de sortie 1 au moindre écart) :
 1. chaque produit montré dans la mini-caisse du site (index.html + de/en/es/it) reçoit dans le logiciel
    EXACTEMENT la même image que sur le site (règles de nom TILE_RULES de app.js, comparaison de l'image) ;
 2. les quatre langues du site montrent les mêmes images, dans le même ordre ;
 3. chaque fichier de tiles/ est déclaré dans TILES (app.js) et chaque image déclarée existe ;
 4. aucune image du site n'est orpheline.
Il affiche aussi, par métier, combien de produits des modèles ont une photo.
Ce fichier n'est pas utilisé par l'appli : il sert à éviter les écarts entre le site et le logiciel."""
import json,os,re,subprocess,sys,tempfile
from PIL import Image
import numpy as np

ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else os.path.join(os.path.dirname(ROOT),'site')
# onglet de la mini-caisse du site -> métier (modèle) du logiciel
PANEL={'tramp-park':'parc-trampoline','tramp-bar':'parc-trampoline','tramp-event':'parc-trampoline','kart-sess':'karting','laser-sess':'laser-game','laser-extras':'laser-game','bowl-tarifs':'bowling','escape-tarifs':'escape-game','climb-tarifs':'salle-d-escalade','indoor-tarifs':'parc-indoor','accro-tarifs':'accrobranche','hair-prest':'coiffeur','beauty-prest':'institut-de-beaute','resto-carte':'restaurant','shop-art':'boutique'}
err=[]

def panels(path):
    h=open(path,encoding='utf-8').read()
    out={}
    for m in re.finditer(r'<div class="pg" data-act="[^"]+" data-cat="([^"]+)"[^>]*>(.*?)(?=<div class="pg"|<div class="pcat|$)',h,re.S):
        items=re.findall(r'data-n="([^"]*)"[^>]*>.*?<img src="/img/pos-d/([a-z0-9-]+)\.webp"',m.group(2),re.S)
        out[m.group(1)]=items
    return out

# --- 1. logiciel : règles de nom évaluées par node (le vrai code de app.js)
src=open(os.path.join(ROOT,'app.js'),encoding='utf-8').read()
def grab(start,end):
    i=src.index(start);j=src.index(end,i+len(start));return src[i:j]
code=';'.join([grab('const TILES={','\n'),grab('const TILE_RULES_V120=','\nconst TILE_RULES=['),grab('const TILE_RULES=[','\nconst tileKey'),grab('const tileKey=','\nconst TILE_POS')])
fr=panels(os.path.join(SITE,'index.html'))
unknown=[c for c in fr if c not in PANEL]
if unknown:err.append('onglets du site inconnus du script (à ajouter à PANEL) : %s'%unknown)
probe=[[c,PANEL.get(c,''),n] for c,items in fr.items() for n,_ in items]
tpl={}
for f in sorted(os.listdir(os.path.join(ROOT,'modeles'))):
    if f.endswith('.json'):
        d=json.load(open(os.path.join(ROOT,'modeles',f),encoding='utf-8'));tpl[d['id']]=[p['name'] for p in d['products']]
js="const S={settings:{tpl:{id:''}}};\n"+code+"\nconst P=%s,T=%s;\nconsole.log(JSON.stringify({site:P.map(x=>{const k=tileKey(x[2],x[1]);return k&&TILES[k]?[k,TILES[k]]:['','']}),tpl:Object.fromEntries(Object.entries(T).map(([t,L])=>[t,L.map(n=>tileKey(n,t)||'')])),files:Object.values(TILES)}));"%(json.dumps(probe,ensure_ascii=False),json.dumps(tpl,ensure_ascii=False))
with tempfile.NamedTemporaryFile('w',suffix='.js',delete=False,encoding='utf-8') as t:t.write(js)
r=subprocess.run(['node',t.name],capture_output=True,text=True);os.unlink(t.name)
if r.returncode:sys.exit('node a échoué : '+r.stderr[:600])
res=json.loads(r.stdout)

def feat(p):return np.asarray(Image.open(p).convert('RGB').resize((16,16),Image.LANCZOS),dtype=float).ravel()
k=0
for (c,tid,name),(key,file) in zip(probe,res['site']):
    site_img=[i for n,i in fr[c] if n==name][0]
    sp=os.path.join(SITE,'img','pos-d',site_img+'.webp')
    if not os.path.exists(sp):err.append('image du site absente : %s'%sp);continue
    if not file:err.append('%s › %s : le logiciel n\'a aucune photo (site : %s)'%(c,name,site_img));continue
    d=float(np.abs(feat(sp)-feat(os.path.join(ROOT,file))).mean())
    if d>3:err.append('%s › %s : image différente (site %s, logiciel %s, écart %.1f)'%(c,name,site_img,key,d))
    k+=1
print('1. %d / %d produits du site ont la même image dans le logiciel'%(k,len(probe)))

# --- 2. langues du site
for lang in ('de','en','es','it'):
    p=os.path.join(SITE,lang,'index.html')
    if not os.path.exists(p):err.append('page absente : '+p);continue
    o=panels(p)
    a={c:[i for _,i in v] for c,v in fr.items()};b={c:[i for _,i in v] for c,v in o.items()}
    if a!=b:err.append('%s/index.html : les images de la mini-caisse diffèrent de la version française'%lang)

# --- 3. fichiers de tiles/
decl={os.path.basename(f) for f in res['files']}
disk={f for f in os.listdir(os.path.join(ROOT,'tiles')) if f.endswith('.webp')}
for f in sorted(decl-disk):err.append('déclaré dans TILES mais absent de tiles/ : '+f)
for f in sorted(disk-decl):err.append('dans tiles/ mais non déclaré dans TILES : '+f)
print('3. %d images dans tiles/, %d déclarées'%(len(disk),len(decl)))

# --- 4. images du site orphelines
used={i for items in fr.values() for _,i in items}
site_files={f[:-5] for f in os.listdir(os.path.join(SITE,'img','pos-d')) if f.endswith('.webp')}
for f in sorted(site_files-used):err.append('image du site jamais affichée (orpheline) : img/pos-d/%s.webp'%f)
print('4. %d images du site, %d affichées'%(len(site_files),len(used)))

print('\nProduits des modèles avec une photo :')
for t,L in res['tpl'].items():print('   %-20s %3d / %3d'%(t,sum(1 for x in L if x),len(L)))
if err:
    print('\n%d ÉCART(S) :'%len(err))
    for e in err:print('  -',e)
    sys.exit(1)
print('\nTOUT OK : le site et le logiciel montrent les mêmes images.')
