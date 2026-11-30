/**
 * Frontend contract. Only the host may authorize a decision, assign an event
 * cursor, or assert verification. The fixture adapter never forwards requests.
 */
export type RunStatus = 'active' | 'queued' | 'needsApproval' | 'completed' | 'failed' | 'interrupted' | 'stopping' | 'canceled';
export type LinkState = 'online' | 'offline' | 'reconnecting' | 'revoked';
export type WorkspaceState = 'ready' | 'empty' | 'loading' | 'error';
export type Model = {
    id: string;
    label: string;
};
export type ChatRef = {
    id: string;
    title: string;
    source: 'fixture' | 'app';
};
export type ArtifactRef = {
    id: string;
    title: string;
    kind: 'document' | 'calendar';
    source: 'fixture' | 'app';
    preview?: string;
};
export type RunEvent = {
    cursor: number;
    at: string;
    kind: 'plan' | 'approval' | 'action' | 'verification' | 'guidance' | 'recovery';
    title: string;
    detail: string;
};
export type Verification = {
    status: 'pending';
} | {
    status: 'verified' | 'uncertain' | 'partial' | 'conflicted';
    expected: string;
    observed: string;
    source: string;
    at: string;
};
export type Approval = {
    id: string;
    runId: string;
    revision: number;
    action: string;
    target: string;
    change: string;
    effects: string;
    scope: 'once';
    fingerprint: string;
    condition: string;
    args: Record<string, string | number>;
    valid: boolean;
};
export type Run = {
    id: string;
    revision: number;
    title: string;
    instructions: string;
    model: Model;
    updatedAt: string;
    status: RunStatus;
    activity: string;
    userAction: string;
    verification: Verification;
    events: RunEvent[];
    chat?: ChatRef;
    artifacts: ArtifactRef[];
    approval?: Approval;
};
export type Snapshot = {
    source: 'fixture' | 'host';
    workspace: WorkspaceState;
    link: LinkState;
    runs: Run[];
    models: Model[];
    host: string;
    lastSync: string;
    connectionNote: string;
};
export type Command = {
    type: 'create';
    instructions: string;
    modelId: string;
    chat?: ChatRef;
} | {
    type: 'decision';
    runId: string;
    runRevision: number;
    approvalId: string;
    approvalRevision: number;
    fingerprint: string;
    decision: 'approve' | 'decline';
} | {
    type: 'refreshProposal';
    runId: string;
} | {
    type: 'steer';
    runId: string;
    runRevision: number;
    guidance: string;
} | {
    type: 'stop' | 'cancelQueued';
    runId: string;
    runRevision: number;
} | {
    type: 'reconnect';
};
export type CommandResult = {
    ok: true;
    runId?: string;
} | {
    ok: false;
    reason: string;
};
export type RunsClient = {
    getSnapshot: () => Snapshot;
    subscribe: (listener: () => void) => () => void;
    dispatch: (command: Command) => Promise<CommandResult>;
};
export type Scenario = WorkspaceState | 'offline' | 'restart' | 'revoke' | 'advance' | 'readback';
export declare const statusLabel: Record<RunStatus, string>;
export declare const verificationLabel: {
    readonly pending: "Pending";
    readonly verified: "Verified";
    readonly uncertain: "Uncertain";
    readonly partial: "Partial";
    readonly conflicted: "Conflict";
};
export declare function approvalCount(runs: Run[]): number;
export declare function runGroups(runs: Run[]): [string, Run[]][];
export declare function createFixtureClient(): RunsClient & {
    scenario: (scenario: Scenario) => void;
};
export declare function formatTime(value: string): string;
