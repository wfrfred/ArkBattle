import { hasSkill, resolveSpCapacity } from "arkbattle/core/unit/capability/skill/index.js";
import { isCharged } from "arkbattle/content/operators/defender/juggernaut/penance/s1.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) => {
    if (!hasSkill(unit) || unit.skill.definition.id !== "skchr_judge_1") {
        return null;
    }

    const { activation, sp } = unit.skill;
    const charged =
        activation === null
            ? sp !== null && sp.value >= resolveSpCapacity(battle, unit)
            : activation.lifecycle === "ACTIVE" && isCharged(activation);

    return charged ? "S1_Charge" : null;
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ variant }) =>
    variant === "CHARGED" ? "S1_Charge" : null;
