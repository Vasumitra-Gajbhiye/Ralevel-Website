import mongoose from "mongoose";

// One resource sent in with the Discord /add-resource command. It waits here
// between the preview and the Publish press, and afterwards remembers what was
// added so Undo removes exactly that.

const discordResourceAdditionSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true },
    subject: { type: String, required: true },
    section: { type: String, required: true },
    item: { type: mongoose.Schema.Types.Mixed, required: true },
    discordUserId: { type: String, required: true },
    discordUsername: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "publishing", "published", "undoing", "undone"],
      default: "pending",
    },
    /** The draft already had this link before we published, so Undo leaves it there. */
    keepInDraft: { type: Boolean, default: false },
    /** Set until it's published: previews nobody confirms are cleaned up. */
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

discordResourceAdditionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const DiscordResourceAddition =
  mongoose.models.DiscordResourceAddition ||
  mongoose.model("DiscordResourceAddition", discordResourceAdditionSchema);

export default DiscordResourceAddition;
