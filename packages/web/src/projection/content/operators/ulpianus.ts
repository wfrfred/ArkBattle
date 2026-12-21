import { isContentEvent } from "arkbattle/core/battle/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import {
    returnedHome,
    returnStarted,
    voyageResumed,
} from "arkbattle/content/operators/guard/crusher/ulpianus/s3/event.js";
import {
    isBackHome,
    isOnVoyage,
} from "arkbattle/content/operators/guard/crusher/ulpianus/s3/movement.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    if (!hasSkill(unit) || unit.skill.definition.id !== "skchr_ulpia_3") {
        return null;
    }
    if (isBackHome(unit.skill)) {
        return "S3_Restore";
    }

    return isOnVoyage(unit.skill) ? "S3_Respawn_A" : null;
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "ulpianus/s3-attack" ? "S3_Respawn_A" : null;

export const transition: NonNullable<PresentationModule["transition"]> = (event) => {
    if (isContentEvent(event, returnStarted)) {
        return { host: event.payload.host, mode: "RETURN" };
    }
    if (isContentEvent(event, returnedHome)) {
        return { host: event.payload.host, mode: "S3_Restore" };
    }
    if (isContentEvent(event, voyageResumed)) {
        return { host: event.payload.host, mode: "S3_Respawn_A" };
    }

    return undefined;
};
