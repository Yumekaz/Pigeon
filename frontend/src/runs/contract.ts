/**
 * Frontend contract. Only the host may authorize a decision, assign an event
 * cursor, or assert verification. The fixture adapter never forwards requests.
 */
export type RunStatus = 'active' | 'queued' | 'needsApproval' | 'completed' | 'failed' | 'interrupted' | 'stopping' | 'canceled';
export type LinkState = 'online' | 'offline' | 'reconnecting' | 'revoked';
export type WorkspaceState = 'ready' | 'empty' | 'loading' | 'error';
export type Model = { id: string; label: string };
export type ChatRef = { id: string; title: string; source: 'fixture' | 'app' };
export type ArtifactRef = { id: string; title: string; kind: 'document' | 'calendar'; source: 'fixture' | 'app'; preview?: string };
export type RunEvent = { cursor: number; at: string; kind: 'plan' | 'approval' | 'action' | 'verification' | 'guidance' | 'recovery'; title: string; detail: string };
export type Verification =
  | { status: 'pending' }
  | { status: 'verified' | 'uncertain' | 'partial' | 'conflicted'; expected: string; observed: string; source: string; at: string };
export type Approval = {
  id: string; runId: string; revision: number; action: string; target: string; change: string;
  effects: string; scope: 'once'; fingerprint: string; condition: string; args: Record<string, string | number>;
  valid: boolean;
};
export type Run = {
  id: string; revision: number; title: string; instructions: string; model: Model; updatedAt: string;
  status: RunStatus; activity: string; userAction: string; verification: Verification; events: RunEvent[];
  chat?: ChatRef; artifacts: ArtifactRef[]; approval?: Approval;
};
export type Snapshot = {
  source: 'fixture' | 'host'; workspace: WorkspaceState; link: LinkState; runs: Run[];
  models: Model[]; host: string; lastSync: string; connectionNote: string;
};
export type Command =
  | { type: 'create'; instructions: string; modelId: string; chat?: ChatRef }
  | { type: 'decision'; runId: string; runRevision: number; approvalId: string; approvalRevision: number; fingerprint: string; decision: 'approve' | 'decline' }
  | { type: 'refreshProposal'; runId: string }
  | { type: 'steer'; runId: string; runRevision: number; guidance: string }
  | { type: 'stop' | 'cancelQueued'; runId: string; runRevision: number }
  | { type: 'reconnect' };
export type CommandResult = { ok: true; runId?: string } | { ok: false; reason: string };
export type RunsClient = {
  getSnapshot: () => Snapshot;
  subscribe: (listener: () => void) => () => void;
  dispatch: (command: Command) => Promise<CommandResult>;
};
export type Scenario = WorkspaceState | 'offline' | 'restart' | 'revoke' | 'advance' | 'readback';
export const statusLabel: Record<RunStatus, string> = {
  active: 'Active', queued: 'Queued', needsApproval: 'Needs approval', completed: 'Completed',
  failed: 'Failed', interrupted: 'Interrupted', stopping: 'Stop requested', canceled: 'Canceled',
};
export const verificationLabel = {
  pending: 'Pending', verified: 'Verified', uncertain: 'Uncertain', partial: 'Partial', conflicted: 'Conflict',
} as const;
export function approvalCount(runs: Run[]) {
  return runs.filter(run => run.status === 'needsApproval' && run.approval).length;
}
export function runGroups(runs: Run[]): [string, Run[]][] {
  return [
    ['Needs attention', runs.filter(run => ['needsApproval', 'interrupted'].includes(run.status))],
    ['In progress', runs.filter(run => ['active', 'stopping', 'queued'].includes(run.status))],
    ['Recent', runs.filter(run => ['completed', 'failed', 'canceled'].includes(run.status))],
  ];
}

const models: Model[] = [{id:'fixture-luna',label:'GPT-6 Luna (fixture)'},{id:'fixture-qwen',label:'Qwen (fixture)'}];
const chat: ChatRef = {id:'lab-planning',title:'Lab review planning',source:'fixture'};
const at = (hour: string) => '2026-12-02T' + hour + ':00+05:30';
const event = (cursor: number, hour: string, kind: RunEvent['kind'], title: string, detail: string): RunEvent =>
  ({cursor,at:at(hour),kind,title,detail});
const proposal = (revision: number, valid: boolean, note = false): Approval => {
  const changed = revision > 1;
  const time = changed ? '11:00–11:30' : '10:00–10:30';
  return {
    id:note?'approval-note':'approval-calendar',runId:note?'note':'calendar',revision,
    action:note?'Append a checklist item':'Create calendar event',
    target:note?'Notes / Calibration follow-up':'Lab calendar / Lab review',
    change:note?(changed?'Recheck Probe 3 before the lab review':'Recheck Probe 3'):'Wed, 2 Dec · '+time+' IST',
    effects:note?'Appends one item. The existing note is retained.':'Adds one event. No invitations will be sent.',
    fingerprint:'fixture:'+(note?'note':'calendar')+'-'+revision,scope:'once',valid,
    condition:note?'Note revision '+(changed?13:12):'Event UID unused',
    args:note
      ? {action:'append',noteId:'calibration-follow-up',expectedRevision:changed?13:12,
         text:changed?'Recheck Probe 3 before the lab review':'Recheck Probe 3'}
      : {action:'create',calendar:'lab',uid:'lab-review-2026-12-02',title:'Lab review',
         start:at(changed?'11:00':'10:00'),end:at(changed?'11:30':'10:30'),attendeeCount:0},
  };
};
const verifiedDocument: Verification = {
  status:'verified',expected:'Calibration summary · revision 3',observed:'Revision 3 · content matched',
  source:'Independent Documents readback',at:at('13:51'),
};
const uncertainDocument: Verification = {
  status:'uncertain',expected:'Append readings to the sensor test log',observed:'Readback unavailable',
  source:'Documents connector',at:at('12:40'),
};
function seed(): Run[] {
  const base = {revision:1,model:models[0],verification:{status:'pending'} as Verification,artifacts:[],events:[]};
  return [
    {...base,id:'calendar',title:'Add the lab review to Calendar',status:'needsApproval',updatedAt:at('14:21'),
      instructions:'Find the next lab review slot and create an event after approval.',activity:'Calendar change awaiting approval',
      userAction:'Review the proposed event.',chat,approval:proposal(1,true),
      events:[event(1,'14:19','plan','Run started','Calendar availability checked.'),event(2,'14:21','approval','Approval requested','One calendar event proposed.')]},
    {...base,id:'note',title:'Append the calibration follow-up to Notes',status:'needsApproval',updatedAt:at('14:14'),
      instructions:'Add the Probe 3 follow-up to the calibration note.',activity:'The target revision changed',
      userAction:'Load and review the latest proposal.',approval:proposal(1,false,true),
      events:[event(1,'14:14','approval','Proposal changed','A newer note revision is available.')]},
    {...base,id:'readings',title:'Collect the last three sensor readings',status:'interrupted',updatedAt:at('12:40'),
      instructions:'Append the last three sensor readings to the test log.',activity:'Host disconnected during a save',
      userAction:'Check the target before retrying.',verification:uncertainDocument,
      events:[event(1,'12:39','action','Write intent recorded','Append the three readings.'),event(2,'12:40','recovery','Connection lost','The write outcome is uncertain.')]},
    {...base,id:'handoff',title:'Prepare the lab handoff',status:'active',updatedAt:at('14:32'),
      instructions:'Read the calibration notes and draft a one-page handoff, including open issues and the next test date.',
      activity:'Drafting the handoff document',userAction:'No action needed.',chat,
      events:[event(1,'14:28','plan','Run started','Calibration notes selected.'),event(2,'14:31','action','Source read','Calibration notes opened.')]},
    {...base,id:'checklist',title:'Update the equipment checklist',status:'queued',updatedAt:at('14:33'),
      instructions:'Add the latest calibration follow-ups to the equipment checklist.',activity:'Waiting to start',
      userAction:'No action needed.',events:[event(1,'14:33','plan','Queued','Waiting for an execution slot.')]},
    {...base,id:'summary',title:'Summarize the calibration notes',status:'completed',updatedAt:at('13:51'),
      instructions:'Save a document with the key calibration findings.',activity:'Saved document verified',userAction:'No action needed.',chat,
      verification:verifiedDocument,artifacts:[{id:'calibration-summary',title:'Calibration summary',kind:'document',source:'fixture',
        preview:'Confirm the calibration bench is available and recheck Probe 3 before the next lab review.'}],
      events:[event(1,'13:50','action','Write acknowledged','Documents accepted revision 3.'),event(2,'13:51','verification','Readback matched','The saved content matched revision 3.')]},
    {...base,id:'supplier',title:'Check supplier inventory',status:'failed',updatedAt:at('13:08'),
      instructions:'Check whether replacement probes are in stock.',activity:'The supplier page timed out',userAction:'Inspect the failure.',
      events:[event(1,'13:08','action','Read failed','The supplier page timed out.')]},
  ];
}
export function createFixtureClient(): RunsClient & { scenario: (scenario: Scenario) => void } {
  let records = seed();
  let counter = 0;
  let restarted = false;
  const guidance = new Map<string,string>();
  const approvedChanges = new Map<string,string>();
  let snapshot: Snapshot = {source:'fixture',workspace:'ready',link:'online',runs:records,models,host:'Lab desktop',lastSync:at('14:33'),connectionNote:''};
  const listeners = new Set<() => void>();
  const getLink = () => snapshot.link;
  const notify = (changes: Partial<Snapshot> = {}) => {
    snapshot = {...snapshot,...changes,runs:(changes.workspace ?? snapshot.workspace)==='empty'?[]:records};
    listeners.forEach(listener => listener());
  };
  function update(run: Run, changes: Partial<Run>, hour: string, kind: RunEvent['kind'], title: string, detail: string) {
    records = records.map(item => item.id === run.id ? {...item,...changes,revision:item.revision+1,updatedAt:at(hour),
      events:[...item.events,event((item.events.at(-1)?.cursor ?? 0)+1,hour,kind,title,detail)]} : item);
    notify();
  }
  const reject = (reason: string): CommandResult => ({ok:false,reason});
  async function dispatch(command: Command): Promise<CommandResult> {
    if (command.type === 'reconnect') {
      if (snapshot.link !== 'offline') return reject('There is no offline connection to resume.');
      notify({link:'reconnecting',connectionNote:''});
      await new Promise(resolve => setTimeout(resolve,180));
      if (getLink() !== 'reconnecting') return reject('The connection changed.');
      const calendar = records.find(run => run.id==='calendar');
      if (calendar?.approval && calendar.status==='needsApproval') {
        update(calendar,{approval:{...calendar.approval,valid:false},activity:'The proposal changed while disconnected',
          userAction:'Load and review the latest proposal.'},'14:37','approval','Proposal changed','Review the latest revision.');
      }
      const active = records.find(run => run.id==='handoff');
      if (restarted && active && ['active','stopping'].includes(active.status)) {
        update(active,{status:'interrupted',activity:'Host restarted during a save',userAction:'Inspect the outcome before retrying.',
          verification:uncertainDocument},'14:37','recovery','Recovered after restart','The last write is unconfirmed.');
      }
      notify({link:'online',lastSync:at('14:37'),connectionNote:restarted?'Sample host restarted. Run history restored.':'Sample connection restored. New run events loaded.'});
      return {ok:true};
    }
    if (snapshot.link!=='online') return reject('Reconnect before sending changes.');
    if (!['ready','empty'].includes(snapshot.workspace)) return reject('The run list is unavailable.');
    if (command.type==='create') {
      const instructions=command.instructions.trim(), model=models.find(model => model.id===command.modelId);
      if (!instructions || !model) return reject('Enter instructions and choose a fixture model.');
      const id='fixture-run-'+(++counter);
      const title=instructions.split(/[.!?\n]/)[0].trim().slice(0,75) || 'Untitled run';
      if (snapshot.workspace==='empty') records=[];
      records=[...records,{id,revision:1,title,instructions,model,chat:command.chat,updatedAt:at('14:38'),status:'queued',
        activity:'Waiting to start',userAction:'No action needed.',verification:{status:'pending'},artifacts:[],
        events:[event(1,'14:38','plan','Queued','Fixture request recorded.')]}];
      notify({workspace:'ready'});
      return {ok:true,runId:id};
    }
    const run=records.find(item => item.id===command.runId);
    if (!run) return reject('Run unavailable.');
    if (command.type==='refreshProposal') {
      if (!run.approval || run.approval.valid) return reject('There is no changed proposal.');
      update(run,{approval:proposal(run.approval.revision+1,true,run.id==='note'),activity:'Revised proposal awaiting approval',
        userAction:'Review the revised change.'},'14:38','approval','Revised proposal loaded','A fresh decision is required.');
      return {ok:true,runId:run.id};
    }
    if (run.revision!==command.runRevision) return reject('This run changed. Review the current revision.');
    if (command.type==='decision') {
      const approval=run.approval;
      if (!approval || !approval.valid || run.status!=='needsApproval' || approval.id!==command.approvalId ||
          approval.revision!==command.approvalRevision || approval.fingerprint!==command.fingerprint) return reject('Proposal changed. Review the latest action.');
      const approved=command.decision==='approve';
      if (approved) approvedChanges.set(run.id,approval.change);
      update(run,{approval:undefined,status:approved?'active':'canceled',
        activity:approved?'Approved, waiting to run':'Declined before dispatch',userAction:'No action needed.'},'14:39','approval',
        approved?'Fixture approval recorded':'Fixture action declined',approved?'No outcome verified yet.':'No write was dispatched.');
    } else if (command.type==='steer') {
      if (run.status!=='active' || !command.guidance.trim()) return reject('Active run and guidance required.');
      guidance.set(run.id,command.guidance.trim());
      update(run,{activity:'Guidance pending at next safe point'},'14:39','guidance','Guidance requested',command.guidance.trim());
    } else if (command.type==='stop') {
      if (run.status!=='active') return reject('Only active runs can request stop.');
      update(run,{status:'stopping',activity:'Waiting for the host to stop',userAction:'An in-flight action may still finish.'},
        '14:39','recovery','Stop requested','Awaiting host acknowledgment.');
    } else {
      if (run.status!=='queued') return reject('This run already started.');
      update(run,{status:'canceled',activity:'Canceled before work started'},'14:39','plan','Removed from queue','No work was dispatched.');
    }
    return {ok:true,runId:run.id};
  }
  function scenario(value: Scenario) {
    if (['empty','loading','error','ready'].includes(value)) { notify({workspace:value as WorkspaceState}); return; }
    if (value==='revoke') { notify({link:'revoked',connectionNote:''}); return; }
    if (value==='offline' || value==='restart') { restarted=value==='restart'; notify({link:'offline',connectionNote:''}); return; }
    if (snapshot.link!=='online') return;
    if (value==='advance') {
      const run=records.find(item => item.id==='handoff');
      if (run?.status==='stopping') {
        update(run,{status:'interrupted',activity:'Stopped during a document save',userAction:'Check the outcome before retrying.',
          verification:uncertainDocument},'14:40','recovery','Stop acknowledged','Readback is unavailable.');
      } else if (run?.status==='active') {
        const text=guidance.get(run.id);
        guidance.delete(run.id);
        update(run,{activity:'Checking the handoff draft'},'14:40',text?'guidance':'action',text?'Guidance applied':'Draft check started',text||'Draft ready for inspection.');
      }
    }
    if (value==='readback') {
      const run=records.find(item => item.id==='calendar');
      if (run?.status!=='active' || run.approval) return;
      const verification: Verification={status:'verified',expected:'Lab review · '+(approvedChanges.get(run.id) ?? '2 Dec IST'),observed:'Title, schedule and UID matched',
        source:'Independent CalDAV readback',at:at('14:41')};
      update(run,{status:'completed',activity:'Calendar event verified',verification,
        artifacts:[{id:'lab-review',title:'Lab review',kind:'calendar',source:'fixture',preview:'The Lab review event was returned by the fixture readback.'}]},
        '14:41','verification','Fixture readback matched','A separate fixture read returned the expected event.');
    }
  }
  return {getSnapshot:()=>snapshot,subscribe(listener){listeners.add(listener);return ()=>{listeners.delete(listener);};},dispatch,scenario};
}
export function formatTime(value: string) {
  return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
}
