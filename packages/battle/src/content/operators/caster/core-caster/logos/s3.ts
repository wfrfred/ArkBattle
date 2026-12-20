import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { contains } from "../../../../../core/geometry/intersection.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { removeAttackContribution } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as timed from "../../../../common/actions/timed.js";
import { expand, ranged } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Logos } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

export const endingId = "logos/s3-end";

function field(battle: BattleState, unit: Logos, scale: number | null) {
    const id = `@unit/${ref(unit).id}/logos-slow`;
    const range = resolveRange(unit);

    for (const shot of projectiles.all(battle).filter(projectiles.hasSlowable)) {
        if (shot.side !== "ENEMY" || shot.lifecycle !== "ACTIVE") {
            continue;
        }

        const applied = shot.move.contributions.some((entry) => entry.id === id);
        if (scale !== null && contains(range, unit.position, shot.position)) {
            if (!applied) {
                battle = projectiles.setMoveContribution(battle, ref(shot), {
                    id,
                    group: null,
                    value: scale,
                });
            }
        } else if (applied) {
            battle = projectiles.removeMoveContribution(battle, ref(shot), id);
        }
    }

    return battle;
}

function clear(battle: BattleState, unit: Logos) {
    battle = field(battle, unit, null);

    return update(battle, ref(unit), setTiles(unit.definition.range.tiles));
}

const ending = timed.create<object, object, Logos, "ELIMINATE">({
    id: endingId,
    normalAttack: true,
    applyWay: "NONE",
    period: { type: "FIXED", ticks: 0 },
    scalePeriod: null,
    initialize: (state) => ({ state, value: {} }),
    prepare: (state) => ({
        state,
        value: {
            round: {},
            timing: {
                type: "FIXED",
                durationTicks: 35,
                triggers: [{ type: "ELIMINATE", offsetTicks: 10 }],
            },
        },
    }),
    onStart: timed.reportStart,
    onTrigger(battle, host, self) {
        const unit = host.get(battle)!;
        const range = resolveRange(unit);
        const targets = projectiles
            .all(battle)
            .filter(projectiles.hasEliminatable)
            .filter(
                (shot) =>
                    shot.side === "ENEMY" &&
                    shot.lifecycle === "ACTIVE" &&
                    contains(range, unit.position, shot.position),
            )
            .map(ref);
        battle = field(battle, unit, null);

        for (const target of targets) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (target.get(battle)?.lifecycle === "ACTIVE") {
                battle = projectiles.remove(battle, target, "ELIMINATED");
            }
        }

        return battle;
    },
    onEnd: (battle, host) => clear(battle, host.get(battle)!),
});

export function createS3(skill: Skill, evolution: Parameters["evolution"]) {
    const action = ranged(evolution, skill);
    const definition: Definition<object, object, Logos> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        onTick(battle, host) {
            const unit = host.get(battle)!;
            const tail = unit.action.actions.get(ending)!.execution;

            return unit.skill.activation?.lifecycle === "ACTIVE" ||
                tail?.state.clock.nextTrigger === 0
                ? field(battle, unit, skill.projectileScale)
                : battle;
        },
        activation: {
            trigger: "MANUAL",
            startup: "logos/startup",
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, expand(skill)), host, action);

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? field(battle, host.get(battle)!, skill.projectileScale)
                    : battle;
            },
            onEnd(battle, host, _active, _skill, end) {
                battle = resetAttack(
                    update(battle, host, removeAttackContribution(skill.id)),
                    host,
                    "normal-attack",
                );
                const unit = host.get(battle)!;
                if (end.type === "FINISHED") {
                    const started = actions.start(battle, ref(unit.action.actions.get(ending)!));
                    if (started.value !== null) {
                        return started.state;
                    }

                    battle = started.state;
                }

                return clear(battle, host.get(battle)!);
            },
        },
    };

    return { action, skill: definition, ending };
}
