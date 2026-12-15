import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as decrease from "../../../../../../core/battle/resource/hp/decrease.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { dodge } from "../../../../../../core/effects/protection/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import { increaseHp, resolveMaxHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../../../../core/unit/index.js";
import { reinforcements } from "../../owner.js";
import { createRallyPoint, isRallyPoint, type RallyPoint } from "../../rally-point.js";
import type { Parameters } from "../parameters.js";

interface Shadows {
    readonly count: number;
    readonly next: number;
}

export function wolfOf(battle: BattleState, owner: Ref<Unit>) {
    return reinforcements(battle, owner)
        .filter(isRallyPoint)
        .map(ref)
        .find(() => true);
}

function refill(battle: BattleState, host: Ref<RallyPoint>) {
    const { definition, vitality } = host.get(battle)!;

    return increaseHp(
        battle,
        host,
        resolveMaxHp(definition.vitality, vitality) + vitality.health.minusHp,
    ).state;
}

export function createPack(parameters: Parameters["wolf"]) {
    const { initial, maximum, block, intervalTicks } = parameters;
    const evasion = parameters.dodge && dodge(parameters.dodge.chance, ["PHYSICAL"]);
    const id = "vigil/wolf-shadows";

    function capacity(count: number) {
        return blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: count * block }],
        });
    }

    function setShadows(
        battle: BattleState,
        self: effects.Effect<Shadows, RallyPoint>,
        count: number,
        next = self.state.next,
    ) {
        battle = effects.setState(battle, ref(self), { count, next });

        return count === self.state.count ? battle : update(battle, self.ref.host, capacity(count));
    }

    const shadows: effects.Definition<Shadows, RallyPoint> = {
        id,
        group: { type: "UNIQUE", id },
        initialize: (battle) => ({ count: initial, next: battle.tick + intervalTicks }),
        onEnable: (battle, self) => update(battle, self.ref.host, capacity(self.state.count)),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, blocker.removeCapacityContribution(id)),
        onTick(battle, self) {
            const { count, next } = self.state;

            return count > 0 && battle.tick >= next
                ? setShadows(battle, self, Math.min(count + 1, maximum), next + intervalTicks)
                : battle;
        },
    };

    function current(battle: BattleState, host: Ref<Unit>) {
        const effect = effects
            .forHost(battle, host)
            .find((item) => item.definition === shadows && item.lifecycle === "ACTIVE");

        return effect && effects.get(battle, ref(effect), shadows);
    }

    const rally = createRallyPoint(
        intervalTicks,
        0,
        (battle, host) => {
            const self = current(battle, host);

            return self ? setShadows(battle, self, 0) : battle;
        },
        (battle, host) => {
            const self = current(battle, host);

            return self ? setShadows(battle, self, 1, battle.tick + intervalTicks) : battle;
        },
    );

    const hooks = rally.hooks
        .set(entered, {
            id,
            priority: 0,
            invoke: (battle, unit) => ({
                state: isRallyPoint(unit)
                    ? effects.install(battle, ref(unit), shadows, {
                          source: ref(unit),
                          scopes: [],
                          expiration: { type: "INFINITE" },
                          enabled: true,
                          durable: true,
                          resistable: false,
                      }).state
                    : battle,
                value: undefined,
            }),
        })
        .set(decrease.receiving, {
            id,
            priority: -10000,
            invoke(battle, context, pending) {
                if (context.type !== "DAMAGE" || pending.type === "CANCELLED") {
                    return { state: battle, value: pending };
                }

                const host = context.request.target;
                const wolf = host.get(battle);
                const self = current(battle, host);
                if (
                    wolf?.lifecycle !== "ACTIVE" ||
                    pending.amount < wolf.vitality.health.hp ||
                    !self ||
                    self.state.count <= 1
                ) {
                    return { state: battle, value: pending };
                }

                const cancelled = decrease.cancel(pending, "UNSPECIFIED", context.forbidden);
                if (cancelled.type === "CANCELLED") {
                    battle = refill(battle, self.ref.host);
                    battle = setShadows(battle, self, self.state.count - 1);

                    if (evasion && host.get(battle)?.lifecycle === "ACTIVE") {
                        battle = effects.install(battle, host, evasion, {
                            source: host,
                            scopes: [],
                            expiration: effects.duration(parameters.dodge.ticks),
                            enabled: true,
                            durable: false,
                            resistable: false,
                        }).state;
                    }
                }

                return { state: battle, value: cancelled };
            },
        });

    return {
        hooks,
        retreat: rally.retreat,
        count: (battle: BattleState, host: Ref<RallyPoint>) =>
            current(battle, host)?.state.count ?? 0,
        reinforce(battle: BattleState, host: Ref<RallyPoint>) {
            const self = current(battle, host);
            if (!self || self.state.count === 0) {
                return battle;
            }

            return self.state.count === maximum
                ? refill(battle, host)
                : setShadows(battle, self, self.state.count + 1);
        },
    };
}

export type Pack = ReturnType<typeof createPack>;
