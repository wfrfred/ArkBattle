import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as hp from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    blockable,
    blocker,
    type Relation,
    type Blockable,
} from "../../../../../core/unit/capability/blocking/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    living,
    canReceiveHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { update, removeHook, setHook, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function burn(battle: BattleState, host: Ref<Unit>, target: Unit, ratio: number) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !hasOffense(source) || !hasElemental(target)) {
        return battle;
    }

    return ep.deal(battle, {
        source: host,
        target: ref(target),
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "BURN", power: resolveAttack(battle, source) * ratio },
    }).state;
}

export function hospitality(talent: Parameters["hospitality"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const protection = shelter(talent.shelter);
    const id = "yu/hospitality";
    const scorch = (
        relation: Relation,
    ): effects.Definition<PeriodicTimer, Unit & Vitality & Blockable> => ({
        id,
        group: null,
        initialize: () => periodic(talent.intervalTicks, 15),
        onInstall(battle, self) {
            const child = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(blockable.released, {
                    id: `@effect/${self.id}/release`,
                    priority: 0,
                    invoke: (battle, context) => ({
                        state:
                            context.relation === relation
                                ? effects.remove(battle, child, "BLOCKING_CHANGED")
                                : battle,
                        value: undefined,
                    }),
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(blockable.released, `@effect/${self.id}/release`),
            ),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const host = relation.blocker;
            const target = self.ref.host;
            battle = burn(battle, host, target.get(battle)!, talent.burn);
            const source = host.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                !hasOffense(source) ||
                !canReceiveHp(battle, target)
            ) {
                return battle;
            }

            return hp.deal(
                battle,
                hp.createRequest({
                    source: host,
                    target,
                    attackHit: null,
                    applyWay: "MELEE",
                    attackType: "BUFF",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, source), multiplier: talent.scale },
                    },
                }),
            ).state;
        },
    });

    return Hooks.empty()
        .set(blocker.acquired, {
            id,
            priority: 0,
            invoke(battle, { host, relation }) {
                const source = host.get(battle);
                if (
                    source === undefined ||
                    !living(source) ||
                    !source.blocker.relations.includes(relation)
                ) {
                    return { state: battle, value: undefined };
                }

                const initial = {
                    source: host,
                    scopes: [host],
                    expiration: { type: "INFINITE" },
                    resistable: false,
                    durable: false,
                    enabled: true,
                } satisfies effects.Initial;
                if (
                    !effects
                        .forHost(battle, host)
                        .some(
                            (effect) =>
                                effect.definition === protection && effect.lifecycle !== "ENDING",
                        )
                ) {
                    battle = effects.install(battle, ref(source), protection, initial).state;
                }

                const target = relation.blocked.get(battle);
                if (target?.blockable.relation === relation && living(target)) {
                    battle = effects.install(battle, ref(target), scorch(relation), initial).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(blocker.released, {
            id,
            priority: 0,
            invoke(battle, { host }) {
                if (host.get(battle)?.blocker.relations.length === 0) {
                    battle = effects.removeMatching(
                        battle,
                        host,
                        (effect) => effect.definition === protection,
                        "BLOCKING_CHANGED",
                    );
                }

                return { state: battle, value: undefined };
            },
        });
}
