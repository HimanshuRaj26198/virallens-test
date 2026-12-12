import type { Response } from 'express';

// A Server-Sent Events writer. Headers are only sent with the first event, so an error before
// anything is streamed (e.g. a 404) still goes through the normal JSON error handler.
export type EventStream = {
  send(event: string, data: unknown): void;
  end(): void;
  readonly started: boolean;
};

export function createEventStream(res: Response): EventStream {
  let started = false;
  return {
    send(event, data) {
      if (res.writableEnded) return;
      if (!started) {
        res.status(200);
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Connection', 'keep-alive');
        // Stops proxies (nginx and similar) from buffering the stream into one late response.
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();
        started = true;
      }
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    end() {
      if (!res.writableEnded) res.end();
    },
    get started() {
      return started;
    },
  };
}
