import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { sample } from "../../../../core/battle/rng.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";
import {
    create,
    createPrepared,
    faceTarget,
    roundHit,
    type AttackDefinition,
} from "../../../common/actions/attack.js";
import { actionAttributes } from "../../../common/capabilities.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import { blinkAttack, landing } from "./blink.js";
import { isReborn, targets } from "./clear-sp.js";
import type { Mode, Parameters } from "./parameters.js";
import type { Definition } from "./unit.js";

function strike(circle?: Mode["circle"]): AttackDefinition<Host>["output"] {
    return (battle, host, self) => {
        const { round } = self.state;
        const victims = circle
            ? targets(battle, host.get(battle)!, circle.radius).toArray()
            : round.targets;
        const count = isReborn(battle, host) ? 2 : 1;

        for (let hit = 0; hit < count; hit++) {
            for (const target of victims) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: resolveAttack(battle, source),
                                multiplier: circle?.scale ?? 1,
                            },
                        },
                    }),
                ).state;
            }
        }

        return battle;
    };
}

function timing(durationTicks: number, offsetTicks: number) {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    } as const;
}

const attack = createPrepared<object, object, Host>({
    id: "normal-attack",
    normalAttack: true,
    applyWay: "MELEE",
    period: { type: "ATTACK_SPEED" },
    initialize: (state) => ({ state, value: {} }),
    prepare(battle, host) {
        const second = isReborn(battle, host);

        return {
            state: battle,
            value: {
                targets: selectBlocker(battle, host.get(battle)!),
                hitType: "PHYSICAL",
                data: {},
                variant: second ? "DOUBLE_STRIKE" : "SINGLE_STRIKE",
                timing: timing(second ? 46 : 48, 14),
            },
        };
    },
    onStart: faceTarget,
    output: strike(),
});

function circleAttack({ circle, reborn }: Mode) {
    return silenceableAction(
        create<Host>({
            id: circle.id,
            normalAttack: false,
            applyWay: "MELEE",
            hitType: "PHYSICAL",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: circle.cooldownTicks },
            timing: timing(62, reborn ? 20 : 19),
            select: (state, host) => ({
                state,
                value: targets(state, host.get(state)!, circle.radius).take(1).toArray(),
            }),
            onStart: faceTarget,
            output: strike(circle),
            onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}

export function combat(parameters: Parameters): Definition["action"] {
    const first = blinkAttack(parameters.first.blink);
    const second = blinkAttack(parameters.second.blink);

    return {
        ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
        engagementAttack: attack.id,
        definitions: [
            attack,
            first,
            second,
            circleAttack(parameters.first),
            circleAttack(parameters.second),
        ],
        select(battle, self) {
            const host = ref(self);
            if (actions.hasExecution(battle, host, null)) {
                return { state: battle, value: [] };
            }

            const reborn = isReborn(battle, host);
            const mode = reborn ? parameters.second : parameters.first;
            const { circle } = mode;
            const blink = reborn ? second : first;
            const slot = self.action.actions.get(blink)!;
            const engaged = self.blockable.relation !== null;
            if (
                actions.canStart(battle, ref(self.action.actions.get(circle.id)!)) &&
                targets(battle, self, circle.radius).some(() => true)
            ) {
                if (
                    engaged &&
                    actions.canStart(battle, ref(slot)) &&
                    landing(battle, self, mode.blink.distance) !== null
                ) {
                    return sample(battle, [circle.id, blink.id], 1);
                }

                return { state: battle, value: [circle.id] };
            }

            return { state: battle, value: engaged ? [blink.id, attack.id] : [] };
        },
    };
}
