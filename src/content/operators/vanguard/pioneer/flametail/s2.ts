import { dp } from "../../../../../core/battle/deployment/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import * as timer from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { dodge, type DodgeDefinition } from "../../../../../core/effects/protection/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import { strike } from "./counter.js";
import type { Parameters } from "./parameters.js";
import type { Flametail } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

interface Cast {
    readonly activation: skills.ActivationRef;
}

interface DodgeWindow {
    readonly installedAt: number;
    readonly pulse: timer.PeriodicTimer;
}

function createDodgeAura(skill: Skill): effects.Definition<DodgeWindow, Flametail> {
    const child = {
        ...dodge(skill.dodgeChance, ["PHYSICAL"]),
        group: {
            id: "flametail/s2-dodge",
            type: "UNIQUE",
            partition: (_battle, source) => source,
        },
    } satisfies DodgeDefinition;

    return {
        id: "flametail/s2-aura",
        group: { id: "flametail/s2-aura", type: "DEFAULT", priority: 0 },
        initialize: (battle) => ({ installedAt: battle.tick, pulse: timer.periodic(6) }),
        onTick(battle, self) {
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const parent = ref(self);
            const next = timer.advance(self.state.pulse, 1);
            battle = effects.setState(battle, parent, { ...self.state, pulse: next.timer });

            if (!next.triggered) {
                return battle;
            }

            const source = self.ref.host;
            const host = source.get(battle);
            if (host?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const candidates = all(battle)
                .filter(living)
                .filter(isPresent)
                .filter(side("ALLY"))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        host.position,
                        fromTiles(skill.range, host.occupancy.direction),
                    ),
                );

            for (const target of candidates) {
                if (parent.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, ref(target), child, {
                    source,
                    scopes: [parent],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return battle;
        },
    };
}

export function createS2(skill: Skill, normal: string) {
    const aura = createDodgeAura(skill);
    const cast = createRelease<object, Cast, Flametail>({
        id: "flametail/s2-cast",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    timing: {
                        type: "FIXED",
                        durationTicks: 35,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 15 },
                            { type: "RELEASE", offsetTicks: 21 },
                        ],
                    },
                    data: { activation: ref(active) },
                },
            };
        },
        output(battle, host, self) {
            const source = host.get(battle)!;
            const execution = ref(self);
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(skill.range, source.occupancy.direction),
                    ),
                );
            const targets = topK(candidates, skill.maxTargets, hatred(battle)).map(ref);

            for (const target of targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = effects.install(battle, target, stun, {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(skill.stunTicks),
                    enabled: true,
                    resistable: true,
                    durable: false,
                }).state;

                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = strike(
                    battle,
                    host,
                    target,
                    roundHit(self.state.round),
                    skill.damageScale,
                );
            }

            return battle;
        },
        onEnd(battle, _host, self, _action, end) {
            return paidCast.endActivation(battle, self.state.round.data.activation, end);
        },
    });

    const definition: skills.Definition<object, object, Flametail> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = dp.modify(battle, skill.dp);

                return effects.install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + skill.dodgeTicks },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const source = host.get(battle);

                return source?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(source.action.actions.get(normal)!))
                    : battle;
            },
        },
    };

    return { cast, skill: definition };
}
