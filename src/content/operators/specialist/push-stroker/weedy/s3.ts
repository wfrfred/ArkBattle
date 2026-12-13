import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { Projectile } from "../../../../../core/projectile/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { fromVector, turn, type Facing } from "../../../../../core/unit/capability/facing/index.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { all } from "../../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import { activeOwner, type Owner } from "../../../common/summon-owner.js";
import type { Skill } from "./parameters.js";
import { splash, snapshot, type Launcher, type Target } from "./projectile.js";
import { trigger } from "./summons/link.js";

type S3 = Extract<Skill, { type: "S3" }>;

type Program =
    | { readonly trigger: "MANUAL"; readonly skill: S3 }
    | { readonly trigger: "CONTENT"; readonly skill: S3["remote"]; readonly owner: Owner };

type Gunner = Launcher & Facing & actions.ActionCapability & skills.SkillCapability;

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly target: Ref<Target> | null;
    readonly shot: Ref<Projectile> | null;
}

export function createS3(program: Program) {
    const { skill } = program;
    const remote = program.trigger === "CONTENT";
    const owner = remote ? activeOwner(program.owner) : null;
    const cost = remote ? 0 : program.skill.cost;
    const launch = splash(skill);
    const cast = createRelease<object, Cast, Gunner>({
        id: remote ? "water-cannon/nitrogen" : "weedy/nitrogen",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const range = fromTiles(skill.range, source.occupancy.direction);
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(source.position, range));
            const [target] = topK(
                candidates,
                1,
                remote ? targeting.distance(source.position) : hatred(battle),
            );

            return {
                state: battle,
                value: {
                    timing: {
                        type: "FIXED",
                        durationTicks: remote ? 26 : 35,
                        triggers: [{ type: "RELEASE", offsetTicks: 10 }],
                    },
                    hitType: "ARTS",
                    data: {
                        activation: ref(active),
                        target: target === undefined ? null : ref(target),
                        shot: null,
                    },
                },
            };
        },
        onStart(battle, host, self) {
            const target = self.state.round.data.target?.get(battle);
            if (!target) {
                return battle;
            }

            const offset = Vec2.sub(target.position, host.get(battle)!.position);
            const direction = fromVector(offset);

            return direction === null || Vec2.length(offset) <= 0.2
                ? battle
                : turn(battle, host, direction);
        },
        output(battle, host, self) {
            const { round } = self.state;
            const { target } = round.data;
            if (target === null) {
                return battle;
            }

            const source = host.get(battle)!;
            const attacker = owner === null ? source : owner(battle)?.get(battle);
            if (!attacker || !hasOffense(attacker)) {
                return battle;
            }

            const result = launch(
                battle,
                host,
                target,
                snapshot(battle, source, attacker, roundHit(round)),
            );
            const current = ref(self).get(result.state);
            if (current?.lifecycle !== "ACTIVE") {
                return result.state;
            }

            const state = current.state;

            return actions.setExecutionState(result.state, ref(self), {
                ...state,
                round: { ...state.round, data: { ...state.round.data, shot: result.value } },
            });
        },
        canFinish: (battle, _host, self) => self.state.round.data.shot?.get(battle) === undefined,
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, object, Gunner> = {
        id: skill.id,
        sp: remote ? null : program.skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: program.trigger,
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
                const source = host.get(battle);
                if (
                    !remote &&
                    source?.lifecycle === "ACTIVE" &&
                    ref(active).get(battle)?.lifecycle === "ACTIVE"
                ) {
                    return trigger(battle, source, program.skill.distance);
                }

                return battle;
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
                const unit = host.get(battle);

                return unit?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(unit.action.actions.get("normal-attack")!))
                    : battle;
            },
        },
    };

    return { definition, cast };
}
