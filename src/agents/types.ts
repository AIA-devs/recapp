export interface SessionRef {
  agent: string;
  sessionId: string;
  cwd: string;
  agentBin?: string;
  agentPid?: number;
  configDir?: string;
}

export interface UserRequest {
  index: number;
  text: string;
  timestamp: string | null;
  summarized?: boolean;
}

export interface AskOptions {
  model?: string;
  tools?: string[];
  timeoutMs?: number;
  copyId?: string;
  fork?: boolean;
  signal?: AbortSignal;
  toolServers?: Record<string, ToolServer>;
  allowedTools?: string[];
  addDirs?: string[];
}

export interface AskResult<T> {
  data: T;
  copyId: string;
  durationMs: number;
}

export interface ToolServer {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export interface StreamOptions {
  copyId: string;
  start?: { name: string };
  model?: string;
  tools?: string[];
  toolServers?: Record<string, ToolServer>;
  allowedTools?: string[];
  addDirs?: string[];
  env?: Record<string, string>;
  work?: { mode: string };
  timeoutMs?: number;
  signal?: AbortSignal;
  onSpawn?(pid: number): void;
  onTool?(name: string): void;
  onText(delta: string): void;
}

export interface StreamResult {
  text: string;
  copyId: string;
  durationMs: number;
}

export interface WorkPermissions {
  mode: string;
  summary: string;
}

export type AgentKind = "running" | "thread" | "new";

export type AgentStatus = "idle" | "busy" | "stopped" | "new";

export interface LocalAgent {
  id: string;
  kind: AgentKind;
  name: string;
  origin: boolean;
  status: AgentStatus;
  cwd: string | null;
  where: string | null;
  requests: string[];
  holds: boolean;
  problem: string | null;
}

export interface AgentScope {
  session: SessionRef;
  exclude: readonly string[];
}

export interface DeliverOptions {
  model?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface Delivered {
  msgId: string;
}

export interface PeerTurn {
  seen: boolean;
  finished: boolean;
  reply: string | null;
}

export interface AgentAdapter {
  readonly name: string;
  detect(env: NodeJS.ProcessEnv, cwd: string): SessionRef | null;
  userRequests(session: SessionRef): Promise<UserRequest[]>;
  /** How many turns of the thread came from tools, not typed by the person: hand-offs, delegated tasks, RECAPP's change requests. */
  toolTurns?(session: SessionRef): Promise<number>;
  waitUntilIdle(session: SessionRef, timeoutMs: number): Promise<boolean>;
  ask<T>(session: SessionRef, prompt: string, schema: object, options?: AskOptions): Promise<AskResult<T>>;
  stream(session: SessionRef, prompt: string, options: StreamOptions): Promise<StreamResult>;
  workPermissions?(session: SessionRef): Promise<WorkPermissions>;
  localAgents?(scope: AgentScope): Promise<LocalAgent[]>;
  deliver?(session: SessionRef, agent: LocalAgent, text: string, options?: DeliverOptions): Promise<Delivered>;
  peerTurn?(session: SessionRef, sessionId: string, msgId: string): Promise<PeerTurn>;
}
