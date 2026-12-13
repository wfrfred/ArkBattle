import type { State as BattleState } from "../../../../../core/battle/index.js";
import { dp } from "../../../../../core/battle/deployment/index.js";
import { decrease, healing } from "../../../../../core/battle/resource/hp/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import type { ExecutionRef } from "../../../../../core/unit/capability/action/index.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import type { RallyPoint } from "../rally-point.js";
import { createCast } from "./cast.js";
import type { Skill } from "./parameters.js";
import type { WolfAttack } from "./summons/attack.js";

interface Gift {
    readonly execution: ExecutionRef;
    readonly target: Ref<Unit>;
}

export function createS2(skill: Extract<Skill, { type: "S2" }>) {
    const id = "vigil/gift";
    const gift: effects.Definition<{ readonly cast: Gift | null }, RallyPoint> = {
        id,
        group: { type: "UNIQUE", id },
        initialize: () => ({ cast: null }),
        onEnable(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(decrease.targetKilled, {
                    id: `@effect/${self.id}/gift`,
                    priority: 0,
                    invoke(battle, { unit }) {
                        const cast = reference.get(battle)?.state.cast;

                        return {
                            state:
                                cast?.target === unit.ref &&
                                cast.execution.get(battle)?.lifecycle === "ACTIVE"
                                    ? dp.modify(battle, skill.killDp)
                                    : battle,
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.targetKilled, `@effect/${self.id}/gift`),
            ),
    };

    function current(battle: BattleState, host: Ref<RallyPoint>) {
        const effect = effects
            .forHost(battle, host)
            .find((item) => item.definition === gift && item.lifecycle === "ACTIVE");

        return effect && effects.get(battle, ref(effect), gift);
    }

    const cast = createCast(
        "vigil/s2",
        skill,
        (battle, wolf, owner) =>
            effects.install(battle, wolf, gift, {
                source: owner,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state,
        (battle, wolf) => !current(battle, wolf),
    );

    const wolfAttack: WolfAttack = {
        onCast(battle, wolf, execution, target) {
            const self = current(battle, wolf);
            if (!self) {
                return { state: battle, value: 1 };
            }

            battle = effects.setState(battle, ref(self), { cast: { execution, target } });
            const { definition, vitality } = wolf.get(battle)!;
            battle = healing.heal(battle, {
                source: wolf,
                target: wolf,
                parameters: {
                    power: resolveMaxHp(definition.vitality, vitality),
                    multiplier: skill.healRatio,
                },
            }).state;

            return { state: battle, value: skill.attackScale };
        },
        onEnd(battle, wolf, execution) {
            const self = current(battle, wolf);

            return self?.state.cast?.execution === execution
                ? effects.remove(battle, ref(self), "CONSUMED")
                : battle;
        },
    };

    return { ...cast, wolfAttack };
}
