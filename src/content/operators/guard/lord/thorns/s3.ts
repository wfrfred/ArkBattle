import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Attachment } from "./poison.js";
import type { Thorns } from "./unit.js";

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    poison: Attachment | null,
) {
    const { id, cost, sp } = skill;
    const attack = createAttack(
        "thorns/destreza",
        "projectile_chr_thorns_s3",
        1,
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 24,
            triggers: [{ type: "RELEASE", offsetTicks: 9 }],
            minScale: 0.1,
            maxScale: 1,
        },
        poison,
    );

    function bonus(power: number, speed: number) {
        return compose(
            setTiles(skill.range),
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: power })],
            }),
            actions.setSpeedContribution({
                id,
                group: null,
                value: [modifier({ addition: speed })],
            }),
        );
    }

    const first = bonus(skill.attack, skill.speed);
    const permanent = bonus(skill.permanentAttack, skill.permanentSpeed);
    const definition: Definition<object, object, Thorns> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: (battle, host) => ({
                state: {},
                duration: host.get(battle)!.skill.activated
                    ? { type: "INFINITE" }
                    : { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host, self) =>
                resetAttack(
                    update(battle, host, self.duration.type === "INFINITE" ? permanent : first),
                    host,
                    attack,
                ),
            onEnd(battle, host) {
                const clear = compose(
                    setTiles(host.get(battle)!.definition.range.tiles),
                    offense.removeAttackContribution(id),
                    actions.removeSpeedContribution(id),
                );

                return resetAttack(update(battle, host, clear), host, "normal-attack");
            },
        },
    };

    return { attack, skill: definition };
}
