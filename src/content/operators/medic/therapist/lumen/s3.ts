import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { hpRatio } from "../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { forHost } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as ammo from "../../../../common/actions/ammo.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    type State,
} from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import type { HealSnapshot } from "../../../common/healing.js";
import { slot } from "../../direct-healing.js";
import { candidates, normal as normalBehavior } from "../attack.js";
import { projectile, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { purify } from "./purify.js";
import type { Lumen } from "./unit.js";

const commonId = "lumen/common-heal";
const specialId = "lumen/special-heal";

function sharePeriod(other: string): actions.ExecutionCallback<object, State, Lumen> {
    return (battle, host, self, action) => {
        const paired = host.get(battle)!.action.actions.get(other)!;
        battle = actions.setCooldown(battle, ref(paired), action.get(battle)!.cooldown);

        return faceTarget(battle, host, self);
    };
}

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const opening = startup.create("lumen/lantern-startup", 10);
    const empowered = singleTarget.create<Lumen, HealSnapshot>(
        projectile("projectile_chr_lumen_s3_2"),
        (battle, host, target, snapshot) => {
            const current = host.get(battle);
            const source = current === undefined ? null : host;
            const power =
                current === undefined ? snapshot.power : offense.resolveAttack(battle, current);
            const request = { source, target, parameters: { power, multiplier: 1 } };
            const formula = healing.formula(battle, request, source);
            if (formula.value === undefined) {
                return formula.state;
            }

            const prepared = healing.output({
                ...formula,
                value: { amount: formula.value.amount * skill.scale },
            });
            battle = prepared.state;

            if (prepared.value !== undefined && source !== null) {
                battle = purify(battle, source, target);
            }

            return healing.apply({ ...prepared, state: battle }).state;
        },
    );
    const loop = timing(11);
    const common = createPrepared<object, object, Lumen>({
        ...slot,
        ...normalBehavior(projectile("projectile_chr_lumen_s3_1"), loop, loop),
        id: commonId,
        onStart: sharePeriod(specialId),
    });
    const special = ammo.create<Lumen>({
        ...slot,
        id: specialId,
        ammoPerAction: 1,
        spareable: true,
        consumeAt: "RELEASE",
        checkAt: "ACTION_END",
        prepare(battle, host) {
            const injured = candidates(battle, host.get(battle)!).filter((target) =>
                forHost(battle, ref(target)).some((effect) => effect.resistable),
            );

            return {
                state: battle,
                value: {
                    hitType: null,
                    timing: loop,
                    targets: topK(injured, 1, chain(hpRatio, hatred(battle))).map(ref),
                },
            };
        },
        onStart: sharePeriod(commonId),
        output: (battle, host, self) =>
            empowered(battle, host, self.state.round.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
            }),
    });
    const start = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(skill.id),
        actions.removeSpeedContribution(skill.id),
    );
    const definition: skills.Definition<object, object, Lumen> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.ammo } }),
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, start), host, special);

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return actions.clearCooldown(
                    battle,
                    ref(host.get(battle)!.action.actions.get(common)!),
                );
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    };

    return { opening, common, special, skill: definition };
}
