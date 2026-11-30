import test from 'node:test';
import assert from 'node:assert/strict';
import { createFixtureClient } from '../static/js/runs/contract.js';

const decision = (run, choice='approve') => ({
  type:'decision',runId:run.id,runRevision:run.revision,approvalId:run.approval.id,
  approvalRevision:run.approval.revision,fingerprint:run.approval.fingerprint,decision:choice,
});
const read = (client,id) => client.getSnapshot().runs.find(run=>run.id===id);

test('approval is exact and a recorded decision is separate from verification', async () => {
  const fixture = createFixtureClient();
  const original = read(fixture,'calendar');
  const bad = {...decision(original),fingerprint:'different'};
  assert.equal((await fixture.dispatch(bad)).ok,false);
  assert.equal((await fixture.dispatch(decision(original))).ok,true);
  assert.equal((await fixture.dispatch(decision(original))).ok,false);
  assert.equal(read(fixture,'calendar').verification.status,'pending');
  fixture.scenario('readback');
  assert.equal(read(fixture,'calendar').verification.status,'verified');
});
test('reconnect invalidates the old proposal and recovers an interrupted effect', async () => {
  const fixture = createFixtureClient();
  const original = read(fixture,'calendar');
  fixture.scenario('restart');
  assert.equal((await fixture.dispatch(decision(original))).ok,false);
  await fixture.dispatch({type:'reconnect'});
  assert.equal(read(fixture,'handoff').verification.status,'uncertain');
  assert.equal((await fixture.dispatch(decision(read(fixture,'calendar')))).ok,false);
  assert.equal((await fixture.dispatch({type:'refreshProposal',runId:'calendar'})).ok,true);
  assert.equal(read(fixture,'calendar').approval.revision,2);
  assert.equal((await fixture.dispatch(decision(read(fixture,'calendar')))).ok,true);
});
test('queue cancellation, stop acknowledgement and guidance have distinct fixture states', async () => {
  const fixture = createFixtureClient();
  const queued = read(fixture,'checklist');
  const active = read(fixture,'handoff');
  const identity = (run) => ({runId:run.id,runRevision:run.revision});
  assert.equal((await fixture.dispatch({type:'cancelQueued',...identity(queued)})).ok,true);
  assert.equal(read(fixture,'checklist').status,'canceled');
  await fixture.dispatch({type:'steer',...identity(active),guidance:'Highlight Probe 3.'});
  assert.equal(read(fixture,'handoff').events.at(-1).title,'Guidance requested');
  fixture.scenario('advance');
  assert.equal(read(fixture,'handoff').events.at(-1).title,'Guidance applied');
  await fixture.dispatch({type:'stop',...identity(read(fixture,'handoff'))});
  assert.equal(read(fixture,'handoff').status,'stopping');
  fixture.scenario('advance');
  assert.equal(read(fixture,'handoff').status,'interrupted');
  assert.equal(read(fixture,'handoff').verification.status,'uncertain');
});
