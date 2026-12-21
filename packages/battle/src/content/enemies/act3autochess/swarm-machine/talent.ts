import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { isSilenced } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";

const starting: effects.Definition<object, Unit & locomotion.Locomotion> = {
    id: "swarm-machine/start",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            locomotion.setRestriction({
                id: self.definition.id,
                group: null,
                value: { allows: () => false },
            }),
        ),
    onDisable: (battle, self) =>
        update(battle, self.ref.host, locomotion.removeRestriction(self.definition.id)),
};

export const birth = Hooks.empty().set(entered, {
    id: starting.id,
    priority: 0,
    invoke(battle, self) {
        if (locomotion.hasLocomotion(self)) {
            battle = effects.install(battle, ref(self), starting, {
                source: ref(self),
                scopes: [],
                expiration: { type: "DEADLINE", tick: battle.tick + 30 },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;
        }

        return { state: battle, value: undefined };
    },
});

export function ready(battle: BattleState, self: Unit) {
    return !effects.forHost(battle, ref(self)).some((e) => e.definition === starting);
}

const double: effects.Definition<object, Unit> = {
    id: "swarm-machine/first-strike",
    group: null,
    initialize: () => ({}),
};

function bonus(battle: BattleState, source: Ref<Unit> | null) {
    return source && effects.forHost(battle, source).find((e) => e.definition === double);
}

export function firstStrike(scale: number) {
    return Hooks.empty()
        .set(entered, {
            id: double.id,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                battle = effects.install(battle, host, double, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;

                return { state: battle, value: undefined };
            },
        })
        .set(damage.sourceOutput, {
            id: double.id,
            priority: 0,
            invoke(battle, { request }, amount) {
                const { source } = request;
                const effect = bonus(battle, source);
                if (source && effect && !isSilenced(battle, source)) {
                    battle = effects.remove(battle, effects.ref(effect));
                    amount *= scale;
                }

                return { state: battle, value: amount };
            },
        })
        .set(damage.sourceApplied, {
            id: "swarm-machine/remove-double",
            priority: 0,
            invoke(battle, { request }) {
                const effect = bonus(battle, request.source);
                if (effect) {
                    battle = effects.remove(battle, effects.ref(effect));
                }

                return { state: battle, value: undefined };
            },
        });
}
