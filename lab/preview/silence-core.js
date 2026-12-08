const DURATION=180000;
function makeDeadline(now){return now+DURATION}
function remaining(deadline,now){return Number.isFinite(deadline)&&deadline>0?Math.max(0,Math.min(DURATION,deadline-now)):0}
function readDeadline(raw,now){try{const x=JSON.parse(raw);return x&&x.v===1&&Number.isFinite(x.end)&&x.end>0&&x.end<=now+DURATION?x.end:0}catch(e){return 0}}
function clockState(deadline,now){return deadline===0?'idle':remaining(deadline,now)>0?'running':'complete'}
