import { ref } from "arkbattle/core/unit/index.js";
import { hasAction, hasExecution } from "arkbattle/core/unit/capability/action/index.js";
import { endingId } from "arkbattle/content/operators/caster/core-caster/logos/s3.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasAction(unit) && hasExecution(battle, ref(unit), endingId) ? "S3_End" : null;

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === endingId ? "S3_End" : null;
