// DUSIB code, short label, published capacity, 17 Dec 2026 night count,
// approximate pin, then DEMO ONLY: free beds, age (min), family, step-free.
const rows = [
  ['011','Fatehpuri Station',450,320,28.6603,77.2225,21,76,true,true],
  ['252','Dangal Maidan',100,23,28.6579,77.2299,8,3,true,true],
  ['027','Kashmere Gate',100,12,28.6688,77.227,12,8,false,true],
  ['098','Yamuna Bazar',50,24,28.6618,77.248,1,5,false,false],
  ['113','Jama Masjid',50,25,28.6508,77.233,6,6,true,true],
  ['007','Lahori Gate',350,124,28.659,77.2127,0,4,false,true],
  ['025','Ajmere Gate',120,18,28.6432,77.2226,15,18,true,false],
  ['176','Asaf Ali Road',290,70,28.6417,77.236,5,null,false,true],
  ['059','Majnu ka Tilla',100,23,28.699,77.228,10,10,true,true],
  ['104','Bangla Sahib',50,37,28.626,77.209,7,12,false,true]
]
const shelters = rows.map(([id,name,capacity,history,lat,lng,free,age,familySpace,stepFree]) =>
  ({id,name,capacity,history,lat,lng,free,age,familySpace,stepFree}))
const places = [
  ['Old Delhi Railway Station',28.6617,77.225],
  ['Kashmere Gate ISBT',28.667,77.2308],
  ['Red Fort',28.6559,77.2401],
  ['New Delhi Railway Station',28.6429,77.2193],
  ['Chandni Chowk',28.6565,77.226],
  ['Delhi Gate',28.6404,77.241],
  ['Yamuna Bazar',28.663,77.245],
  ['Connaught Place',28.6315,77.2167],
  ['Civil Lines',28.681,77.222],
  ['Jama Masjid',28.6503,77.2334]
].map(([name,lat,lng])=>({name,lat,lng}))
module.exports={shelters,places}
