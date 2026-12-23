for(const [k,...v] of [['city',560,81,-1840],['coast',-353,115,-2170,.34],['clouds',0,1010,-4900],['bridge',0,22,-3590],['ship',0,68,-11860],['ramp',-110,22,2730]]){
console.log(k,await p.evaluate(a=>survey(...a),v));await shot(k)}
console.log(await p.evaluate(()=>damageQA()))
