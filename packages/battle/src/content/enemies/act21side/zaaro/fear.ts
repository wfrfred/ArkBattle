import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import * as deployable from "../../../../core/unit/capability/deployable/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import {
    all,
    optional,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { contactAura } from "../../../common/aura.js";
import { hatred } from "../../../common/targeting.js";
import { circle } from "../../common/aura.js";
import type { Parameters } from "./parameters.js";
import type { Zaaro } from "./unit.js";

type Victim = Unit & vitality.Vitality;

type Cage = Parameters["cage"];

function slow(id: string, addition: number): effects.Definition<object, Unit> {
    return {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    actions.hasAction,
                    actions.setSpeedContribution({
                        id: `@effect/${self.id}/speed`,
                        group: null,
                        value: [modifier({ addition })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    actions.hasAction,
                    actions.removeSpeedContribution(`@effect/${self.id}/speed`),
                ),
            ),
    };
}

export const fearAura = contactAura(
    "zaaro/fear-aura",
    slow("zaaro/fear", -50),
    circle(1.5),
    (battle, source, target): target is Unit & actions.ActionCapability =>
        actions.hasAction(target) &&
        targeting.damage(source)(battle)(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        targeting.inCategories(["DEFAULT"])(target),
);

function skillLock(id: string): effects.Definition<object, Zaaro> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                actions.setRestriction({
                    id: `@effect/${self.id}/lock`,
                    group: null,
                    value: { allows: (_state, { definition }) => definition.normalAttack },
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, actions.removeRestriction(`@effect/${self.id}/lock`)),
    };
}

const wait = skillLock("zaaro/self-wait");

function damageRecord(
    threshold: number,
    waitTicks: number,
    link: effects.Definition<object, Zaaro>,
): effects.Definition<{ start: number }, Zaaro> {
    return {
        id: "zaaro/damage-record",
        group: null,
        initialize: (battle) => ({ start: battle.tick }),
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.start;
            if (elapsed <= 0 || elapsed % (TICKS_PER_SECOND / 2) !== 0) {
                return battle;
            }

            const linked = effects
                .forHost(battle, self.ref.host)
                .some((effect) => effect.definition === link && effect.lifecycle === "ACTIVE");

            return linked ? battle : effects.remove(battle, ref(self));
        },
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(vitality.lossCommitted, {
                    id: `@effect/${self.id}/release`,
                    priority: 0,
                    invoke(state) {
                        const owner = host.get(state);
                        if (
                            owner?.lifecycle === "ACTIVE" &&
                            ref(self).get(state)?.lifecycle === "ACTIVE" &&
                            Math.fround(vitality.hpRatio(owner)) < Math.fround(threshold)
                        ) {
                            state = effects.install(state, host, wait, {
                                source: host,
                                scopes: [],
                                enabled: true,
                                durable: false,
                                resistable: false,
                                expiration: { type: "DEADLINE", tick: state.tick + waitTicks },
                            }).state;
                            state = effects.remove(state, ref(self));
                        }

                        return { state, value: undefined };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(vitality.lossCommitted, `@effect/${self.id}/release`),
            ),
    };
}

function bleed(battle: BattleState, target: Ref<Victim>, ratio: number) {
    const unit = target.get(battle);
    if (unit === undefined || !vitality.canReceiveHp(battle, target)) {
        return battle;
    }

    const amount = vitality.resolveMaxHp(unit.definition.vitality, unit.vitality) * ratio;
    const request = damage.createRequest({
        source: null,
        killer: null,
        target,
        attackHit: null,
        attackType: "NORMAL",
        nature: "LOSS",
        applyWay: "NONE",
        hitRecovery: false,
        parameters: { type: "TRUE", attack: { power: amount } },
    });

    return damage.apply({
        state: battle,
        request,
        value: { basis: { type: "TRUE", power: amount }, initial: { type: "NORMAL", amount } },
    }).state;
}

function prison(source: Ref<Zaaro>, link: effects.Definition<object, Zaaro>, p: Cage) {
    const cage: effects.Definition<{ start: number }, Victim> = {
        id: "zaaro/fear-cage",
        group: null,
        initialize: (battle) => ({ start: battle.tick }),
        onInstall: (battle, self) =>
            effects.install(battle, source, link, {
                source,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state,
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    deployable.hasDeployable,
                    deployable.setRestriction("retreatRestrictions", {
                        id: `@effect/${self.id}/retreat`,
                        group: null,
                        value: { allows: () => false },
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    deployable.hasDeployable,
                    deployable.removeRestriction(
                        "retreatRestrictions",
                        `@effect/${self.id}/retreat`,
                    ),
                ),
            ),
        onTick(battle, self) {
            const seconds = (battle.tick - self.state.start) / TICKS_PER_SECOND;

            return seconds > 0 && Number.isInteger(seconds)
                ? bleed(battle, self.ref.host, p.lossRatio * Math.min(seconds / p.bleedSeconds, 1))
                : battle;
        },
    };

    return effects.composeEffect(cage, [slow("zaaro/cage-slow", p.attackSpeed)]);
}

export function candidates(battle: BattleState, source: Zaaro) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function fearCage({ cage, capacity }: Parameters) {
    return create<object, object, Zaaro, "CAGE">({
        id: "FearCage",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        scalePeriod: null,
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const paid = skills.pay(battle, host, capacity);

            return {
                state: paid.state,
                value:
                    paid.value.type === "APPLIED"
                        ? {
                              timing: {
                                  type: "FIXED",
                                  durationTicks: cage.chargeTicks + 30,
                                  triggers: [{ type: "CAGE", offsetTicks: cage.chargeTicks + 11 }],
                              },
                              round: {},
                          }
                        : null,
            };
        },
        onStart: reportStart,
        onTrigger(battle, host) {
            const owner = host.get(battle)!;
            const targets = topK(candidates(battle, owner), cage.targets, hatred(battle)).map(ref);
            if (targets.length === 0) {
                return battle;
            }

            const link: effects.Definition<object, Zaaro> = {
                ...skillLock("zaaro/has-cage"),
                onEnd: (state) => skills.modify(state, host, cage.refund, false).state,
            };
            const record = damageRecord(
                vitality.hpRatio(owner) + cage.offset,
                cage.waitTicks,
                link,
            );
            const initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            } as const;
            const installed = effects.install(battle, host, record, initial);
            battle = installed.state;
            const scope = installed.value;
            if (scope === null) {
                return battle;
            }

            const definition = prison(host, link, cage);

            for (const target of targets) {
                battle = effects.install(battle, target, definition, {
                    ...initial,
                    scopes: [scope],
                }).state;
            }

            return battle;
        },
    });
}
