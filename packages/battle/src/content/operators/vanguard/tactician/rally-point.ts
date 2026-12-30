import type { State as BattleState } from "../../../../core/battle/index.js";
import { dispatch } from "../../../../core/battle/unit-hook.js";
import { applyAdjustment } from "../../../../core/battle/resource/hp/adjustment/index.js";
import type { Ref } from "../../../../core/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { frozenAnti, silenceAnti, stunAnti } from "../../../../core/effects/abnormal/index.js";
import { invincible, healFree } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as deployable from "../../../../core/unit/capability/deployable/index.js";
import { setTiles, type Range } from "../../../../core/unit/capability/range/index.js";
import * as targetable from "../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, optional, ref, update, type Unit } from "../../../../core/unit/index.js";
import { resetAttack } from "../../../common/actions/attack.js";
import { rallyPointRevived } from "../../common/rally-point.js";

export type RallyPoint = Unit &
    Blocker &
    deployable.Deployable &
    Range &
    targetable.Targetable &
    vitality.Vitality & {
        readonly definition: { readonly rallyPoint: true };
    };

const id = "tactician/rally-point";
const blocked = { allows: () => false };
const pointRestriction = { id, group: null, value: blocked };

export function isRallyPoint(unit: Unit): unit is RallyPoint {
    return "rallyPoint" in unit.definition && unit.definition.rallyPoint === true;
}

export function isLive(battle: BattleState, host: Ref<RallyPoint>): boolean {
    return (
        host.get(battle)?.lifecycle === "ACTIVE" &&
        !effects
            .forHost(battle, host)
            .some((effect) => effect.definition.id === id && effect.lifecycle !== "ENDING")
    );
}

export function selfDestruct(battle: BattleState, host: Ref<RallyPoint>): BattleState {
    if (!isLive(battle, host)) {
        return battle;
    }

    return applyAdjustment(battle, {
        source: host,
        killer: null,
        target: host,
        delta: -host.get(battle)!.vitality.health.hp,
    }).state;
}

export function revive(battle: BattleState, host: Ref<RallyPoint>): BattleState {
    const point = effects
        .forHost(battle, host)
        .find((effect) => effect.definition.id === id && effect.lifecycle === "ACTIVE");

    return point === undefined ? battle : effects.remove(battle, ref(point), "REVIVED");
}

type Transition = (battle: BattleState, host: Ref<RallyPoint>) => BattleState;

export function createRallyPoint(
    refreshTicks: number,
    block: number,
    onPoint: Transition,
    onRevive?: Transition,
) {
    const normalBlock = blocker.setCapacityContribution({
        id: "tactician/live-block",
        group: null,
        value: [{ type: "ADD", value: block }],
    });
    const point: effects.Definition<object, RallyPoint> = {
        id,
        group: { type: "UNIQUE", id },
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            battle = update(
                battle,
                host,
                compose(
                    targetable.setCategory("DEVICE"),
                    blocker.setCapacityContribution({ id, group: null, value: [{ type: "ZERO" }] }),
                    deployable.setRestriction("retreatRestrictions", pointRestriction),
                    optional(actions.hasAction, actions.setRestriction(pointRestriction)),
                    setTiles([]),
                ),
            );

            const current = host.get(battle);
            if (current?.lifecycle === "ACTIVE" && actions.hasAction(current)) {
                battle = actions.cancelForUnit(battle, ref(current), "MODE_CHANGED");
            }

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = onPoint(battle, host);

            for (const protection of [invincible, stunAnti, silenceAnti, frozenAnti]) {
                if (host.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, host, protection, {
                    source: host,
                    scopes: [effects.ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return battle;
        },
        onEnd(battle, self) {
            const host = self.ref.host;
            const current = host.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = vitality.increaseHp(
                battle,
                host,
                vitality.resolveMaxHp(current.definition.vitality, current.vitality) +
                    current.vitality.health.minusHp,
            ).state;
            battle = update(
                battle,
                host,
                compose(
                    targetable.setCategory("DEFAULT"),
                    blocker.removeCapacityContribution(id),
                    deployable.removeRestriction("retreatRestrictions", id),
                    optional(actions.hasAction, actions.removeRestriction(id)),
                    setTiles(current.definition.range.tiles),
                ),
            );

            if (actions.hasAction(current) && current.definition.action.engagementAttack !== null) {
                battle = resetAttack(
                    battle,
                    ref(current),
                    current.definition.action.engagementAttack,
                );
            }

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = onRevive?.(battle, host) ?? battle;
            const revived = host.get(battle);

            return revived?.lifecycle === "ACTIVE"
                ? dispatch(battle, rallyPointRevived, revived)
                : battle;
        },
    };

    return {
        retreat: (battle: BattleState, host: Ref<Unit & deployable.Deployable>) => {
            const unit = host.get(battle);

            return unit !== undefined && isRallyPoint(unit)
                ? selfDestruct(battle, ref(unit))
                : battle;
        },
        hooks: Hooks.empty()
            .set(entered, {
                id: "tactician/live-block",
                priority: 0,
                invoke(battle, self) {
                    if (!isRallyPoint(self)) {
                        return { state: battle, value: undefined };
                    }

                    battle = update(battle, ref(self), normalBlock);

                    return { state: battle, value: undefined };
                },
            })
            .set(vitality.lossCommitting, {
                id,
                priority: -10000,
                invoke(battle, { request }, pending) {
                    const unit = request.target.get(battle);
                    if (pending.hp > 0 || unit === undefined || !isRallyPoint(unit)) {
                        return { state: battle, value: pending };
                    }

                    const host = ref(unit);
                    if (isLive(battle, host)) {
                        battle = effects.install(battle, host, point, {
                            source: host,
                            scopes: [],
                            expiration: { type: "DEADLINE", tick: battle.tick + refreshTicks },
                            resistable: false,
                            durable: false,
                            enabled: true,
                        }).state;
                    }

                    return {
                        state: battle,
                        value: {
                            hp: 1,
                            minusHp: Math.min(
                                pending.minusHp,
                                Math.max(
                                    0,
                                    vitality.resolveMaxMinusHp(
                                        unit.definition.vitality,
                                        unit.vitality,
                                    ) - 1,
                                ),
                            ),
                        },
                    };
                },
            }),
    };
}

export const healFreeHooks = Hooks.empty().set(entered, {
    id: "tactician/heal-free",
    priority: 0,
    invoke: (battle, self) => ({
        state: effects.install(battle, ref(self), healFree, {
            source: ref(self),
            scopes: [],
            expiration: { type: "INFINITE" },
            resistable: false,
            durable: false,
            enabled: true,
        }).state,
        value: undefined,
    }),
});
