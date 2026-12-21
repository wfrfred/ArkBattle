import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    disappeared,
    hasPresence,
    isPresent,
} from "../../../../core/unit/capability/presence/index.js";
import {
    canReceiveHp,
    living,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    optional,
    removeHook,
    removing,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type State,
} from "../../../common/actions/attack.js";
import { impact, launch } from "../../../common/projectiles/event.js";
import { hatred } from "../../../common/targeting.js";
import { isMad } from "./madness.js";
import type { Parameters } from "./parameters.js";
import { targets } from "./targeting.js";
import type { WillOfSami } from "./unit.js";

type Target = Unit & Vitality;

type Channel = readonly Ref<projectiles.Projectile>[];

interface Link {
    readonly target: Ref<Target>;
    readonly cast: Ref<actions.Execution<State<Channel>>>;
    readonly deadline: number;
}

function strike(
    battle: BattleState,
    source: Ref<WillOfSami>,
    target: Ref<Target>,
    multiplier: number,
    attackHit: damage.AttackHit | null,
) {
    const owner = source.get(battle);
    if (owner?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
        return battle;
    }

    return damage.deal(
        battle,
        damage.createRequest({
            source,
            target,
            applyWay: "RANGED",
            attackType: attackHit === null ? "BUFF" : "NORMAL",
            attackHit,
            parameters: {
                type: "ARTS",
                attack: { power: resolveAttack(battle, owner), multiplier },
            },
        }),
    ).state;
}

function surge(source: Ref<WillOfSami>, multiplier: number) {
    const debuff: effects.Definition<PeriodicTimer, Target> = {
        id: "will-of-sami/lasso",
        group: null,
        initialize: () => periodic(TICKS_PER_SECOND),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            return triggered ? strike(battle, source, self.ref.host, multiplier, null) : battle;
        },
    };

    return effects.composeEffect(debuff, [stun]);
}

const link: projectiles.Definition<Link> = {
    id: "projectile_enemy_smdeer_s",
    target: (_battle, self) => self.state.target,
    onEnter(battle, self) {
        const shot = ref(self);
        const id = `@projectile/${self.id}/lasso`;
        const invoke = (state: BattleState) => ({
            state: projectiles.remove(state, shot, "EXPLICIT"),
            value: undefined,
        });

        return update(
            battle,
            self.state.target,
            compose(
                setHook(removing, { id, priority: 0, invoke }),
                optional(hasPresence, setHook(disappeared, { id, priority: 0, invoke })),
            ),
        );
    },
    onTick(battle, self) {
        return battle.tick >= self.state.deadline
            ? projectiles.remove(battle, ref(self), "EXPIRED")
            : battle;
    },
    onEnd(battle, self) {
        const { target, cast } = self.state;
        if (target.get(battle)) {
            const id = `@projectile/${self.id}/lasso`;
            battle = update(
                battle,
                target,
                compose(
                    removeHook(removing, id),
                    optional(hasPresence, removeHook(disappeared, id)),
                ),
            );
        }

        const execution = cast.get(battle);

        return execution?.lifecycle === "ACTIVE" &&
            !execution.state.round.data.some((shot) => shot.get(battle)?.lifecycle === "ACTIVE")
            ? actions.finish(battle, cast)
            : battle;
    },
};

export function createLasso(skill: Parameters["lasso"]) {
    return createPrepared<object, Channel, WillOfSami>({
        id: skill.id,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: skill.cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const count = isMad(battle, host) ? skill.madTargets : skill.targets;

            return {
                state: battle,
                value: {
                    targets: topK(targets(battle, host.get(battle)!), count, hatred(battle)).map(
                        ref,
                    ),
                    data: [],
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 30,
                        triggers: [{ type: "RELEASE", offsetTicks: 30 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const cast = ref(self);
            const shots: Ref<projectiles.Projectile<Link>>[] = [];

            for (const target of round.targets) {
                const receiver = target.get(battle);
                if (!receiver || !living(receiver) || !isPresent(receiver)) {
                    continue;
                }

                const shot = projectiles.initialize(battle, {
                    definition: link,
                    side: host.get(battle)!.side.value,
                    position: receiver.position,
                    state: { target, cast, deadline: battle.tick + skill.durationTicks },
                });
                battle = launch(shot.state, shot.value, host);
                shots.push(ref(shot.value));
            }

            // Stun can interrupt another execution synchronously, so publish the full set first.
            battle = actions.setExecutionState(battle, cast, {
                ...self.state,
                round: { ...round, data: shots },
            });
            const debuff = surge(host, skill.multiplier);

            for (const shot of shots) {
                const current = shot.get(battle);
                if (current?.lifecycle !== "ACTIVE" || cast.get(battle)?.lifecycle !== "ACTIVE") {
                    continue;
                }

                const { target } = current.state;
                battle = impact(battle, current, target);
                battle = effects.install(battle, target, debuff, {
                    source: host,
                    scopes: [shot, cast],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;

                if (
                    shot.get(battle)?.lifecycle === "ACTIVE" &&
                    cast.get(battle)?.lifecycle === "ACTIVE"
                ) {
                    battle = strike(battle, host, target, skill.multiplier, roundHit(round));
                }
            }

            return battle;
        },
        canFinish: (_battle, _host, self) => self.state.round.data.length === 0,
        onEnd(battle, _host, self, action) {
            for (const shot of self.state.round.data) {
                if (shot.get(battle)?.lifecycle === "ACTIVE") {
                    battle = projectiles.remove(battle, shot, "EXPLICIT");
                }
            }

            return actions.resetCooldown(battle, action);
        },
    });
}
