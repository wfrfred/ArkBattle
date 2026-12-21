import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import { isCharged } from "arkbattle/content/operators/caster/phalanx-caster/carnelian/attack.js";
import type { PresentationModule } from "../../presentations.js";

function skillMode(id: string, charged: boolean) {
    switch (id) {
        case "skchr_billro_1":
        case "carnelian/sandstorm":
            return charged ? "S1_Enhance" : "S1";
        case "skchr_billro_2":
        case "carnelian/shackles":
            return charged ? "S2_Enhance" : "S2";
        case "skchr_billro_3":
        case "carnelian/feast":
            return charged ? "S3_Enhance" : "S3";
        default:
            return null;
    }
}

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    if (!hasSkill(unit) || unit.skill.activation?.lifecycle !== "ACTIVE") {
        return null;
    }

    return skillMode(unit.skill.definition.id, isCharged(unit.skill.activation));
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId, variant }) =>
    skillMode(actionId, variant === "CHARGED");
