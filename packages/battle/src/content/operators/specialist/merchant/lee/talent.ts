import { dp } from "../../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { frozenDefinitions, stun } from "../../../../../core/effects/abnormal/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { deploymentOf, hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { all, optional, ref, tick, update, type Unit } from "../../../../../core/unit/index.js";
import { presentEnemy } from "../../../../common/targeting.js";
import { pay, periodic } from "../trait.js";
import type { Parameters } from "./parameters.js";

export function duel(talent: Parameters["duel"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "lee/duel";
    const debuffId = (host: Ref<Unit>) => `${id}/${host.id}`;
    const speed = (key: string, addition: number) =>
        optional(
            actions.hasAction,
            actions.setSpeedContribution({ id: key, group: null, value: [modifier({ addition })] }),
        );
    const clear = (key: string) =>
        optional(actions.hasAction, actions.removeSpeedContribution(key));
    const { count, speed: allySpeed, enemySpeed } = talent;

    function refresh(battle: BattleState, self: Unit & Blocker) {
        const host = ref(self);
        if (self.blocker.relations.length === 0) {
            return update(battle, host, clear(id));
        }

        const [x, y] = World.toTile(self.position);
        const nearby = all(battle)
            .filter(presentEnemy)
            .filter((unit) => {
                const [a, b] = World.toTile(unit.position);

                return Math.abs(x - a) <= 1 && Math.abs(y - b) <= 1;
            })
            .take(count + 1)
            .toArray();
        const factor = nearby.length === count ? 2 : 1;
        battle = update(battle, host, speed(id, factor * allySpeed));
        const debuff = speed(debuffId(host), factor * enemySpeed);

        for (const { blocked } of self.blocker.relations) {
            battle = update(battle, blocked, debuff);
        }

        return battle;
    }

    return Hooks.empty()
        .set(blocker.acquired, {
            id,
            priority: 0,
            invoke: (battle, { host }) => ({
                state: refresh(battle, host.get(battle)!),
                value: undefined,
            }),
        })
        .set(blocker.released, {
            id,
            priority: 0,
            invoke(battle, { host, relation }) {
                if (relation.blocked.get(battle) !== undefined) {
                    battle = update(battle, relation.blocked, clear(debuffId(host)));
                }

                return { state: refresh(battle, host.get(battle)!), value: undefined };
            },
        })
        .set(tick, {
            id,
            priority: 0,
            invoke: (battle, self) => ({
                state:
                    blocker.hasBlocker(self) && self.blocker.relations.length > 0
                        ? refresh(battle, self)
                        : battle,
                value: undefined,
            }),
        });
}

function counter(stunTicks: number): effects.Definition<object, Unit> {
    const controls = [stun, ...frozenDefinitions];

    return {
        id: "lee/charm",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const listener = ref(self);
            const host = self.ref.host;

            return effects.setStartedHook(battle, listener, {
                id: `@effect/${self.id}/counter`,
                priority: 1000,
                invoke(current, incoming) {
                    const { definition, source } = incoming.get(current)!;
                    if (
                        !controls.some((control) =>
                            effects.containsDefinition(definition, control.id),
                        )
                    ) {
                        return { state: current, value: undefined };
                    }

                    // Ending the incoming root can synchronously start another control effect.
                    current = effects.remove(current, listener, "DEPLETED");
                    current = effects.remove(current, incoming, "COUNTERED");
                    const owner = host.get(current);
                    const target = source?.get(current);
                    if (
                        owner?.lifecycle === "ACTIVE" &&
                        hasSide(owner) &&
                        target !== undefined &&
                        targeting.damage(owner)(current)(target) &&
                        targeting.inCategories(["DEFAULT"])(target) &&
                        targeting.inLayers(["GROUND", "AIR"])(target)
                    ) {
                        current = effects.install(current, ref(target), stun, {
                            source: host,
                            scopes: [],
                            enabled: true,
                            expiration: effects.duration(stunTicks),
                            resistable: true,
                            durable: false,
                        }).state;
                    }

                    return { state: current, value: undefined };
                },
            });
        },
        onDisable: (battle, self) =>
            effects.removeStartedHook(battle, ref(self), `@effect/${self.id}/counter`),
    };
}

export function charmFees(
    { intervalTicks, cost }: Parameters["trait"],
    talent: NonNullable<Parameters["charm"]>,
) {
    const charm = counter(talent.stunTicks);

    return periodic("lee/charm-fee", intervalTicks, (battle, self) => {
        const deployment = deploymentOf(self);
        if (deployment === null) {
            return battle;
        }

        const host = ref(self);
        if (
            deployment.get(battle)!.dp.balance < talent.cost ||
            effects
                .forHost(battle, host)
                .some((entry) => entry.definition === charm && entry.lifecycle !== "ENDING")
        ) {
            return pay(battle, self, cost);
        }

        return effects.install(dp.modify(battle, deployment, -talent.cost), host, charm, {
            source: host,
            scopes: [],
            enabled: true,
            expiration: { type: "INFINITE" },
            resistable: false,
            durable: false,
        }).state;
    });
}
