// What a running site says about itself during a rehearsal. Client-safe.

export type ServerView = {
  pilot: boolean;
  /** The database's name. Never its address. */
  database: string;
  /** Whether it is one of the disposable rehearsal databases. */
  rehearsal: boolean;
  analytics: { live: boolean; reason: string };
  redis: boolean;
  years: string;
  sections: { id: string; revision: number }[];
  questions: number;
};
