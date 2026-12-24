import mongoose from "mongoose";
import {
  applyDashboardEvent,
  dashboardEventSchema,
  dashboardStateSchema,
  initialDashboard
} from "@s3t-pulse/football";
import type {
  DashboardEvent,
  DashboardState
} from "@s3t-pulse/football";
import {
  FootballRequestError
} from "./football.js";
import type {
  FootballMutation,
  FootballStore
} from "./football.js";

interface StreakDocument {
  _id: string;
  dashboard: DashboardState;
  revision: number;
}

const streakSchema = new mongoose.Schema<StreakDocument>({
  _id: { type: String, required: true },
  dashboard: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  revision: {
    type: Number,
    required: true,
    min: 0
  }
}, {
  timestamps: true,
  collection: "streaks",
  strict: "throw"
});

streakSchema.index({ createdAt: -1 });

export const StreakModel = mongoose.model<StreakDocument>(
  "CapstoneStreak",
  streakSchema
);

const receiptSchema = new mongoose.Schema({
  dashboardId: { type: String, required: true },
  eventId: { type: String, required: true, maxlength: 128 },
  actorUid: { type: String, required: true, maxlength: 128 },
  serialized: { type: String, required: true },
  revision: { type: Number, required: true, min: 1 }
}, {
  timestamps: true,
  collection: "football_events",
  strict: "throw"
});

receiptSchema.index(
  { dashboardId: 1, eventId: 1 },
  { unique: true }
);

receiptSchema.index({ createdAt: -1 });

export const FootballEventModel = mongoose.model(
  "CapstoneFootballEvent",
  receiptSchema
);

function checkReceipt(
  receipt: { actorUid: string; serialized: string },
  actorUid: string,
  serialized: string
) {
  if (
    receipt.actorUid !== actorUid ||
    receipt.serialized !== serialized
  ) {
    throw new FootballRequestError(
      409,
      "Event identifier already used"
    );
  }
}

export function createMongoFootballStore(
  dashboardId = "man-dan-fc"
): FootballStore & {
  apply(
    event: DashboardEvent,
    actorUid: string
  ): Promise<FootballMutation>;
} {
  let initialization: Promise<unknown> | undefined;

  function ensureInitialized() {
    initialization ??= StreakModel.updateOne(
      { _id: dashboardId },
      {
        $setOnInsert: {
          dashboard: structuredClone(initialDashboard),
          revision: 0,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      },
      {
        upsert: true,
        timestamps: false
      }
    ).exec();

    return initialization;
  }

  async function read(): Promise<DashboardState> {
    await ensureInitialized();

    const record = await StreakModel.findById(dashboardId)
      .lean()
      .exec();

    if (!record) {
      throw new Error("Football snapshot unavailable");
    }

    return dashboardStateSchema.parse(record.dashboard);
  }

  async function apply(
    input: DashboardEvent,
    actorUid: string
  ): Promise<FootballMutation> {
    if (!actorUid.trim()) {
      throw new FootballRequestError(401, "Authentication required");
    }

    const event = dashboardEventSchema.parse(input);
    const serialized = JSON.stringify(event);

    await ensureInitialized();

    try {
      return await mongoose.connection.transaction(async session => {
        const existing = await FootballEventModel.findOne({
          dashboardId,
          eventId: event.eventId
        }).session(session).lean().exec();

        const current = await StreakModel.findById(dashboardId)
          .session(session)
          .lean()
          .exec();

        if (!current) {
          throw new Error("Football snapshot unavailable");
        }

        const previous = dashboardStateSchema.parse(
          current.dashboard
        );

        if (existing) {
          checkReceipt(existing, actorUid, serialized);

          return {
            dashboard: previous,
            duplicate: true
          };
        }

        if (
          event.type === "reaction.created" &&
          !previous.matches.some(
            match => match.id === event.payload.matchId
          )
        ) {
          throw new FootballRequestError(
            422,
            "Reaction must reference an existing match"
          );
        }

        const reduced = applyDashboardEvent(previous, event);

        // Durable receipts preserve deduplication beyond this UI window.
        const dashboard = dashboardStateSchema.parse({
          ...reduced,
          processedEventIds: reduced.processedEventIds.slice(-1000)
        });

        await StreakModel.updateOne(
          { _id: dashboardId },
          {
            $set: { dashboard },
            $inc: { revision: 1 }
          },
          { session, runValidators: true }
        ).exec();

        await FootballEventModel.create([{
          dashboardId,
          eventId: event.eventId,
          actorUid,
          serialized,
          revision: current.revision + 1
        }], { session });

        return {
          dashboard,
          duplicate: false
        };
      });
    } catch (error: unknown) {
      const duplicateKey =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000;

      if (!duplicateKey) {
        throw error;
      }

      const existing = await FootballEventModel.findOne({
        dashboardId,
        eventId: event.eventId
      }).lean().exec();

      if (!existing) {
        throw error;
      }

      checkReceipt(existing, actorUid, serialized);

      return {
        dashboard: await read(),
        duplicate: true
      };
    }
  }

  return { read, apply };
}
