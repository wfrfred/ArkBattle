import { hasSkill, startupExecution } from "arkbattle/core/unit/capability/skill/index.js";
import { isCharged } from "arkbattle/content/operators/guard/arts-fighter/viviana/s1.js";
import { isEnhanced } from "arkbattle/content/operators/guard/arts-fighter/viviana/s3.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    if (!hasSkill(unit)) {
        return null;
    }
    const { activation, definition } = unit.skill;
    if (definition.id === "skchr_vvana_1") {
        return isCharged(unit.skill) ? "S1" : null;
    }
    if (
        definition.id === "skchr_vvana_3" &&
        (activation?.lifecycle === "ACTIVE" || startupExecution(unit)?.lifecycle === "ACTIVE")
    ) {
        return isEnhanced(unit.skill) ? "S3_2" : "S3_1";
    }

    return null;
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({
    actionId,
    variant,
}) => {
    if (actionId === "viviana/flicker") {
        return variant === "ENHANCED" ? "S3_2" : "S3_1";
    }

    return variant === "CHARGED" ? "S1" : null;
};
