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

export const register: NonNullable<PresentationModule["register"]> = (on) => {
    on(returnedHome, ({ host }, output) => {
        output.transition(host, "S3_Restore");
    });
    on(assaultResumed, ({ host }, output) => {
        output.transition(host, "S3_Reborn");
    });
};
