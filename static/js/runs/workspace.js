import { getCurrentSessionId, getSessions, isCurrentSessionIncognito, selectSession } from '../sessions.js';
import { createFixtureClient, formatTime, runGroups, statusLabel, verificationLabel } from './contract.js?v=pigeon-runs-1f';

/** @typedef {import('./contract.js').Run} Run */
/** @typedef {import('./contract.js').Command} Command */
const pane = document.querySelector('#pigeon-runs');
const chatPane = document.querySelector('#chat-container');
const client = createFixtureClient();
const state = { view:'list', id:'calendar', tab:'Overview', filter:'', query:'', draft:'', model:'fixture-luna', origin:null, error:'' };
const narrow = matchMedia('(max-width: 1079px)');
const text = (value='') => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn = (label, action, extra='', attrs='') => '<button type="button" class="pr-button '+extra+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';
const current = () => client.getSnapshot().runs.find(run=>run.id===state.id);
const badge = run => '<span class="pr-badge '+(run.verification.status==='verified'?'verified':run.status)+'"><span aria-hidden="true">'
  +({needsApproval:'⚠',interrupted:'Ⅱ',failed:'×',completed:'✓',queued:'◷',active:'▷',stopping:'Ⅱ',canceled:'−'}[run.status])+'</span> '+statusLabel[run.status]+'</span>';
const snapshotNote = '<div class="pr-fixture" role="note">Fixture preview · Sample runs only. Actions here never execute work.</div>';
const facts = rows => '<dl class="pr-facts">'+rows.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+text(value)+'</dd></div>').join('')+'</dl>';
const headline = title => '<h1 tabindex="-1">'+title+'</h1>';
const marker = (label, detail, action='') => '<div class="pr-state"><h2>'+label+'</h2><p class="pr-muted">'+detail+'</p>'+action+'</div>';
const toolbar = label => '<header class="pr-head">'+headline(label)+'<div class="pr-actions">'+btn('Back to chat','close')+'</div></header>';
const section = (title,html) => '<section class="pr-section"><h3>'+title+'</h3>'+html+'</section>';
const reference = (label, action,id='',detail='') => '<button type="button" class="pr-reference" data-action="'+action+'" data-id="'+text(id)+'"><span><strong>'
  +text(label)+'</strong>'+(detail?'<small>'+text(detail)+'</small>':'')+'</span><span aria-hidden="true">→</span></button>';
function filters() {
  const selected = state.filter;
  const choices = [['','All'],['active','Active'],['queued','Queued'],['completed','Completed'],['failed','Failed'],['interrupted','Interrupted']];
  return '<div class="pr-tools"><div class="pr-filters" role="group" aria-label="Run status">'+choices.map(([id,label])=>
    btn(label,'filter','','data-value="'+id+'" aria-pressed="'+(id===selected)+'"')).join('')+'</div>'
    +'<select id="pr-filter" aria-label="Run status">'+choices.map(([id,label])=>'<option value="'+id+'" '+(id===selected?'selected':'')+'>'+label+'</option>').join('')+'</select>'
    +'<input id="pr-search" type="search" aria-label="Search runs" placeholder="Search runs" value="'+text(state.query)+'">'
    +'<details class="pr-scenarios"><summary aria-label="Preview states">•••</summary><div>'
    +[['ready','Populated'],['empty','First run'],['loading','Loading'],['error','Load error']].map(([id,label])=>btn(label,'scenario','','data-value="'+id+'"')).join('')+'</div></details></div>';
}
function row(run) {
  return '<button type="button" data-action="select" data-id="'+text(run.id)+'" class="pr-row" '+(run.id===state.id?'aria-current="true"':'')+'>'
    +'<span><strong>'+text(run.title)+'</strong><small>'+badge(run)+'<span>'+text(run.activity)+'</span></small></span><time datetime="'
    +text(run.updatedAt)+'">'+formatTime(run.updatedAt)+'</time></button>';
}
function list(items) {
  const matching = items.filter(r=>(!state.filter||r.status===state.filter||(state.filter==='active'&&['needsApproval','stopping'].includes(r.status)))
    && [r.title,r.instructions,r.activity,r.chat?.title,...r.artifacts.map(a=>a.title)].filter(Boolean).join(' ').toLowerCase().includes(state.query.trim().toLowerCase()));
  if (!matching.length) return state.query||state.filter?marker('No matching runs','Try a different search or clear the status filter.',btn('Clear filters','clear'))
    :marker('No runs yet','Describe a task and follow its progress here.',btn('New run','new','primary'));
  const selected = matching.find(r=>r.id===state.id)||matching[0];
  return '<div class="pr-split '+(state.view==='detail'?'pr-detail-open':'')+'"><section class="pr-list" aria-label="Run list">'
    +runGroups(matching).filter(([,runs])=>runs.length).map(([label,runs])=>'<h2 class="'+(label==='Needs attention'?'pr-attention':'')+'">'+label+'</h2>'
      +runs.map(row).join('')).join('')+'</section><section class="pr-detail" aria-label="Run detail">'+detail(selected)+'</section></div>';
}
function verification(run) {
  const v=run.verification;
  if(v.status==='pending') return marker(run.status==='failed'?'Read failed':'Pending',run.status==='failed'?'The source could not be read.':'No verified outcome for this fixture run.');
  return '<div class="pr-brief '+v.status+'"><h3>'+verificationLabel[v.status]+'</h3>'
    +facts([['Expected',v.expected],['Observed',v.observed],['Evidence source',v.source],['Checked at',formatTime(v.at)+' IST']])+'</div>'
    +run.artifacts.map(a=>reference(a.title,'artifact',a.id,'Open fixture artifact')).join('');
}
function detail(run) {
  const tabs=['Overview','Activity','Verification'];
  const activity = '<ol class="pr-events" aria-label="Run events">'+run.events.map(e=>'<li><time datetime="'+text(e.at)+'">'+formatTime(e.at)+'</time><div><strong>'
    +text(e.title)+'</strong><p class="pr-muted">'+text(e.detail)+'</p></div></li>').join('')+'</ol>';
  const overview=section('Instructions','<p class="pr-muted">'+text(run.instructions)+'</p>')
    +(run.chat?section('Originating chat',reference(run.chat.title,'chat','','Open conversation')):'')
    +section('Artifacts',run.artifacts.map(a=>reference(a.title,'artifact',a.id,a.source==='fixture'?'Fixture artifact':'Open artifact')).join('')||'<p class="pr-muted">No artifacts recorded.</p>')
    +facts([['Model',run.model.label]]);
  return '<div class="pr-small-back">'+btn('← Back to runs','back-list')+'</div><div class="pr-detail-meta">'+badge(run)
    +'<time datetime="'+text(run.updatedAt)+'">Updated '+formatTime(run.updatedAt)+'</time></div>'
    +'<h2 tabindex="-1">'+text(run.title)+'</h2><div class="pr-brief '+(run.status==='needsApproval'?'needsApproval':run.verification.status)+'"><h3>'+text(run.activity)+'</h3>'
    +facts([['Your action',run.userAction],['Verified outcome',run.verification.status==='pending'?'No outcome verified yet.':verificationLabel[run.verification.status]+' · '+run.verification.observed]])
    +(run.approval?btn('Review proposal →','proposal','attention','data-id="'+text(run.id)+'"'):'')+'</div>'
    +'<nav class="pr-tabs" aria-label="Run detail views">'+tabs.map(tab=>btn(tab,'tab','','data-id="'+text(run.id)+'" data-value="'+tab+'" '+(tab===state.tab?'aria-current="page"':''))).join('')+'</nav>'
    +(state.tab==='Activity'?activity:state.tab==='Verification'?verification(run):overview);
}
function inbox(items) {
  const pending=items.filter(run=>run.approval);
  if (!pending.length) return marker('No pending approvals','New proposals appear here when a run needs a decision.');
  const run=pending.find(run=>run.id===state.id)||(!narrow.matches?pending[0]:null);
  const a=run?.approval;
  return '<div class="pr-inbox '+(state.view==='proposal'?'pr-approval-open':'')+'"><section class="pr-inbox-list" aria-label="Pending proposals">'
    +pending.map(r=>reference(r.title,'proposal',r.id,r.approval.valid?'Needs approval':'Proposal changed')).join('')
    +'</section>'+(a?'<section class="pr-proposal"><div class="pr-small-back">'+btn('← All approvals','inbox')+'</div><p class="pr-attention">'
    +(a.valid?'Needs approval':'Proposal changed')+'</p><h2 tabindex="-1">'+text(run.title)+'</h2>'
    +btn('Open linked run →','select','','data-id="'+text(run.id)+'"')
    +facts([['Proposed action',a.action],['Target',a.target],['Change',a.change],['Consequences',a.effects],['Approval scope','This exact action, once.']])
    +'<details class="pr-technical"><summary>Technical details</summary><p>Target condition · '+text(a.condition)+'</p><p>Fingerprint · '+text(a.fingerprint)+'</p><pre>'+text(JSON.stringify(a.args,null,2))+'</pre></details>'
    +'<div class="pr-actions pr-decision">'+(a.valid?btn('Decline','decline','','data-id="'+text(run.id)+'"')+btn('Approve this action','approve','primary','data-id="'+text(run.id)+'"')
      :btn('Load latest proposal','refresh','attention','data-id="'+text(run.id)+'"'))+'</div></section>':'')+'</div>';
}
function create(models) {
  return '<div class="pr-create">'+btn('← Back to runs','back-list')+headline('New run')+'<form id="pr-create">'
    +'<label for="pr-instructions">Task instructions</label><textarea id="pr-instructions" required aria-describedby="pr-hint" placeholder="Describe the task and the outcome you want.">'+text(state.draft)+'</textarea>'
    +'<p id="pr-hint" class="pr-muted">Include the sources, constraints, or expected output.</p>'
    +'<label for="pr-model">Model</label><select id="pr-model">'+models.map(m=>'<option value="'+text(m.id)+'" '+(m.id===state.model?'selected':'')+'>'+text(m.label)+'</option>').join('')+'</select>'
    +(state.origin?'<label class="pr-linked"><input type="checkbox" id="pr-origin" checked> Link originating chat · '+text(state.origin.title)+'</label>':'')
    +'<div class="pr-actions pr-decision"><button type="submit" class="pr-button primary">Create fixture run</button></div></form></div>';
}
function sourceView() {
  const run=current();
  if (!run) return marker('Run unavailable','Return to the Runs list.',btn('Back to runs','back-list'));
  const artifact=run.artifacts.find(a=>a.id===state.artifact);
  return '<div class="pr-create">'+btn('← Back to run','select','','data-id="'+text(run.id)+'"')
    +headline(text(artifact?.title||run.chat?.title||'Linked item'))
    +'<div class="pr-brief">'+text(artifact?.preview||'Fixture chat · Find a time for the lab review and ask before adding it.')+'</div></div>';
}
function paint({focus=false}={}) {
  if (pane.hidden) return;
  const data=client.getSnapshot();
  const approvals=data.runs.filter(r=>r.approval).length;
  const reviewing=['inbox','proposal'].includes(state.view);
  const workspace=['list','detail'].includes(state.view);
  const body= workspace ? filters()+'<div id="pr-results">'+(data.workspace==='loading'?'<div class="pr-state" aria-busy="true" role="status">Loading runs…</div>'
    :data.workspace==='error'?marker('Couldn’t load runs','Reload the fixture workspace.',btn('Try again','scenario','','data-value="ready"')):list(data.runs))+'</div>'
    : reviewing?btn('← Back to runs','back-list')+inbox(data.runs):state.view==='new'?create(data.models):sourceView();
  const page=workspace?'<header class="pr-head">'+headline('Runs')+'<div class="pr-actions">'+btn('Approvals · '+approvals,'inbox','attention')
    +btn('+ New run','new','primary')+btn('Back to chat','close')+'</div></header>':toolbar(reviewing?'Approvals':'Runs');
  pane.innerHTML=snapshotNote+page+(state.error?'<p class="pr-error" role="alert">'+text(state.error)+'</p>':'')+body;
  pane.classList.toggle('pr-mobile-detail',state.view==='detail');
  if(focus) {
    const selector=state.view==='new'?'#pr-instructions':state.view==='detail'?(narrow.matches?'.pr-detail h2':'[aria-current="true"].pr-row'):
      state.view==='proposal'?'.pr-proposal h2':'h1';
    pane.querySelector(selector)?.focus();
  }
}
let sourceTrigger=null;
function open(event) {
  sourceTrigger=event?.currentTarget || sourceTrigger;
  document.querySelector('#sidebar-backdrop.visible')?.click();
  pane.hidden=false;
  chatPane.classList.add('pr-open');
  document.querySelectorAll('#tool-runs-btn,#rail-runs').forEach(el=>el.setAttribute('aria-pressed','true'));
  switchView('list');
}
function close(restore=true) {
  if(pane.hidden)return;
  pane.hidden=true;chatPane.classList.remove('pr-open');
  document.querySelectorAll('#tool-runs-btn,#rail-runs').forEach(el=>el.setAttribute('aria-pressed','false'));
  if(restore)sourceTrigger?.focus();
}
function switchView(view,id) {
  state.error='';state.view=view;
  if(id)state.id=id;
  paint({focus:true});
}
async function send(command,onSuccess) {
  const result=await client.dispatch(command);
  if(!result.ok){state.error=result.reason;paint({focus:true});return;}
  onSuccess?.(result);
}
client.subscribe(()=>paint());
document.querySelectorAll('#tool-runs-btn,#rail-runs').forEach(el=>el.addEventListener('click',open));
document.addEventListener('click',e=>{
  if(e.target.closest('#tool-runs-btn,#rail-runs'))return;
  if(e.target.closest('#sidebar .list-item,#sidebar .session-item,.icon-rail-btn,#sidebar-brand-btn,#sidebar-user-bar'))close(false);
},true);
window.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||pane.hidden||!pane.contains(event.target))return;
  event.preventDefault();
  event.stopPropagation();
  close();
},true);
narrow.addEventListener('change',()=>paint());
pane.addEventListener('input',e=>{
  if(e.target.id==='pr-search' && ['ready','empty'].includes(client.getSnapshot().workspace)){
    state.query=e.target.value;state.view='list';
    pane.classList.remove('pr-mobile-detail');
    pane.querySelector('#pr-results').innerHTML=list(client.getSnapshot().runs);
  }
  if(e.target.id==='pr-instructions')state.draft=e.target.value;
});
pane.addEventListener('change',e=>{
  if(e.target.id==='pr-filter'){state.filter=e.target.value;switchView('list');pane.querySelector('#pr-filter')?.focus();}
  if(e.target.id==='pr-model')state.model=e.target.value;
});
pane.addEventListener('submit',e=>{
  if(e.target.id!=='pr-create')return;
  e.preventDefault();
  send({type:'create',instructions:state.draft,modelId:state.model,chat:pane.querySelector('#pr-origin')?.checked?state.origin:undefined},
    result=>{state.draft='';state.origin=null;state.tab='Overview';state.filter='';state.query='';switchView('detail',result.runId);});
});
pane.addEventListener('click',e=>{
  const target=e.target.closest('[data-action]');
  if(!target)return;
  const a=target.dataset.action,id=target.dataset.id,value=target.dataset.value;
  const run=client.getSnapshot().runs.find(r=>r.id===id);
  if(a==='close')close();
  if(a==='back-list'){switchView('list');pane.querySelector('[aria-current="true"].pr-row')?.focus();}
  if(a==='inbox'||a==='proposal')switchView(a,id);
  if(a==='select'){state.tab='Overview';switchView('detail',id);}
  if(a==='tab'){state.tab=value;state.id=id;paint();pane.querySelector('.pr-tabs [aria-current]')?.focus();}
  if(a==='filter'){state.filter=value;switchView('list');pane.querySelector('.pr-filters [aria-pressed=true]')?.focus();}
  if(a==='clear'){state.filter='';state.query='';switchView('list');pane.querySelector('#pr-search')?.focus();}
  if(a==='scenario'){state.query='';state.filter='';client.scenario(value);switchView('list');}
  if(a==='new'){
    const sid=getCurrentSessionId();
    const session=sid&&!isCurrentSessionIncognito()?getSessions().find(x=>x.id===sid):null;
    state.origin=session?{id:sid,title:session.name||session.title||'Current chat',source:'app'}:null;
    switchView('new');
  }
  if(a==='chat'){
    const linked=current()?.chat;
    if(linked?.source==='app'){close(false);selectSession(linked.id);}
    else switchView('source');
  }
  if(a==='artifact'){state.artifact=id;switchView('source');}
  if(a==='refresh'&&run)send({type:'refreshProposal',runId:run.id},()=>switchView('proposal',run.id));
  if((a==='approve'||a==='decline')&&run?.approval)send({
    type:'decision',runId:run.id,runRevision:run.revision,approvalId:run.approval.id,approvalRevision:run.approval.revision,
    fingerprint:run.approval.fingerprint,decision:a,
  },()=>{state.tab='Activity';switchView('detail',run.id);});
});