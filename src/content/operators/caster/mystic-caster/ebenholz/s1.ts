import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { timing } from "../attack.js";
import { resetPair } from "../charge.js";
import { volley, type Storage } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Ebenholz } from "./unit.js";

export function createS1(
    p: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    charge: Storage,
) {
    const opening = startup.create("ebenholz/s1-startup", 6);
    const attack = volley(
        p,
        charge,
        "ebenholz/s1",
        timing(18, 3),
        {
            main: "projectile_chr_ebnhlz_s1",
            ordinary: "projectile_chr_ebnhlz_s1_charge",
            special: "projectile_chr_ebnhlz_s1_elite",
        },
        skill.scale,
        p.chargeScale * skill.scale,
        false,
    );
    const enter = compose(
        setTiles(skill.range),
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.interval - 1 })],
        }),
    );
    const leave = compose(setTiles(p.range), actions.removeIntervalContribution(skill.id));
    const activation: skills.ActivationDefinition<object, object, Ebenholz> = {
        trigger: "MANUAL",
        startup: opening.id,
        requirement: skill.cost,
        cost: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({
            state: {},
            duration: { type: "TIME", durationTicks: skill.durationTicks },
        }),
        onStart: (battle, host) => resetPair(update(battle, host, enter), host),
        onEnd: (battle, host) => resetPair(update(battle, host, leave), host),
    };

    return { activation, definitions: [opening, attack], active: attack.id };
}
