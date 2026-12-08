import { EventEmitter } from 'node:events';
import { IncomingMessage, ServerResponse } from 'node:http';

declare namespace reqpulse {
  interface LogEntry {
    timestamp: string;
    method: string;
    url: string;
    status: number;
    durationMs: number;
    slow: boolean;
    aborted: boolean;
    contentLength: number | null;
    userAgent: string | null;
  }

  interface Stats {
    total: number;
    slow: number;
    avgDurationMs: number;
    maxDurationMs: number;
    byStatus: Record<string, number>;
    byMethod: Record<string, number>;
  }

  interface Options {
    format?: 'dev' | 'tiny' | 'json' | ((entry: LogEntry, useColor: boolean) => string);
    stream?: { write(chunk: string): unknown; isTTY?: boolean };
    skip?: (req: IncomingMessage, res: ServerResponse) => boolean;
    slowThreshold?: number;
    responseTimeHeader?: boolean;
    color?: boolean;
    silent?: boolean;
  }

  interface Middleware {
    (req: IncomingMessage, res: ServerResponse, next?: (err?: unknown) => void): void;
    events: EventEmitter;
    stats(): Stats;
    reset(): void;
  }
}

declare function reqpulse(options?: reqpulse.Options): reqpulse.Middleware;

declare namespace reqpulse {
  const reqpulse: (options?: Options) => Middleware;
  export { reqpulse as default };
  function formatDuration(ms: number): string;
  const FORMATS: readonly string[];
}

export = reqpulse;
