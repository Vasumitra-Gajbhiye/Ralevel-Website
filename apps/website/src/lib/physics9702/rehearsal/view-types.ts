// What a running site says about itself during a rehearsal. Client-safe.

export type ServerView = {
  pilot: boolean;
  /** The database's name. Never its address. */
  database: string;
  /** Whether it is one of the disposable rehearsal databases. */
  rehearsal: boolean;
  analytics: { live: boolean; reason: string };
  redis: boolean;
  /** Whether "Report an issue" stores anything: "off", "receipts" or, outside a rehearsal, "on". */
  reports: "on" | "receipts" | "off";
  /** Whether this session's sign-in pages are closed. */
  accountsClosed: boolean;
  years: string;
  sections: { id: string; revision: number }[];
  questions: number;
  /** The version of each question a new set would use. IDs and numbers only: no wording, no answer. */
  current: { id: string; revision: number }[];
};
