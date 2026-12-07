// Pure packet state machine. Caller supplies verified remote checkpoint and clock.
function transition(state,cmd,now){
 const s=JSON.parse(JSON.stringify(state));const p=s.packets.find(x=>x.id===cmd.id);
 const fail=m=>{throw Error(m)};const check=(c,m)=>{if(!c)fail(m)};
 check(p,"Unknown packet");check(Number.isSafeInteger(now)&&now>=0,"Invalid clock");
 const validSha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 const note=x=>typeof x==="string"&&x.trim().length>=8&&x.length<=4000;
 const active=p.lease&&p.lease.until>now;
 if(cmd.op==="claim"){
   check(p.state==="ready"||p.state==="active"&&!active,"Packet is not claimable");
   check((p.depends||[]).every(id=>s.packets.some(x=>x.id===id&&x.state==="accepted")),"Dependency not accepted");
   check(/^(Claude|Gemini|ChatGPT|Codex)$/.test(cmd.actor),"Unknown agent");
   check(/^[a-f0-9]{16}$/.test(cmd.token),"Invalid lease token");
   check(!s.packets.some(x=>(x.attempts||[]).some(a=>a.token===cmd.token)),"Token already used");
   const parent=p.baseFrom?s.packets.find(x=>x.id===p.baseFrom)?.checkpoint?.sha:p.base;
   const start=p.checkpoint?.sha||parent;check(validSha(start),"No verified starting commit");
   const branch="lab/work/"+p.id.toLowerCase()+"/"+cmd.token;
   p.attempts=p.attempts||[];p.attempts.push({token:cmd.token,actor:cmd.actor,branch,start,at:now});
   p.lease={actor:cmd.actor,token:cmd.token,branch,until:now+s.leaseMs,start};p.state="active";
 }else if(cmd.op==="review"){
   check(p.state==="review"&&p.checkpoint,"No submitted checkpoint");
   check(cmd.actor==="ChatGPT"||cmd.actor==="Coordinator","Coordinator review required");
   check(note(cmd.note),"Review evidence required");
   check(cmd.verdict==="accept"||cmd.verdict==="reject","Invalid verdict");
   p.review={actor:cmd.actor,verdict:cmd.verdict,note:cmd.note,at:now,sha:p.checkpoint.sha};
   p.state=cmd.verdict==="accept"?"accepted":"ready";
 }else{
   check(p.state==="active"&&active,"Lease absent or expired");
   check(p.lease.actor===cmd.actor&&p.lease.token===cmd.token,"Stale or wrong lease");
   if(cmd.op==="checkpoint"||cmd.op==="finish"){
     check(validSha(cmd.sha)&&cmd.branch===p.lease.branch,"Invalid checkpoint branch or SHA");
     check(note(cmd.next)&&note(cmd.evidence),"Next action and evidence required");
     p.checkpoint={sha:cmd.sha,branch:cmd.branch,actor:cmd.actor,token:cmd.token,next:cmd.next,evidence:cmd.evidence,at:now};
     if(cmd.op==="finish"){p.state="review";delete p.lease}
   }else if(cmd.op==="yield"){
     check(note(cmd.note),"Reason required");p.lastYield={actor:cmd.actor,note:cmd.note,at:now};p.state="ready";delete p.lease;
   }else fail("Unknown operation");
 }
 return s;
}
module.exports={transition};
