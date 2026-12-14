import json,sys,glob,collections
S=collections.Counter();P=collections.Counter();K=collections.Counter();n=0
for f in sys.argv[1:]:
  d=json.load(open(f))
  if 'present' not in d: continue
  S.update(d['shapes']);P.update(d['present']);K.update(d['kinds']);n+=1
tot=sum(K.values())
print('files',n,'first-violations',tot)
print('kinds',K.most_common(10))
rows=[(s,S[s],P[s],S[s]/P[s]) for s in P if P[s]>=0.02*max(P.values())]
rows.sort(key=lambda r:-r[3])
print('| shape | in first violation | candidates containing it | rate |'); print('|---|---|---|---|')
for s,a,b,r in rows[:12]: print(f'| {s} | {a} | {b} | {r:.2f} |')
print('lowest:',[(s,round(r,2)) for s,a,b,r in rows[-6:]])
