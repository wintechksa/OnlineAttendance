// Pure daily calculation; all durations are integer minutes, local Saudi time.
export const BASIC_LIMIT = Object.freeze({ Workers: 480, Staff: 600, Safety: 720 });
export const DEPARTMENTS = Object.freeze(["ADMIN","BUS DRIVER","CONSTRUCTION","DRIVERS","EQUIPMENT","QA/QC","SAFETY","HDEC","MARJAN"]);
function minute(s) {
  if (typeof s !== "string" || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s)) throw Error("Invalid time");
  const [h,m]=s.split(":").map(Number); return h*60+m;
}
function validDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error("Invalid date");
  const d=new Date(date+"T00:00:00Z");
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==date) throw Error("Invalid date");
  return d;
}
const review = reason => ({status:"review",reason,basic:null,ot:null,total:null});
export function calculateDay({date,category,punches,breakStart,breakEnd,holiday=false}) {
  const d=validDate(date);
  if (!Object.hasOwn(BASIC_LIMIT,category)) throw Error("Invalid category");
  if (typeof holiday !== "boolean") throw Error("Invalid holiday setting");
  if (!Array.isArray(punches) || ![2,4].includes(punches.length)) return review("Missing or extra punches");
  const b0=minute(breakStart), b1=minute(breakEnd);
  if (b1<=b0) throw Error("Invalid break");
  const ts=[];
  for (let i=0;i<punches.length;i++) {
    const p=punches[i];
    if (!p || p.type !== (i%2===0?"IN":"OUT")) return review("Unexpected IN/OUT sequence");
    try { ts.push(minute(p.time)); } catch { return review("Invalid punch time"); }
    if(i && ts[i]<=ts[i-1]) return review("Duplicate, out-of-order or overnight punch");
  }
  // For both two- and four-punch shifts, deduct only the overlap between
  // each actual IN/OUT work interval and the scheduled break. A recorded
  // out-of-office break is already excluded from the interval sum.
  let total=0;
  for(let i=0;i<ts.length;i+=2){
    total += ts[i+1]-ts[i]-Math.max(0,Math.min(ts[i+1],b1)-Math.max(ts[i],b0));
  }
  const basic=(holiday||d.getUTCDay()===5)?0:Math.min(BASIC_LIMIT[category],total);
  return {status:"ready",basic,ot:total-basic,total,
    amIn:punches[0].time,amOut:punches.length===4?punches[1].time:null,
    pmIn:punches.length===4?punches[2].time:null,pmOut:punches.at(-1).time};
}
