import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    barrier,
    isBarrier,
    type DamageReceivingHost,
} from "../../../../../core/effects/protection/index.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";

type Host = Ref<DamageReceivingHost>;

type Overflow = effects.Effect<
    { readonly phase: "ARMED" | "COUNTER" | "SPENT" },
    DamageReceivingHost
>;

type Break = (battle: BattleState, controller: Ref<Overflow>) => BattleState;

function afterBarrier(paired: (battle: BattleState) => Ref<Unit> | undefined, onBreak?: Break) {
    const follow: effects.Definition<Overflow["state"], DamageReceivingHost> = {
        id: "mechanist/overflow",
        group: null,
        initialize: () => ({ phase: "ARMED" }),
        onInstall(battle, self) {
            const parent = self.componentOf!;
            const host = self.ref.host;
            const shield = ref(effects.componentsOf(battle, parent).find(isBarrier)!);
            const reference = ref(self);

            // 同优先级紧随标准屏障，精确耗尽时 Pending 已经是 CANCELLED。
            return update(
                battle,
                host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/overflow`,
                    priority: 0,
                    invoke(current, context, pending) {
                        const active = reference.get(current);
                        const pool = shield.get(current);
                        if (
                            active?.lifecycle !== "ACTIVE" ||
                            pool?.lifecycle !== "ACTIVE" ||
                            active.state.phase === "SPENT" ||
                            pool.state.amount > 0 ||
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            context.forbidden.has("BLOCKED")
                        ) {
                            return { state: current, value: pending };
                        }
                        if (active.state.phase === "COUNTER") {
                            return {
                                state: current,
                                value: decrease.cancel(pending, "BLOCKED", context.forbidden),
                            };
                        }

                        const other = paired(current);
                        const remaining = effects
                            .forHost(current, host)
                            .filter(isBarrier)
                            .some(
                                (effect) =>
                                    effect.lifecycle === "ACTIVE" &&
                                    effect.state.amount > 0 &&
                                    (effect.source === host || effect.source === other),
                            );
                        const value = remaining
                            ? pending
                            : decrease.cancel(pending, "BLOCKED", context.forbidden);
                        if (onBreak) {
                            current = effects.setState(current, reference, { phase: "COUNTER" });
                            current = onBreak(current, reference);
                        }

                        return { state: effects.remove(current, parent, "DEPLETED"), value };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/overflow`),
            ),
    };

    return follow;
}

export function grantBarrier(
    battle: BattleState,
    host: Host,
    source: Ref<Unit>,
    ratio: number,
    paired: (battle: BattleState) => Ref<Unit> | undefined,
    onBreak?: Break,
) {
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const amount = resolveMaxHp(unit.definition.vitality, unit.vitality) * ratio;
    const root: effects.Definition<object, DamageReceivingHost> = {
        id: onBreak ? "mechanist/s2-shield" : "mechanist/life-equation",
        group: null,
        initialize: () => ({}),
    };
    const definition = effects.composeEffect(root, [
        barrier(amount, false, 0),
        afterBarrier(paired, onBreak),
    ]);

    return effects.install(battle, host, definition, {
        source,
        scopes: [],
        expiration: { type: "INFINITE" },
        durable: false,
        resistable: false,
        enabled: true,
    }).state;
}
