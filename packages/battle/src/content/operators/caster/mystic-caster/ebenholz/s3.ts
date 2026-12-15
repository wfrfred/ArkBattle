import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { timing } from "../attack.js";
import { resetPair } from "../charge.js";
import { volley, type Storage } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Ebenholz } from "./unit.js";

export function createS3(
    p: Parameters,
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    charge: Storage,
) {
    const { id } = skill;
    const attack = volley(
        p,
        charge,
        "ebenholz/s3",
        timing(50, 10),
        {
            main: "projectile_chr_ebnhlz_s3_elite",
            ordinary: "projectile_chr_ebnhlz_s3_elite_charge",
            special: "projectile_chr_ebnhlz_s3_elite_charge",
        },
        1,
        p.chargeScale * skill.talentMultiplier,
        true,
    );
    const enter = compose(
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
    );
    const leave = compose(
        actions.removeSpeedContribution(id),
        offense.removeAttackContribution(id),
    );
    const activation: skills.ActivationDefinition<object, object, Ebenholz> = {
        trigger: "MANUAL",
        startup: null,
        requirement: skill.cost,
        cost: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({
            state: {},
            duration: { type: "TIME", durationTicks: skill.durationTicks },
        }),
        operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
        onStart(battle, host) {
            const stored = host.get(battle)!.action.actions.get(charge)!;
            const { energy } = stored.state;
            battle = actions.setState(battle, ref(stored), { energy, special: energy });

            return resetPair(update(battle, host, enter), host);
        },
        onEnd(battle, host) {
            const stored = host.get(battle)!.action.actions.get(charge)!;
            const { energy } = stored.state;
            battle = actions.setState(battle, ref(stored), {
                energy,
                special: Math.min(p.special, energy),
            });

            return resetPair(update(battle, host, leave), host);
        },
    };

    return { activation, definitions: [attack], active: attack.id };
}
