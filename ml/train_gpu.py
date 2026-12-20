"""Train a separate, deployable GPU candidate without modifying the baseline."""
import csv, hashlib, json, unicodedata, sys
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import f1_score, confusion_matrix
from sklearn.model_selection import StratifiedKFold
from cuda_driver import GPU

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'ml/landmarks.tsv'
DEST=ROOT/'ml/gpu'
CLASSES=10
EPOCHS=300
RATE=2.0
PENALTIES=(0.0005,0.002,0.01)
def norm(text):
    value=unicodedata.normalize('NFC',text.lower())
    return ' '.join(''.join(c if unicodedata.category(c)[0] in 'LM' else ' ' for c in value).split())
def features(text):
    text=' '+norm(text)+' '
    return [text[i:i+k] for k in (2,3,4) for i in range(len(text)-k+1)]
def design(texts):
    v=TfidfVectorizer(analyzer=features)
    return v,v.fit_transform(texts).toarray()
def load():
    seen=set()
    data={key:[] for key in ('train','validation','test')}
    with SOURCE.open(encoding='utf8',newline='') as f:
        for row in csv.DictReader(f,delimiter='\t'):
            for key in data:
                for phrase in row[key].split('|'):
                    if not phrase: continue
                    assert norm(phrase) and norm(phrase) not in seen
                    seen.add(norm(phrase))
                    data[key].append((phrase,int(row['target'])))
    return {k:(np.array([a for a,b in rows]),np.array([b for a,b in rows])) for k,rows in data.items()}

def reference(X,y,decay):
    """Float64 CPU audit of the GPU's 300 updates, never used to export weights."""
    A=np.column_stack([X,np.ones(len(y))])
    w=np.zeros((CLASSES,A.shape[1]))
    Y=np.eye(CLASSES)[y]
    for _ in range(EPOCHS):
        z=A@w.T
        p=np.exp(z-z.max(axis=1,keepdims=True))
        p/=p.sum(axis=1,keepdims=True)
        grad=(p-Y).T@A/len(y)
        grad[:,:-1]+=decay*w[:,:-1]
        w-=RATE*grad
    return w
def logits(v,w,text):
    return v.transform(text)@w[:,:-1].T+w[:,-1]

def decisions(z,minimum,gap):
    best=z.max(1)
    lead=best-np.partition(z,-2,axis=1)[:,-2]
    return np.where((best>=minimum)&(lead>=gap),z.argmax(1),-1)
def evaluate(y,p):
    wrong=int(np.sum((p!=-1)&(p!=y)))
    withheld=int(np.sum((p==-1)&(y!=-1)))
    return dict(n=len(p),correct=int((p==y).sum()),accuracy=float(np.mean(p==y)),
                macro_f1=float(f1_score(y,p,labels=np.arange(-1,10),average='macro',zero_division=0)),
                incorrect_suggestions=wrong,known_withheld=withheld,unknown_rejected=int(((p==-1)&(y==-1)).sum()),
                accepted=int((p>=0).sum()),accepted_correct=int(((p>=0)&(y==p)).sum()),cost=4*wrong+withheld)
def tune(z,y):
    # Match the original 4:1 penalty. Avoid test labels until the final model is fixed.
    key=None
    for m in range(1,81):
        for g in range(1,41):
            minimum,gap=m/20,g/40
            p=decisions(z,minimum,gap)
            cost=int(np.where(p==y,0,np.where(p==-1,1,4)).sum())
            rank=(cost,int(np.sum(p!=y)),-gap,-minimum)
            if key is None or rank<key:
                key=rank
                chosen=dict(minimum=minimum,gap=gap)
    return chosen,evaluate(y,decisions(z,**chosen))
def write(name,data,pretty=True):
    (DEST/name).write_text(json.dumps(data,indent=2 if pretty else None,separators=None if pretty else (',',':'),
                             ensure_ascii=False,allow_nan=False)+'\n',encoding='utf8')
def train(gpu):
    data=load()
    phrases,y=data['train']
    valid,truth=data['validation']
    v,X=design(phrases)
    fingerprint=hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    baseline=json.loads((ROOT/'ml/metrics.json').read_text())
    assert baseline['sha256']==fingerprint
    assert set(y)==set(range(CLASSES))
    runs=[]
    weights=[]
    for decay in PENALTIES:
        w,measure=gpu.fit(X,y,CLASSES,EPOCHS,RATE,decay)
        diff=float(np.max(np.abs(w-reference(X,y,decay))))
        if diff>1e-4: raise RuntimeError(f'CUDA/CPU weights differ by {diff}')
        limits,val=tune(logits(v,w,valid),truth)
        record=dict(l2=decay,thresholds=limits,validation=val,max_abs_weight_error=diff,**measure)
        print('Validation',decay,limits,val,'CPU delta',diff,flush=True)
        weights.append(w)
        runs.append(record)
    idx=min(range(len(runs)),key=lambda i:(runs[i]['validation']['cost'],-runs[i]['validation']['macro_f1']))
    chosen,w=runs[idx],weights[idx]
    # Closed-set diagnostic analogous to the previous benchmark. Refit vocabulary on each fold.
    folds=[]
    for tr,hold in StratifiedKFold(n_splits=5,shuffle=True,random_state=42).split(phrases,y):
        vec,A=design(phrases[tr])
        wf,_=gpu.fit(A,y[tr],CLASSES,EPOCHS,RATE,chosen['l2'])
        folds.append(float((logits(vec,wf,phrases[hold]).argmax(1)==y[hold]).mean()))
    model=dict(selected=dict(name='CUDA softmax v1',**chosen['thresholds']),features=v.get_feature_names_out().tolist(),
               idf=v.idf_.round(10).tolist(),weights=[[[int(j),float(row[j])] for j in np.flatnonzero(row)] for row in w[:,:-1]],
               classes=list(range(CLASSES)),bias=w[:,-1].tolist())
    # Record test metrics only for the selected checkpoint.
    test,target=data['test']
    p=decisions(logits(v,w,test),**chosen['thresholds'])
    result=evaluate(target,p)
    result['matrix']=confusion_matrix(target,p,labels=np.arange(-1,CLASSES)).tolist()
    report=dict(hardware=gpu.info,kernels=gpu.calls,source_sha256=fingerprint,feature_count=X.shape[1],
                train_examples=len(y),steps_per_fit=EPOCHS,learning_rate=RATE,grid=runs,selected_index=idx,
                closed_set_cv=dict(scores=folds,mean=float(np.mean(folds)),std=float(np.std(folds))),
                test=result,baseline_validation_cost=baseline['selected']['cost'],
                beats_validation_cost=bool(chosen['validation']['cost']<baseline['selected']['cost']))
    DEST.mkdir(exist_ok=True)
    write('model.json',model,False)
    write('predictions.json',[dict(text=str(t),label=int(a),prediction=int(b)) for t,a,b in zip(test,target,p)])
    report['model_sha256']=hashlib.sha256((DEST/'model.json').read_bytes()).hexdigest()
    write('metrics.json',report)
    print('Test', {k:b for k,b in result.items() if k!='matrix'})
    print('Selected',idx,'folds',folds,'kernel launches',gpu.calls,'loss',chosen['trace'])
if __name__=='__main__':
    gpu=GPU()
    try:
        print('Training on',gpu.info,flush=True)
        train(gpu)
    finally:
        gpu.close()
