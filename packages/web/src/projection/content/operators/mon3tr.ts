import { isContentEvent } from "arkbattle/core/battle/index.js";
import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import {
    assaultResumed,
    returnedHome,
} from "arkbattle/content/operators/medic/chain-medic/mon3tr/s3/event.js";
import { isAssaulting } from "arkbattle/content/operators/medic/chain-medic/mon3tr/s3/movement.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    hasSkill(unit) && unit.skill.definition.id === "skchr_monstr_3" && isAssaulting(unit.skill)
        ? "S3_Reborn"
        : null;

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "mon3tr/assault" ? "S3_Reborn" : null;

export const transition: NonNullable<PresentationModule["transition"]> = (event) => {
    if (isContentEvent(event, returnedHome)) {
        return { host: event.payload.host, mode: "S3_Restore" };
    }
    if (isContentEvent(event, assaultResumed)) {
        return { host: event.payload.host, mode: "S3_Reborn" };
    }

    return undefined;
};
