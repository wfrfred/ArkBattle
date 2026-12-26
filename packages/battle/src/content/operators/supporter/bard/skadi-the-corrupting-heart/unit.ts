import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { create as card } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit } from "../../../common/unit.js";
import { enter, initial, type Bard } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { combined, seabornCard } from "./summons/card.js";
import { predation, regeneration } from "./talent.js";

function activation({ skill, reduction }: Parameters) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, reduction);

        case "S2":
            return createS2(skill, reduction);

        case "S3":
            return createS3(skill, reduction);
    }
}

export function createLoadout(parameters: Parameters): Loadout<Bard["definition"]> {
    const { skill, seaborn, ensemble, recovery } = parameters;
    const hunt = parameters.predation && predation(parameters.predation);
    const definition: Definition<object, object, Bard> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: activation(parameters),
        onEnter(battle, host) {
            battle = enter(battle, host, ensemble, combined);

            if (hunt) {
                battle = install(battle, host, hunt, initial(host, [])).state;
            }

            return install(battle, host, regeneration(host, recovery), initial(host, [])).state;
        },
    };

    return {
        unitDefinition: {
            ...baseUnit(operatorId, { base: "SUPPORTER", sub: "BARD" }, parameters),
            skill: { definition },
            hooks: Hooks.empty(),
        },
        associatedCards: seaborn ? [seabornCard(seaborn)] : [],
    };
}

export function create(parameters: Parameters): Bard["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return card({ cost, redeployTime, placement: position });
}
