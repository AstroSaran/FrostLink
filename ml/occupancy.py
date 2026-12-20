"""One-step night occupancy estimates. Never infer free space from these data."""
import json, hashlib
from pathlib import Path
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/delhi.json'

def examples(report, index):
    result = []
    for row in report['rows']:
        values = row['counts'][1::2]
        window = values[index-3:index+1]
        if row['capacity']<=0 or None in window:
            continue
        a,b,c,target = window
        result.append((row['id'],[c,b,a],target))
    return result

def score(actual,pred):
    err = np.abs(pred-actual)
    return {'n':len(pred),'mae':round(float(mean_absolute_error(actual,pred)),4),
            'rmse':round(float(np.sqrt(mean_squared_error(actual,pred))),4),
            'within5':int(np.sum(err<=5)),'p90':round(float(np.percentile(err,90)),3)}

def main():
    report=json.loads(SOURCE.read_text(encoding='utf8'))
    dates=report['dates']
    assert len(dates)==7 and len(set(dates))==7
    assert len({r['id'] for r in report['rows']})==383
    assert sum(r['capacity'] for r in report['rows'])==report['sums'][0]
    for j in range(14):
        values=[r['counts'][j] for r in report['rows'] if r['counts'][j] is not None]
        assert len(values)==report['received'][j] and sum(values)==report['sums'][j+1]
    def xy(days):
        rows=[record for day in days for record in examples(report,day)]
        return np.array([r[1] for r in rows],float),np.array([r[2] for r in rows],float)
    def fit(days):
        x,y=xy(days)
        out={'Previous night':([1.,0.,0.],0.),'Three-night mean':([1/3]*3,0.)}
        for alpha in (1,100,1000):
            model=Ridge(alpha=alpha,positive=True).fit(x,y)
            out['Ridge '+str(alpha)]=(model.coef_.tolist(),float(model.intercept_))
        return out
    def predict(x,params):
        weights,intercept=params
        return np.maximum(0,np.floor(x@np.array(weights)+intercept+0.5))
    metrics={}
    for end in [4,5]:
        train=list(range(3,end))
        x,y=xy([end])
        for name,params in fit(train).items():
            metrics.setdefault(name,[]).append(score(y,predict(x,params)))
    best=min(metrics,key=lambda name:np.average([s['mae'] for s in metrics[name]],weights=[s['n'] for s in metrics[name]]))
    # Freeze selection before reading the 18th as a target.
    fixed=fit([3,4,5])
    x,y=xy([6])
    pred=predict(x,fixed[best])
    hold=score(y,pred)
    audit=[{'id':r[0],'observed':int(a),'forecast':int(p)} for r,a,p in zip(examples(report,6),y,pred)]
    deploy=fit([3,4,5,6])[best]
    out={'model':best,'weights':deploy[0],'intercept':deploy[1],'trainRows':len(xy([3,4,5,6])[0]),
         'sourceHash':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
         'validationDates':dates[4:6],'validation':metrics,'testDate':dates[6],
         'test':hold,'previousNightTest':score(y,x[:,0]),
         'testParameters':fixed[best],'trainedThrough':dates[-1]}
    for filename,data in [('outlook.json',out),('occupancy_test.json',audit)]:
        (ROOT/'ml'/filename).write_text(json.dumps(data,indent=2,allow_nan=False)+'\n',encoding='utf8',newline='\n')
    print(json.dumps(out))
if __name__=='__main__':
    main()
