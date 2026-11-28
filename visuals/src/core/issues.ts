export interface Issue {
  path: string;
  message: string;
  hint?: string;
}

export type PathPart = string | number;
export type Path = readonly PathPart[];

const plainKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function formatPath(parts: Path): string {
  let out = "";
  for (const part of parts) {
    if (typeof part === "number") {
      out += `[${part}]`;
    } else if (plainKey.test(part)) {
      out += out === "" ? part : `.${part}`;
    } else {
      out += `[${JSON.stringify(part)}]`;
    }
  }
  return out;
}

export class IssueSink {
  readonly errors: Issue[];
  readonly warnings: Issue[];
  private readonly prefix: Path;

  constructor(prefix: Path = [], errors: Issue[] = [], warnings: Issue[] = []) {
    this.prefix = prefix;
    this.errors = errors;
    this.warnings = warnings;
  }

  error(path: Path, message: string, hint?: string): void {
    this.errors.push(makeIssue([...this.prefix, ...path], message, hint));
  }

  warn(path: Path, message: string, hint?: string): void {
    this.warnings.push(makeIssue([...this.prefix, ...path], message, hint));
  }

  child(prefix: Path): IssueSink {
    return new IssueSink([...this.prefix, ...prefix], this.errors, this.warnings);
  }

  get failed(): boolean {
    return this.errors.length > 0;
  }
}

function makeIssue(path: Path, message: string, hint?: string): Issue {
  const issue: Issue = { path: formatPath(path), message };
  if (hint !== undefined) issue.hint = hint;
  return issue;
}

export class VizValidationError extends Error {
  readonly issues: Issue[];
  readonly warnings: Issue[];

  constructor(issues: Issue[], warnings: Issue[] = []) {
    const first = issues[0];
    const head = first ? `${first.path === "" ? "(root)" : first.path}: ${first.message}` : "Invalid input.";
    const more = issues.length > 1 ? ` (and ${issues.length - 1} more)` : "";
    super(`Invalid visual. ${head}${more}`);
    this.name = "VizValidationError";
    this.issues = issues;
    this.warnings = warnings;
  }
}
