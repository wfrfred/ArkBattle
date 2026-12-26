import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    stun,
    stunRestriction,
    frozenDefinitions,
    frozenRestriction,
    levitate,
    levitateRestriction,
    UNABLE_TO_ACT_ID,
    resistablePurification,
} from "../../../../../core/effects/abnormal/index.js";
import { allows } from "../../../../../core/restriction.js";
import { isDue } from "../../../../../core/common/timer.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { canReceiveHp, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { faceTarget, type SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { lockPrimary, selectPrimary, splash, releasePrimary, type Trait } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Pepe } from "./unit.js";

const controls = [
    stun.id,
    UNABLE_TO_ACT_ID,
    levitate.id,
    ...frozenDefinitions.map((definition) => definition.id),
];

function removable(restriction: object) {
    return (
        restriction === stunRestriction ||
        restriction === frozenRestriction ||
        restriction === levitateRestriction
    );
}

function purify(battle: BattleState, host: Ref<Unit>) {
    return effects.install(battle, host, resistablePurification, {
        source: host,
        scopes: [],
        expiration: effects.duration(0),
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}

function tryPurify(battle: BattleState, host: Ref<Pepe>) {
    const self = host.get(battle)!;
    const action = self.action.actions.get(normalMeleeSlot.id)!;
    if (
        self.skill.activation !== null ||
        self.skill.sp!.value < skills.resolveSpCost(battle, self) ||
        action.execution !== null ||
        !isDue(action.cooldown.readyAtTick - battle.tick) ||
        !isAlive(self) ||
        !isPresent(self)
    ) {
        return battle;
    }

    let controlled = false;

    for (const effect of effects.forHost(battle, host)) {
        if (
            effect.lifecycle !== "ACTIVE" ||
            effect.componentOf !== null ||
            !controls.some((id) => effects.containsDefinition(effect.definition, id))
        ) {
            continue;
        }
        if (!effect.resistable) {
            return battle;
        }

        controlled = true;
    }

    if (
        !controlled ||
        !allows(battle, { self }, self.skill.activationRestrictions, removable) ||
        !allows(
            battle,
            { self, definition: action.definition },
            self.action.restrictions,
            removable,
        ) ||
        !hasMeleeTarget(battle, self)
    ) {
        return battle;
    }

    return purify(battle, host);
}

function behavior(
    trait: Trait,
    scale: number,
    normalTiming: SingleScaledAttackTiming,
): replacement.ReplacementBehavior<object, object, Pepe> {
    const output = splash(trait, scale);

    return {
        prepare(battle, host) {
            const selected = selectPrimary(battle, host);

            return {
                state: selected.state,
                value: {
                    timing: normalTiming,
                    hitType: "PHYSICAL",
                    data: {},
                    targets: selected.value,
                },
            };
        },
        onStart: faceTarget,
        onRelease: releasePrimary,
        output: (battle, host, self, action, index) =>
            canReceiveHp(battle, self.state.round.targets[0])
                ? output(battle, host, self, action, index)
                : battle,
    };
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    trait: Trait,
    normalTiming: SingleScaledAttackTiming,
) {
    const selected = replacement.create<object, object, Pepe>({
        ...normalMeleeSlot,
        skill,
        normal: behavior(trait, 1, normalTiming),
        enhanced: {
            ...behavior(trait, skill.scale, normalTiming),
            hasTarget: hasMeleeTarget,
            onEnd(battle, host, self, _action, end) {
                const activation = self.state.round.data.activation?.get(battle);

                return end.type === "CANCELLED" &&
                    end.reason === "TARGET_DEAD" &&
                    activation?.lifecycle === "ACTIVE"
                    ? skills.modify(battle, host, activation.cost, true).state
                    : battle;
            },
        },
    });
    const definition: skills.Definition<object, object, Pepe> = {
        ...selected.skill,
        onTick: tryPurify,
        activation: { ...selected.skill.activation!, onStart: purify },
    };

    return { action: lockPrimary(selected.action), skill: definition };
}
