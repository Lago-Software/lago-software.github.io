# Affiche le lot N (200 textes) à traduire : python3 show.py N
import json,sys,os
H=os.path.dirname(os.path.abspath(__file__))
w=json.load(open(os.path.join(H,'work.json'),encoding='utf-8'));n=int(sys.argv[1]);S=int(sys.argv[2]) if len(sys.argv)>2 else 200
for i in range(n*S,min(len(w),(n+1)*S)): print(f"{i}|{w[i]}")
