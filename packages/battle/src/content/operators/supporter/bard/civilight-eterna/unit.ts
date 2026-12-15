import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { create as card } from "../../../common/card.js";
import { baseUnit } from "../../../common/unit.js";
import { recovery } from "../sampling.js";
import { enter, initial, nearby, type Bard } from "../trait.js";
import { enhanced, launch, ordinary } from "./dust.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { echo } from "./talent.js";

function activation({ skill, dust }: Parameters) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, dust);

        case "S2":
            return createS2(skill, dust);

        case "S3":
            return createS3(skill, dust);
    }
}

export function create(parameters: Parameters): Bard["definition"] {
    const { skill, dust, ensemble } = parameters;
    const protection = parameters.echo === null ? null : echo(parameters.echo);
    const activeRate = skill.type === "S2" ? parameters.recovery : skill.recovery;
    const definition: Definition<object, object, Bard> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: activation(parameters),
        onEnter(battle, host) {
            battle = enter(battle, host, ensemble, nearby);

            if (protection) {
                battle = install(battle, host, protection, initial(host, [])).state;
            }

            const aura = recovery(host, nearby, TICKS_PER_SECOND, (state, target) => {
                const rate =
                    host.get(state)?.skill.activation?.lifecycle === "ACTIVE"
                        ? activeRate
                        : parameters.recovery;

                return rate * (enhanced(state, host, target) ? dust.multiplier : 1);
            });
            battle = install(battle, host, aura, initial(host, [])).state;

            return launch(battle, host, dust, ordinary(dust));
        },
    };

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "BARD" }, parameters),
        skill: { definition },
        hooks: Hooks.empty(),
    };
}
export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return card({ cost, redeployTime, placement: position });
}
