"""Fit reporting-gap probabilities on public aggregate transitions. No identity data."""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
def inputs():
    aug=json.loads((ROOT/'data/august.json').read_text())
    dec=json.loads((ROOT/'data/delhi.json').read_text())
    archive={}
    for series,dates in [(aug['series'],aug['dates']),([''.join('1' if n is not None else '0' for n in r['counts'][1::2]) for r in dec['rows']],dec['dates'])]:
        for i in range(3,len(dates)):
            table=[[0,0] for _ in range(8)]
            for bits in series:
                table[int(bits[i-3:i],2)][int(bits[i]=='0')]+=1
            archive[dates[i]]=table
    return archive

# The training block below also runs in a standalone Google Colab cell.
def estimate(history,method):
    if method=='Repeat last night':
        return [float(1-i%2) for i in range(8)]
    order,alpha,weight=method
    size=2**order
    counts=[[alpha,alpha] for _ in range(size)]
    for batch in history:
        for i,(seen,gap) in enumerate(batch):
            counts[i%size][0]+=seen
            counts[i%size][1]+=gap
    return [weight*counts[i%size][1]/sum(counts[i%size])+(1-weight)*(1-i%2) for i in range(8)]

def score(probs,counts):
    n=sum(map(sum,counts))
    loss=sum((p**2*a+(1-p)**2*b) for p,(a,b) in zip(probs,counts))/n
    positives=sum(b for a,b in counts)
    correct=sum(b if p>=.5 else a for p,(a,b) in zip(probs,counts))
    auc=sum(b*c*(1 if p>q else .5 if p==q else 0)
            for p,(a,b) in zip(probs,counts) for q,(c,d) in zip(probs,counts))/(positives*(n-positives))
    return dict(brier=round(loss,6),auc=round(auc,6),n=n,correct=correct,missing=positives)

def train(data):
    dates=sorted(data)
    assert len(dates)==10 and dates[-1]=='2026-12-18'
    methods={'Repeat last night':'Repeat last night'}
    for order in range(4):
        for a in [1,8,32]:
            for weight in [1,.25,.5,.75]:
                methods[f'{order} lag / prior {a} / blend {weight}']=(order,a,weight)
    trials={}
    for name,method in methods.items():
        folds=[]
        for date in dates[-3:-1]:
            probs=estimate([data[d] for d in dates if d<date],method)
            folds.append(score(probs,data[date])['brier'])
        trials[name]=folds
    name=min(trials,key=lambda key:sum(trials[key]))
    training=[data[d] for d in dates[:-1]]
    held=data[dates[-1]]
    probs=estimate(training,methods[name])
    result=dict(name=name,validation=trials,validationDates=dates[-3:-1],testDate=dates[-1],
                test=score(probs,held),baseline=score(estimate(training,'Repeat last night'),held),
                heldProbabilities=probs,deploy=estimate(list(data.values()),methods[name]),
                testHistory=held,examples=sum(sum(map(sum,batch)) for batch in data.values()))
    return result

def report(data):
    result=train(data)
    print('FROSTLINK - next-night missing reports')
    print(result['name'], '/', result['examples'], 'transitions')
    print('Held out:',result['testDate'],result['test'])
    print('Repeat:',result['baseline'])
    print('Deployment:',[round(x,6) for x in result['deploy']])
    return result

# Notebook boundary
if __name__=='__main__':
    archive=inputs()
    result=report(archive)
    (ROOT/'ml/reporting.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8',newline='\n')
    code=Path(__file__).read_text(encoding='utf8').split('# The training block')[1].split('def estimate',1)[1].split('# Notebook boundary')[0]
    code='def estimate'+code+'\narchive='+repr(archive)+'\nmodel=report(archive)\n'
    explain="""# FrostLink · which shelter reports might be missing?
The model estimates report gaps, never capacity, admission or demand. Data comes from the [DUSIB August table](https://delhishelterboard.in/occupancy-report/index-dt.php) and [December archive](https://www.delhishelterboard.in/occupancy-report/). Each date contains eight pairs of counts in binary order from 000 to 111. Each bit marks a report in the past three nights, oldest first. Within each pair the first number is reported and the second is missing on the target date. No names, locations, operator records, cloud credentials, audio or images are included.

Fit Bernoulli transition models with symmetric pseudocounts using successively longer lags and optional shrinkage toward persistence. The unblended model family initially lost to persistence. The December 18 result had been inspected before adding blends and is exploratory. Select by rolling Brier score on Dec 16 and 17, then test on Dec 18. Refit after evaluation. Repeated sites and reporting delays limit generalization. Python 3 CPU only. No downloads, network calls or Drive mounts."""
    nb={'nbformat':4,'nbformat_minor':5,'metadata':{'kernelspec':{'name':'python3','display_name':'Python 3'}},'cells':[
        {'cell_type':'markdown','id':'scope','metadata':{},'source':explain.splitlines(True)},
        {'cell_type':'code','id':'training','metadata':{},'execution_count':None,'outputs':[],'source':code.splitlines(True)}]}
    (ROOT/'ml/FrostLink_Training.ipynb').write_text(json.dumps(nb,indent=1)+'\n',encoding='utf8',newline='\n')
    checked={}
    exec(code,checked)
    assert checked['model']==result
