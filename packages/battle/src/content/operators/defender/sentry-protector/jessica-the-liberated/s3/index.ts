import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/common/ref.js";
import { install } from "../../../../../../core/effect/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../../core/unit/index.js";
import * as ammo from "../../../../../common/actions/ammo.js";
import { faceTarget, resetAttack, roundHit } from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { targets } from "../../targeting.js";
import { closeMode, shot, timing } from "../attack.js";
import type { Parameters } from "../parameters.js";
import { boostCurrentShield } from "../summons/card.js";
import type { ShieldBonus } from "../summons/unit.js";
import { defenseBonus } from "../talent.js";
import type { Jessica } from "../unit.js";
import { createBomb } from "./bomb.js";

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const { id, cost, sp } = skill;
    const opening = startup.create("jessica-the-liberated/s3-startup", 10);
    const launch = shot("projectile_chr_jesca2_s3");
    const attack = ammo.create<Jessica>({
        id: "jessica-the-liberated/s3-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        ammoPerAction: 1,
        spareable: true,
        consumeAt: "RELEASE",
        checkAt: "ACTION_END",
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                timing: timing(54, 1),
                targets: targets(battle, host.get(battle)!, 1),
            },
        }),
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(self.state.round),
            }),
    });
    const bomb = createBomb(skill.bomb, attack.id);
    const shieldDefense = defenseBonus("jessica-the-liberated/s3-shield", skill.shieldDefense);

    const bonus: ShieldBonus = (battle, host, activation, timer) => {
        battle = install(battle, timer.host, shieldDefense, {
            source: host,
            scopes: [activation],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "INFINITE" },
        }).state;

        if (activation.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        battle = resetAttack(battle, host, bomb);

        // Interrupting the final regular shot can itself end the skill.
        if (activation.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return actions.setState(battle, ref(host.get(battle)!.action.actions.get(bomb)!), {
            activation,
        });
    };

    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        range.setForwardExtendContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.forward })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        range.removeForwardExtendContribution(id),
        vitality.removeContribution("defense", id),
    );
    const definition: skills.Definition<object, object, Jessica> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.ammo } }),
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, start), host, attack);

                return boostCurrentShield(battle, host, ref(self), bonus);
            },
            onEnd(battle, host) {
                battle = actions.setState(
                    battle,
                    ref(host.get(battle)!.action.actions.get(bomb)!),
                    { activation: null },
                );

                return closeMode(update(battle, host, end), host, normal, 10);
            },
        },
    };

    return {
        attack,
        opening,
        skill: definition,
        bonus,
        bomb,
        select: (battle: BattleState, self: Jessica) => {
            const active = self.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: [normal] };
            }
            if (actions.hasExecution(battle, ref(self), null)) {
                return { state: battle, value: [] };
            }

            const pending = self.action.actions.get(bomb)!.state.activation;

            return { state: battle, value: [pending === ref(active) ? bomb.id : attack.id] };
        },
    };
}
