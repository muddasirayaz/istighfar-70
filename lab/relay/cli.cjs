#!/usr/bin/env node
const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto');
const {transition}=require('./core.cjs');
const git=(...args)=>cp.execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const die=m=>{console.error(m);process.exit(1)};
const file='lab/PACKETS.json';
const [op,id,actor,arg1,arg2]=process.argv.slice(2);
try{
 if(!['status','claim','checkpoint','finish','yield','review'].includes(op))die('Usage: status | claim ID AGENT | checkpoint/finish ID AGENT TOKEN | yield ID AGENT TOKEN REASON | review ID Coordinator accept/reject EVIDENCE');
 if(git('branch','--show-current')!=='lab/relay')die('Use a dedicated clean lab/relay worktree.');
 if(git('status','--porcelain'))die('Relay checkout must be clean; preserve local changes.');
 git('fetch','--no-tags','origin','lab/relay');
 const remote=git('rev-parse','FETCH_HEAD');
 git('merge','--ff-only',remote);
 if(git('rev-parse','HEAD')!==remote)die('Local relay differs from remote; inspect and use a fresh checkout. Never force push.');
 const state=JSON.parse(fs.readFileSync(file,'utf8'));
 if(op==='status'){
  console.log(JSON.stringify(state.packets.map(p=>({id:p.id,state:p.state,claimable:(p.state==='ready'||p.state==='active'&&p.lease.until<=Date.now())&&(p.depends||[]).every(id=>state.packets.find(x=>x.id===id)?.state==='accepted'),preferred:p.preferred,lease:p.lease,checkpoint:p.checkpoint,attempts:p.attempts})),null,2));process.exit(0)
 }
 let cmd={op,id,actor};const packet=state.packets.find(p=>p.id===id);if(!packet)die('Unknown packet.');
 if(op==='claim')cmd.token=crypto.randomBytes(8).toString('hex');
 if(op==='yield')Object.assign(cmd,{token:arg1,note:arg2});
 if(op==='review')Object.assign(cmd,{verdict:arg1,note:arg2});
 if(op==='checkpoint'||op==='finish'){
  if(!packet.lease||packet.lease.token!==arg1||packet.lease.actor!==actor||packet.lease.until<=Date.now())die('Stale or expired lease.');
  const branch=packet.lease.branch;const found=git('ls-remote','--heads','origin','refs/heads/'+branch);
  if(!found)die('Push work branch first.');
  const sha=found.split(/\s+/)[0];
  git('fetch','--no-tags','origin','refs/heads/'+branch);
  if(git('rev-parse','FETCH_HEAD')!==sha)die('Work branch moved; re-read before retry.');
  git('merge-base','--is-ancestor',packet.lease.start,sha);
  const handoff=JSON.parse(git('show',sha+':lab/checkpoint.json'));
  if(handoff.id!==id||handoff.token!==arg1||handoff.actor!==actor)die('Checkpoint identity mismatch.');
  Object.assign(cmd,{token:arg1,sha,branch,next:handoff.next,evidence:handoff.evidence});
 }
 const next=transition(state,cmd,Date.now());
 fs.writeFileSync(file,JSON.stringify(next,null,2)+'\n');
 git('add','--',file);git('commit','-m','relay: '+op+' '+id+' ('+actor+')');
 // Normal fast-forward push is the compare-and-swap; never force push.
 try{git('push','origin','HEAD:refs/heads/lab/relay')}catch(e){die('Relay push failed or conflicted. Do not start work or retry blindly. Inspect remote and reconcile from a clean relay worktree. '+String(e.stderr||e.message))}
 const newHead=git('rev-parse','HEAD');
 const actual=git('ls-remote','--heads','origin','refs/heads/lab/relay').split(/\s+/)[0];
 if(actual!==newHead){die('Remote moved after push; fetch and confirm your lease before working.')}
 console.log(JSON.stringify({relayCommit:newHead,packet:next.packets.find(p=>p.id===id)},null,2));
}catch(e){die(String(e.stderr||e.message))}
