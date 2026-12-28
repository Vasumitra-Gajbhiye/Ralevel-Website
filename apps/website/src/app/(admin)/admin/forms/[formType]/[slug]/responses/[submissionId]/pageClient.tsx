"use client";

import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import {
  resolveDecisionEmailTemplates,
  stripIntakeSuffix,
  substituteDecisionVars,
  type DecisionEmailTemplates,
  type DecisionStatus,
} from "@/lib/emails/decisionEmail";
import { resolveSubmitterEmail } from "@/lib/forms/submitterContact";
import {
  ArrowLeft,
  Check,
  FileText,
  Image as ImageIcon,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useMemo, useState } from "react";
import DecisionEmailModal, {
  type SubmissionDecision,
} from "./DecisionEmailModal";

type Props = {
  submission: Submission;
  form: any;
  canVote: boolean;
  decisionEmailTemplates: DecisionEmailTemplates;
};

type Vote = {
  adminId: string;
  adminName: string;
  vote: 1 | -1;
  votedAt?: string;
};

type Submission = {
  _id: string;
  responses: Record<string, any>;
  createdAt: string;
  submitterName?: string;
  submitterEmail?: string;
  sessionEmail?: string;
  cycleId?: number;
  formType?: string;
  votes?: Vote[];
  decision?: SubmissionDecision | null;
  files?: {
    fieldId: string;
    originalName: string;
    mimeType: string;
    size?: number;
    key: string;
    url: string;
  }[];
};

function formatDate(date: string) {
  return new Date(date).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function SubmissionPageClient({
  submission,
  form,
  canVote,
  decisionEmailTemplates,
}: Props) {
  const [votes, setVotes] = useState(submission.votes ?? []);
  const [voting, setVoting] = useState<1 | -1 | null>(null);
  const [decision, setDecision] = useState<SubmissionDecision | null>(
    submission.decision ?? null,
  );
  const [modalDecision, setModalDecision] = useState<DecisionStatus | null>(
    null,
  );

  const upvotes = votes?.filter((v) => v.vote === 1).length ?? 0;
  const downvotes = votes?.filter((v) => v.vote === -1).length ?? 0;

  const { user } = useUser();

  const currentAdminId = user?.primaryEmailAddress?.emailAddress;

  const currentVote = votes.find((v) => v.adminId === currentAdminId)?.vote;

  const netScore = upvotes - downvotes;

  const templates = useMemo(
    () => resolveDecisionEmailTemplates(decisionEmailTemplates),
    [decisionEmailTemplates],
  );

  const submitterEmail = useMemo(
    () => resolveSubmitterEmail(submission, form),
    [submission, form],
  );

  const emailVars = useMemo(
    () => ({
      name: submission.submitterName,
      email: submitterEmail,
      formTitle: stripIntakeSuffix(form.title || "your application"),
      formType: form.formType || submission.formType,
      cycle: form.cycleId ?? submission.cycleId,
    }),
    [submission, form, submitterEmail],
  );

  const modalInitial = useMemo(() => {
    if (!modalDecision) return { subject: "", body: "" };
    const template = templates[modalDecision];
    return {
      subject: substituteDecisionVars(template.subject, emailVars),
      body: substituteDecisionVars(template.body, emailVars),
    };
  }, [modalDecision, templates, emailVars]);

  const handleVote = async (vote: 1 | -1) => {
    try {
      setVoting(vote);

      const res = await fetch("/api/forms/submissions/vote", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submission._id,
          vote,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        console.error(json.error);
        return;
      }

      setVotes(json.votes);
    } catch (err) {
      console.error(err);
    } finally {
      setVoting(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
      {/* BACK */}
      <Link
        href={`/admin/forms/${form.formType}/${form.slug}`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to responses
      </Link>

      {/* HEADER */}
      <div className="space-y-2">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-semibold">
            Response #{submission._id.slice(-6)}
          </h1>
          {decision && (
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${
                decision.status === "accepted"
                  ? "border-green-200 bg-green-50 text-green-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {decision.status === "accepted" ? "Accepted" : "Rejected"}
            </span>
          )}
        </div>

        <p className="text-sm text-muted-foreground">
          Submitted on {formatDate(submission.createdAt)}
        </p>
        {decision && (
          <p className="text-sm text-muted-foreground">
            Decision email sent by {decision.sentByAdminName} on{" "}
            {formatDate(decision.sentAt)}
            {decision.email.wasPersonalized ? " (personalized)" : ""}
          </p>
        )}
      </div>

      {/* CONTENT */}
      <div className="space-y-10">
        {form.sections.map((section: any) => {
          const sectionResponses = submission.responses?.[section.id] || {};

          return (
            <section key={section.id} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold">{section.title}</h2>

                {section.subtitle && (
                  <p className="text-sm text-muted-foreground">
                    {section.subtitle}
                  </p>
                )}
              </div>

              <div className="space-y-4">
                {section.fields.map((field: any) => {
                  const value = sectionResponses[field.id];
                  const fieldFiles = submission.files?.filter(
                    (f) => String(f.fieldId) === String(field.id),
                  );
                  if (
                    (value === undefined || value === null) &&
                    field.type !== "file" &&
                    !submission.files?.some(
                      (f) => String(f.fieldId) === String(field.id),
                    )
                  )
                    return null;

                  return (
                    <div key={field.id} className="space-y-1">
                      <p className="text-sm font-medium">{field.label}</p>

                      {field.type === "file" ? (
                        <div className="space-y-2">
                          {fieldFiles?.length ? (
                            fieldFiles.map((file, i) => {
                              const isImage =
                                file.mimeType?.startsWith("image/");
                              const isPdf = file.mimeType === "application/pdf";

                              return (
                                <a
                                  key={i}
                                  href={file.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-3 rounded-lg border px-4 py-3 text-sm hover:bg-muted/50"
                                >
                                  {isImage ? (
                                    <img
                                      src={file.url}
                                      alt={file.originalName}
                                      className="h-12 w-12 rounded-md object-cover border"
                                    />
                                  ) : (
                                    <div className="flex h-12 w-12 items-center justify-center rounded-md border bg-muted">
                                      {isPdf ? (
                                        <FileText className="h-5 w-5 text-muted-foreground" />
                                      ) : (
                                        <ImageIcon className="h-5 w-5 text-muted-foreground" />
                                      )}
                                    </div>
                                  )}

                                  <div className="flex flex-col overflow-hidden">
                                    <span className="truncate font-medium">
                                      {file.originalName}
                                    </span>

                                    {file.size && (
                                      <span className="text-xs text-muted-foreground">
                                        {(file.size / 1024).toFixed(1)} KB
                                      </span>
                                    )}
                                  </div>
                                </a>
                              );
                            })
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              No files uploaded
                            </p>
                          )}
                        </div>
                      ) : field.type === "textarea" ? (
                        <div className="rounded-lg border bg-muted/40 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                          {value}
                        </div>
                      ) : field.type === "url" ? (
                        <a
                          href={value}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-blue-600 underline"
                        >
                          {value}
                        </a>
                      ) : (
                        <p className="text-sm text-muted-foreground">{value}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* MODERATION PANEL */}
      <div className="sticky bottom-0 z-20 mt-16 bg-gradient-to-t from-background via-background/95 to-transparent pt-10">
        <div className="mx-auto max-w-4xl rounded-2xl border bg-muted/40 backdrop-blur-md px-6 py-6 shadow-xl space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-6">
              <div className="flex flex-col items-center">
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  Score
                </span>
                <span
                  className={`text-2xl font-semibold ${
                    netScore > 0
                      ? "text-green-600"
                      : netScore < 0
                        ? "text-red-600"
                        : "text-foreground"
                  }`}
                >
                  {netScore}
                </span>
              </div>

              {canVote ? (
                <div className="flex items-center gap-3">
                  <button
                    disabled={voting !== null}
                    onClick={() => handleVote(1)}
                    className={`
              flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition
              ${
                currentVote === 1
                  ? "bg-green-100 border-green-300 text-green-700"
                  : "hover:bg-green-50"
              }
            `}
                  >
                    {voting === 1 ? <Spinner /> : <ThumbsUp className="h-4 w-4" />}
                    <span>{upvotes}</span>
                  </button>

                  <button
                    disabled={voting !== null}
                    onClick={() => handleVote(-1)}
                    className={`
              flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition
              ${
                currentVote === -1
                  ? "bg-red-100 border-red-300 text-red-700"
                  : "hover:bg-red-50"
              }
            `}
                  >
                    {voting === -1 ? <Spinner /> : <ThumbsDown className="h-4 w-4" />}
                    <span>{downvotes}</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-2 rounded-full border px-4 py-2">
                    <ThumbsUp className="h-4 w-4" />
                    {upvotes}
                  </span>
                  <span className="flex items-center gap-2 rounded-full border px-4 py-2">
                    <ThumbsDown className="h-4 w-4" />
                    {downvotes}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              {decision ? (
                <div
                  className={`text-sm font-medium ${
                    decision.status === "accepted"
                      ? "text-green-700"
                      : "text-red-700"
                  }`}
                >
                  {decision.status === "accepted"
                    ? "Acceptance email sent"
                    : "Rejection email sent"}
                </div>
              ) : canVote ? (
                <>
                  <Button
                    size="sm"
                    className="gap-1.5 bg-green-600 hover:bg-green-700"
                    onClick={() => setModalDecision("accepted")}
                    disabled={!submitterEmail}
                    title={
                      submitterEmail
                        ? `Send acceptance email to ${submitterEmail}`
                        : "No submitter email found in this response"
                    }
                  >
                    <Check className="h-4 w-4" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="gap-1.5"
                    onClick={() => setModalDecision("rejected")}
                    disabled={!submitterEmail}
                    title={
                      submitterEmail
                        ? `Send rejection email to ${submitterEmail}`
                        : "No submitter email found in this response"
                    }
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </Button>
                </>
              ) : (
                <div className="text-xs text-muted-foreground">
                  {currentVote === 1 && "You approved this"}
                  {currentVote === -1 && "You rejected this"}
                  {currentVote === undefined && "View only"}
                </div>
              )}
            </div>
          </div>

          {votes?.length > 0 && (
            <div className="border-t pt-4 space-y-3">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Moderation Activity
              </div>

              <div className="space-y-2">
                {votes.map((vote: any) => (
                  <div
                    key={vote.adminId}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                        {vote.adminName?.charAt(0).toUpperCase()}
                      </div>

                      <span>{vote.adminName}</span>
                    </div>

                    <div
                      className={`flex items-center gap-1 ${
                        vote.vote === 1 ? "text-green-600" : "text-red-600"
                      }`}
                    >
                      {vote.vote === 1 ? (
                        <>
                          <ThumbsUp className="h-4 w-4" />
                          <span className="text-xs">Approved</span>
                        </>
                      ) : (
                        <>
                          <ThumbsDown className="h-4 w-4" />
                          <span className="text-xs">Rejected</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {modalDecision && (
        <DecisionEmailModal
          open={!!modalDecision}
          onOpenChange={(open) => {
            if (!open) setModalDecision(null);
          }}
          decision={modalDecision}
          submissionId={submission._id}
          submitterEmail={submitterEmail}
          initialSubject={modalInitial.subject}
          initialBody={modalInitial.body}
          onSent={(next) => setDecision(next)}
        />
      )}
    </div>
  );
}
