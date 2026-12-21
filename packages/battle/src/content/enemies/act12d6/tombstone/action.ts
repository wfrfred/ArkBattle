import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { pick } from "../../../../core/battle/rng.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hpRatio, living } from "../../../../core/unit/capability/vitality/index.js";
import { ref, tick } from "../../../../core/unit/index.js";
import { create, createPrepared, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker, selectRangedTarget } from "../../common/targeting.js";
import { shoot } from "./projectile.js";

export function rangedAttackScale(scale: number) {
    return Hooks.empty().set(sourceFormula, {
        id: "flking_ranged",
        priority: 0,
        accepts: (_battle, context) => context.request.applyWay === "RANGED",
        invoke: (battle, _context, parameters) => ({
            state: battle,
            value: {
                ...parameters,
                attack: { ...parameters.attack, multiplier: parameters.attack.multiplier * scale },
            },
        }),
    });
}

interface Mode {
    readonly ignite: boolean;
}

export const melee = createPrepared<Mode, object, Host>({
    id: "normal-attack",
    normalAttack: true,
    applyWay: "MELEE",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle) => ({ state: battle, value: { ignite: false } }),
    prepare(battle, host) {
        const targets = selectBlocker(battle, host.get(battle)!);
        if (targets.length === 0) {
            return { state: battle, value: null };
        }

        const choice = pick(battle, ["Combat1", "Combat2"]);

        return {
            state: choice.state,
            value: {
                targets,
                hitType: "PHYSICAL",
                variant: choice.value,
                data: {},
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 33,
                    minScale: 0.1,
                    maxScale: 1,
                    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                },
            },
        };
    },
    onStart: faceTarget,
    output: meleeOutput("PHYSICAL"),
});

export function isIgnited(self: actions.ActionCapability) {
    return self.action.actions.get(melee)!.state.ignite;
}

export function ranged(radius: number) {
    return create<Host>({
        id: "ranged-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 42,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 19 }],
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, radius, ["GROUND"]),
        }),
        onStart: faceTarget,
        output: shoot,
    });
}

export const switchMode = Hooks.empty().set(tick, {
    id: "flking_t_1",
    priority: 0,
    invoke(battle, previous) {
        const self = ref(previous).get(battle)!;
        if (living(self) && actions.hasAction(self)) {
            const combat = self.action.actions.get(melee)!;
            const ignite = hpRatio(self) <= 0.9;
            if (ignite !== combat.state.ignite) {
                battle = actions.setState(battle, ref(combat), { ignite });
                battle = actions.cancelForUnit(
                    battle,
                    ref(self),
                    "MODE_CHANGED",
                    (_state, context) => context.definition.normalAttack,
                );
            }
        }

        return { state: battle, value: undefined };
    },
});
