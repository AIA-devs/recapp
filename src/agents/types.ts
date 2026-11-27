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
}

export interface AskOptions {
  model?: string;
  tools?: string[];
  timeoutMs?: number;
  copyId?: string;
}

export interface AskResult<T> {
  data: T;
  copyId: string;
  durationMs: number;
}

export interface AgentAdapter {
  readonly name: string;
  detect(env: NodeJS.ProcessEnv, cwd: string): SessionRef | null;
  userRequests(session: SessionRef): Promise<UserRequest[]>;
  waitUntilIdle(session: SessionRef, timeoutMs: number): Promise<boolean>;
  ask<T>(session: SessionRef, prompt: string, schema: object, options?: AskOptions): Promise<AskResult<T>>;
}
