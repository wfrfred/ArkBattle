import type { State as BattleState } from "../../../../core/battle/index.js";
import { targetApplied } from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { blockSpRecovery, forceDisarm } from "../../../../core/effects/abnormal/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, hpRatio, living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import type { Host } from "../../mechanics/rebirth.js";
import type { Parameters } from "./parameters.js";

export function targets(battle: BattleState, source: Unit & Sided, radius: number) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .map(ref);
}

const clear: effects.Definition<object, Unit> = {
    id: "degenbrecher/clear-sp",
    group: { id: "degenbrecher/clear-sp", type: "DEFAULT", priority: 0 },
    initialize: () => ({}),
    onInstall(battle, self) {
        const target = self.ref.host.get(battle)!;

        if (!skills.hasSkill(target) || !skills.hasSp(target)) {
            return battle;
        }

        const host = ref(target);
        battle = skills.modify(battle, host, -target.skill.sp.value, false).state;

        return skills.resetRecovery(battle, host);
    },
};
const disarm = effects.composeEffect(clear, [forceDisarm, blockSpRecovery]);
const id = "degenbrecher/reborn";

export function isReborn(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .some((effect) => effect.definition.id === id && effect.lifecycle === "ACTIVE");
}

function cast(battle: BattleState, owner: Host, parameters: Parameters) {
    const source = ref(owner);

    for (const target of targets(battle, owner, parameters.disarmRadius).toArray()) {
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = effects.install(battle, target, disarm, {
            source,
            scopes: [],
            expiration: effects.duration(parameters.disarmTicks),
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    }

    return battle;
}

export function secondPhase(
    parameters: Parameters,
): effects.Definition<{ baseline: number; times: number }, Host> {
    const { threshold } = parameters;

    return {
        id,
        group: null,
        initialize: () => ({ baseline: 0, times: 1 }),
        onInstall: (battle, self) =>
            effects.setState(battle, ref(self), {
                baseline: hpRatio(self.ref.host.get(battle)!),
                times: 1,
            }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const phase = ref(self);

            return update(
                battle,
                host,
                setHook(targetApplied, {
                    id: `@effect/${self.id}/clear-sp`,
                    priority: 0,
                    invoke(state) {
                        const owner = host.get(state)!;
                        const { baseline, times } = phase.get(state)!.state;
                        const lost = baseline - hpRatio(owner);
                        if (!living(owner) || lost <= times * threshold) {
                            return { state, value: undefined };
                        }

                        state = effects.setState(state, phase, {
                            baseline,
                            times: Math.floor(lost / threshold) + 1,
                        });

                        return { state: cast(state, owner, parameters), value: undefined };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(targetApplied, `@effect/${self.id}/clear-sp`)),
    };
}
