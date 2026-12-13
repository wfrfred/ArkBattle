import type { State } from "../../../../../core/battle/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack, createNormal } from "../attack.js";
import { timing, enhance, clear } from "./combat.js";
import type { S2 } from "./parameters.js";
import type { Ulpianus } from "./unit.js";

export function createS2(skill: S2) {
    const normal = createNormal(timing(16));
    const begin = startup.create("ulpianus/s2-begin", 5);
    const mode = createAttack("ulpianus/s2-attack", timing(21));
    const { id, cost, sp } = skill;
    const bonus = compose(
        enhance(skill),
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.block }],
        }),
    );
    const remove = compose(clear(id), blocker.removeCapacityContribution(id));
    const definition: skills.Definition<object, object, Ulpianus> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: begin.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, mode.id),
            onEnd: (battle, host) => resetAttack(update(battle, host, remove), host, normal.id),
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, begin, mode],
            select: (battle: State, self: Ulpianus) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? mode.id : normal.id],
            }),
        },
    };
}
