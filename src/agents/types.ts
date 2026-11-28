export interface SessionRef {
  agent: string;
  sessionId: string;
  cwd: string;
  agentBin?: string;
  agentPid?: number;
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
  signal?: AbortSignal;
}

export interface AskResult<T> {
  data: T;
  copyId: string;
  durationMs: number;
}

export interface ToolServer {
  command: string;
  args: string[];
}

export interface StreamOptions {
  copyId: string;
  model?: string;
  tools?: string[];
  toolServers?: Record<string, ToolServer>;
  allowedTools?: string[];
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

export interface AgentAdapter {
  readonly name: string;
  detect(env: NodeJS.ProcessEnv, cwd: string): SessionRef | null;
  userRequests(session: SessionRef): Promise<UserRequest[]>;
  waitUntilIdle(session: SessionRef, timeoutMs: number): Promise<boolean>;
  ask<T>(session: SessionRef, prompt: string, schema: object, options?: AskOptions): Promise<AskResult<T>>;
  stream(session: SessionRef, prompt: string, options: StreamOptions): Promise<StreamResult>;
  workPermissions?(session: SessionRef): Promise<WorkPermissions>;
}
