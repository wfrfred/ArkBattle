import { ref } from "arkbattle/core/unit/index.js";
import { hasAction, hasExecution } from "arkbattle/core/unit/capability/action/index.js";
import { closingId } from "arkbattle/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/s3.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasAction(unit) && hasExecution(battle, ref(unit), closingId) ? "S3_End" : null;

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === closingId ? "S3_End" : null;
