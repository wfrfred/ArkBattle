import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceOutput } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { duration, install, type Definition } from "../../../../core/effect/index.js";
import { weaken } from "../../../../core/effects/attribute.js";
import { Hooks } from "../../../../core/hook.js";
import { rank } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense } from "../../../../core/unit/capability/offense/index.js";
import {
    hasSkill,
    hasSp,
    setSpContribution,
    removeSpContribution,
} from "../../../../core/unit/capability/skill/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { enemyAura } from "./aura.js";

export interface Module {
    readonly reduction: number;
    readonly durationTicks: number;
}

export function moduleHit(
    parameters: Module | null,
): (battle: BattleState, source: Ref<Unit> | null, target: Ref<Unit>) => BattleState {
    if (parameters === null) {
        return (battle) => battle;
    }

    const definition = weaken(parameters.reduction);

    return (battle: BattleState, source: Ref<Unit> | null, target: Ref<Unit>) => {
        const receiver = target.get(battle);
        if (receiver === undefined || !hasOffense(receiver)) {
            return battle;
        }

        return install(battle, ref(receiver), definition, {
            source,
            scopes: [],
            expiration: duration(parameters.durationTicks),
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    };
}

export function moduleOutput(module: Module): Hooks {
    const weakenTarget = moduleHit(module);

    return Hooks.empty().set(sourceOutput, {
        id: "hexer/weaken",
        priority: 0,
        invoke(battle, { request }, amount) {
            return { state: weakenTarget(battle, request.source, request.target), value: amount };
        },
    });
}

export function recoveryField(speed: number) {
    const elite = rank(["ELITE", "BOSS"]);
    const contact: Definition<object, Unit> = {
        id: "hexer/elite-contact",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const source = self.source?.get(battle);
            if (
                !source ||
                !hasSkill(source) ||
                !hasSp(source) ||
                source.skill.definition.sp.recovery.type !== "TIME"
            ) {
                return battle;
            }

            return update(
                battle,
                ref(source),
                setSpContribution("recoverySpeed", {
                    id: `@effect/${self.id}/recovery`,
                    group: { id: "hexer/recovery", priority: 0 },
                    value: [modifier({ addition: speed })],
                }),
            );
        },
        onDisable(battle, self) {
            const source = self.source?.get(battle);

            return source && hasSkill(source)
                ? update(
                      battle,
                      ref(source),
                      removeSpContribution("recoverySpeed", `@effect/${self.id}/recovery`),
                  )
                : battle;
        },
    };

    return enemyAura("hexer/recovery-field", contact, (target): target is Unit => elite(target));
}
