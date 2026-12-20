import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import mongoose from "mongoose";
import DiscordAppealSubmission from "../../models/DiscordAppealSubmission.js";
import { reviewDiscordAppealSubmission } from "../appeals.js";

Object.assign(process.env, {
  MONGODB_URI: "mongodb://127.0.0.1:27017/appeals_mock",
  DISCORD_PUBLIC_KEY: "test-key",
  DISCORD_BOT_TOKEN: "test-token",
  DISCORD_GUILD_ID: "123",
  DISCORD_BAN_APPEAL_CHANNEL_ID: "456",
  DISCORD_APPEAL_REVIEWER_ROLE_IDS: "789",
  RESEND_API_KEY: "test-email-key",
  RESEND_BASE_URL: "https://api.resend.com",
});

const input = {
  submissionId: "submission",
  reviewerDiscordUserId: "987",
  reviewerUsername: "reviewer",
  action: "approve" as const,
};

type Claim = { token: string; expiresAt: Date };
type ReviewFilter = {
  _id: string;
  status?: string;
  "banApprovalClaim.token"?: string | { $exists: boolean };
  $or?: [{ "banApprovalClaim.token": { $exists: boolean } }, { "banApprovalClaim.expiresAt": { $lte: Date } }];
};
type ReviewUpdate = {
  $set?: { banApprovalClaim?: Claim; status?: string };
  $unset?: { banApprovalClaim: string };
};

function setup(t: TestContext, unbanResponse: () => Promise<Response>) {
  const submission: {
    _id: string;
    discordUserId?: string;
    appealType: string;
    status: string;
    submitterEmail: string;
    banApprovalClaim?: Claim;
  } = {
    _id: input.submissionId,
    discordUserId: "123456789012345678",
    appealType: "ban",
    status: "pending",
    submitterEmail: "appellant@example.test",
  };
  const events: string[] = [];

  t.mock.method(mongoose, "connect", async () => mongoose);
  t.mock.method(console, "error", () => {});
  t.mock.method(DiscordAppealSubmission, "findById", async () => ({ ...submission }));
  t.mock.method(DiscordAppealSubmission, "findOneAndUpdate", async (filter: ReviewFilter, update: ReviewUpdate, options: { new: boolean }) => {
    assert.equal(filter._id, submission._id);
    assert.equal(filter.status, "pending");
    if (submission.status !== "pending") return null;

    const previous = { ...submission };
    if (update.$set?.banApprovalClaim) {
      const expiry = filter.$or?.[1]["banApprovalClaim.expiresAt"].$lte;
      assert.ok(expiry);
      if (submission.banApprovalClaim && submission.banApprovalClaim.expiresAt > expiry) return null;
      submission.banApprovalClaim = update.$set.banApprovalClaim;
      events.push("claim");
    } else {
      const token = filter["banApprovalClaim.token"];
      if (typeof token === "string") {
        if (token !== submission.banApprovalClaim?.token) return null;
      } else if (submission.banApprovalClaim) {
        return null;
      }
      assert.ok(update.$set?.status);
      submission.status = update.$set.status;
      delete submission.banApprovalClaim;
      events.push(submission.status);
    }
    return options.new ? { ...submission } : previous;
  });
  t.mock.method(DiscordAppealSubmission, "updateOne", async (filter: ReviewFilter, update: ReviewUpdate) => {
    assert.equal(filter["banApprovalClaim.token"], submission.banApprovalClaim?.token);
    assert.ok(update.$unset && "banApprovalClaim" in update.$unset);
    delete submission.banApprovalClaim;
  });
  t.mock.method(globalThis, "fetch", async (url: RequestInfo | URL, options?: RequestInit) => {
    if (String(url).endsWith("/members/987")) {
      return Response.json({ roles: ["789"] });
    }
    if (String(url) === "https://api.resend.com/emails") {
      assert.ok(submission.status === "approved" || submission.status === "rejected");
      events.push("email");
      return Response.json({ id: "test-email-id" });
    }
    assert.equal(String(url), `https://discord.com/api/v10/guilds/123/bans/${submission.discordUserId}`);
    assert.equal(options?.method, "DELETE");
    assert.equal(submission.status, "pending");
    events.push("unban");
    return unbanResponse();
  });

  return { submission, events };
}

test("approving a ban appeal removes the ban before recording approval", async (t) => {
  const { events, submission } = setup(t, async () => new Response(null, { status: 204 }));
  const result = await reviewDiscordAppealSubmission(input);
  assert.equal(result.ok, true);
  assert.equal(submission.status, "approved");
  assert.deepEqual(events, ["claim", "unban", "approved", "email"]);
});

test("a Discord permission failure leaves the appeal pending and retryable", async (t) => {
  const { events, submission } = setup(t, async () => new Response(null, { status: 403 }));
  const result = await reviewDiscordAppealSubmission(input);
  assert.equal(result.ok, false);
  assert.equal(submission.status, "pending");
  assert.equal(submission.banApprovalClaim, undefined);
  assert.deepEqual(events, ["claim", "unban"]);
});

test("an already removed ban allows approval to finish", async (t) => {
  const { submission } = setup(t, async () => Response.json({ code: 10026 }, { status: 404 }));
  assert.equal((await reviewDiscordAppealSubmission(input)).ok, true);
  assert.equal(submission.status, "approved");
});

test("an unknown guild is not treated as a successful unban", async (t) => {
  const { submission } = setup(t, async () => Response.json({ code: 10004 }, { status: 404 }));
  assert.equal((await reviewDiscordAppealSubmission(input)).ok, false);
  assert.equal(submission.status, "pending");
});

test("a rejection never removes the ban", async (t) => {
  const { events, submission } = setup(t, async () => {
    assert.fail("rejection must not call Discord to remove the ban");
  });
  assert.equal((await reviewDiscordAppealSubmission({ ...input, action: "reject" })).ok, true);
  assert.equal(submission.status, "rejected");
  assert.deepEqual(events, ["rejected", "email"]);
});

test("a rejection cannot race an unban already in progress", async (t) => {
  let finishUnban!: (response: Response) => void;
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => { markStarted = resolve; });
  const response = new Promise<Response>((resolve) => { finishUnban = resolve; });
  const { submission } = setup(t, () => { markStarted(); return response; });

  const approval = reviewDiscordAppealSubmission(input);
  await started;
  assert.equal((await reviewDiscordAppealSubmission(input)).ok, false);
  const rejection = await reviewDiscordAppealSubmission({ ...input, action: "reject" });
  assert.equal(rejection.ok, false);
  assert.equal(submission.status, "pending");
  finishUnban(new Response(null, { status: 204 }));
  assert.equal((await approval).ok, true);
  assert.equal(submission.status, "approved");
});

test("an interrupted unban can be retried after the claim expires", async (t) => {
  let attempts = 0;
  const { events, submission } = setup(t, async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("Network interrupted");
    return Response.json({ code: 10026 }, { status: 404 });
  });

  assert.equal((await reviewDiscordAppealSubmission(input)).ok, false);
  assert.ok(submission.banApprovalClaim);
  assert.equal((await reviewDiscordAppealSubmission(input)).ok, false);
  submission.banApprovalClaim.expiresAt = new Date(0);
  assert.equal((await reviewDiscordAppealSubmission({ ...input, action: "reject" })).ok, false);
  assert.equal((await reviewDiscordAppealSubmission(input)).ok, true);
  assert.equal(submission.status, "approved");
  assert.deepEqual(events, ["claim", "unban", "claim", "unban", "approved", "email"]);
});

test("a permission failure during recovery preserves the earlier unban claim", async (t) => {
  const { submission } = setup(t, async () => new Response(null, { status: 403 }));
  submission.banApprovalClaim = { token: "interrupted", expiresAt: new Date(0) };

  assert.equal((await reviewDiscordAppealSubmission(input)).ok, false);
  assert.equal(submission.status, "pending");
  assert.ok(submission.banApprovalClaim);
  assert.equal((await reviewDiscordAppealSubmission({ ...input, action: "reject" })).ok, false);
});
