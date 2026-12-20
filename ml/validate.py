"""Five-fold closed-set diagnostics on training aliases only. Never fits on test."""
import csv,json
from pathlib import Path
from sklearn.model_selection import StratifiedKFold
from sklearn.neighbors import KNeighborsClassifier
from sklearn.metrics import accuracy_score
from sklearn.pipeline import make_pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
import numpy as np
rows=list(csv.DictReader(Path('ml/landmarks.tsv').open(encoding='utf8'),delimiter='\t'))
phrases,labels=zip(*[(x,int(row['target'])) for row in rows for x in row['train'].split('|') if x])
X,y=np.array(phrases),np.array(labels)
scores=[]
for train,val in StratifiedKFold(n_splits=5,shuffle=True,random_state=42).split(X,y):
    pipeline=make_pipeline(TfidfVectorizer(analyzer='char',ngram_range=(2,4),preprocessor=lambda x:' '+x+' '),KNeighborsClassifier(n_neighbors=1,metric='cosine'))
    pipeline.fit(X[train],y[train])
    scores.append(float(accuracy_score(y[val],pipeline.predict(X[val]))))
report=dict(foldAccuracy=scores,mean=float(np.mean(scores)),stdev=float(np.std(scores)),classes=len(set(y)),trainPerClass=np.bincount(y).tolist())
Path('ml/cv.json').write_text(json.dumps(report,indent=2)+'\n')
print(report)
