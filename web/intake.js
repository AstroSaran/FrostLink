// Offline phrase suggestions. Keep names, raw text and audio out of dispatch records.
function parseIntake(raw){
 const phrase=raw.normalize('NFC').toLowerCase().replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406)).replace(/[௦-௯]/g,c=>String(c.charCodeAt(0)-3046))
 const landmarks=['old delhi|पुरानी दिल्ली|பழைய டெல்லி','kashm|कश्मीरी गेट|காஷ்மீர்','red fort|लाल किला|लाल किले|செங்கோட்டை','new delhi|नई दिल्ली|புது டெல்லி','chandni|चांदनी|சாந்தினி','delhi gate|दिल्ली गेट|டெல்லி கேட்','yamuna|यमुना|யமுனா','connaught|कनॉट|கனாட்','civil lines|सिविल लाइंस|சிவில் லைன்ஸ்','jama masjid|जामा मस्जिद|ஜாமா மஸ்ஜித்']
 const locations=landmarks.flatMap((x,i)=>new RegExp(x).test(phrase)?[i]:[])
 const words=['one|एक|ஒரு|ஒருவர்','two|दो|இரண்டு|இருவர்','three|तीन|மூன்று','four|चार|நான்கு','five|पाँच|पांच|ஐந்து','six|छह|ஆறு','seven|सात|ஏழு','eight|आठ|எட்டு','nine|नौ|ஒன்பது','ten|दस|பத்து','eleven|ग्यारह|பதினொன்று','twelve|बारह|பன்னிரண்டு']
 const counts=phrase.split(/[^\p{L}\p{M}\d]+/u).map(t=>/^\d+$/.test(t)?Number(t):words.findIndex(w=>w.split('|').includes(t))+1).filter(n=>n>0)
 const ambiguous=/\b(no|never|without|not)\b|नहीं|नही|வேண்டாம்|இல்லை/.test(phrase)
 const people=counts.length===1&&counts[0]<=12?counts[0]:''
 const predict=typeof module==='undefined'?predictLandmark:require('./recognize').predictLandmark
 const result=predict(raw)
 const conflict=locations.length>1||(locations.length===1&&result.place>=0&&result.place!==locations[0])
 const place=conflict?'':locations.length===1?locations[0]:result.place<0?'':result.place
 return {place,people,ml:result,method:place===''?'manual':locations.length===1?'dictionary':'model',
  family:!ambiguous&&/family|परिवार|குடும்ப/.test(phrase),
  accessible:!ambiguous&&/wheelchair|step.free|व्हीलचेयर|சக்கர/.test(phrase),
  urgent:!ambiguous&&/urgent|तुरंत|அவசர/.test(phrase),
  review:ambiguous||place===''||!people}
}
if(typeof module!=='undefined')module.exports={parseIntake}
