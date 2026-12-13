import type { State as BattleState } from "../../../../../core/battle/index.js";
import { blocked, blockerOf } from "../../../../../core/battle/blocking/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind, stun } from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { blocker, type Blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { pull, shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import {
    all,
    compose,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { createRangedAttack } from "./attack.js";
import { immediate } from "./coupling.js";
import type { Skill } from "./parameters.js";
import type { Flow } from "./summons/flow.js";
import { createSupport } from "./support.js";

const permanent = {
    enabled: true,
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
} as const;

const heldDefinition: effects.Definition<object, Unit> = {
    id: "muelsyse/held",
    group: null,
    initialize: () => ({}),
};
const heldStun = effects.composeEffect(heldDefinition, [stun]);

function hold(
    battle: BattleState,
    parent: Ref<effects.Effect<object, Flow>>,
    target: Ref<Unit & Blockable>,
) {
    const host = parent.host;
    if (parent.get(battle)?.lifecycle !== "ACTIVE" || blockerOf(battle, target) !== host) {
        return battle;
    }

    return effects.install(battle, target, heldStun, {
        ...permanent,
        source: host,
        scopes: [parent],
    }).state;
}

const pulse: effects.Definition<object, Flow> = {
    id: "muelsyse/pull",
    group: null,
    initialize: () => ({}),
};

function heldBy(battle: BattleState, host: Ref<Flow>, target: Unit) {
    return host.get(battle)?.blocker.relations.some((relation) => relation.blocked === target.ref);
}

function meleeMode(
    skill: Extract<Skill, { type: "S3" }>,
): effects.Definition<{ readonly next: number }, Flow> {
    const area = fromTiles(skill.pullArea, "RIGHT");

    return {
        id: "muelsyse/s3-melee",
        group: null,
        initialize: (battle) => ({ next: battle.tick + skill.interval }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const parent = ref(self);
            const id = `@effect/${self.id}/hold`;
            battle = update(
                battle,
                host,
                compose(
                    setHook(blocker.acquired, {
                        id,
                        priority: 0,
                        invoke: (battle, { relation }) => ({
                            state: hold(battle, parent, relation.blocked),
                            value: undefined,
                        }),
                    }),
                    setHook(blocker.released, {
                        id,
                        priority: 0,
                        invoke(battle, { relation }) {
                            const held = effects
                                .forHost(battle, relation.blocked)
                                .find(
                                    (effect) =>
                                        effect.definition === heldStun && effect.source === host,
                                );

                            return {
                                state: held ? effects.remove(battle, ref(held)) : battle,
                                value: undefined,
                            };
                        },
                    }),
                ),
            );

            for (const target of blocked(battle, host)) {
                battle = hold(battle, parent, target);
            }

            return battle;
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/hold`;

            return update(
                battle,
                self.ref.host,
                compose(removeHook(blocker.acquired, id), removeHook(blocker.released, id)),
            );
        },
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const host = self.ref.host;
            const source = host.get(battle)!;
            battle = effects.setState(battle, ref(self), {
                next: self.state.next + skill.interval,
            });
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(source.position, area))
                .filter(shiftable.hasShiftable)
                .map(ref)
                .toArray();
            if (!targets.length) {
                return battle;
            }

            const window = effects.install(battle, host, pulse, {
                ...permanent,
                source: host,
                scopes: [ref(self)],
                expiration: effects.duration(secondsToTicks(0.5)),
            });
            battle = window.state;
            const scope = window.value;
            if (!scope) {
                return battle;
            }

            const radius = blocker.resolveRadius(source.blocker);

            for (const target of targets) {
                if (scope.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const current = target.get(battle);
                if (current?.lifecycle !== "ACTIVE" || heldBy(battle, host, current)) {
                    continue;
                }

                battle = pull.apply(battle, host, target, {
                    scope,
                    point: { type: "FIXED", position: source.position },
                    forceLevel: skill.force,
                    nearStop: [
                        pull.withinRadius(0.05),
                        pull.withinRadius(Math.sqrt(Math.max(0, radius ** 2 - 0.05))),
                    ],
                    brake: "WHILE_NEAR",
                }).state;
            }

            return battle;
        },
    };
}

export function createS3(skill: Extract<Skill, { type: "S3" }>) {
    const attack = createRangedAttack("muelsyse/s3-attack", 12, "projectile_chr_mlyss_s3");
    const support = createSupport(
        {
            attack: skill.attack,
            melee: meleeMode(skill),
            refreshClonesOnStart: true,
            ranged: {
                randomDoubleShot: false,
                onCast: (battle, host, target) =>
                    effects.install(battle, target, bind, {
                        source: host,
                        scopes: [],
                        expiration: effects.duration(skill.bind),
                        resistable: true,
                        durable: false,
                        enabled: true,
                    }).state,
            },
        },
        attack.id,
    );

    return immediate(skill, attack, support);
}
