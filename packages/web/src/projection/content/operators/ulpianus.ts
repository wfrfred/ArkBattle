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

export const register: NonNullable<PresentationModule["register"]> = (on) => {
    on(returnStarted, ({ host }, output) => {
        output.transition(host, "RETURN");
    });
    on(returnedHome, ({ host }, output) => {
        output.transition(host, "S3_Restore");
    });
    on(voyageResumed, ({ host, inPlace }, output) => {
        output.transition(host, inPlace ? "S3_Respawn_B" : "S3_Respawn_A");
    });
};
