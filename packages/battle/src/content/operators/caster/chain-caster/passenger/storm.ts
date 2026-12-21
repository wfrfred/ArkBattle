import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, removing, setHook, update } from "../../../../../core/unit/index.js";
import type { GroundArea } from "../../../../common/projectiles/area.js";
import { attenuate } from "../../../../common/chain.js";
import { candidates, path } from "../projectile.js";
import type { Parameters } from "./parameters.js";
import { attachments } from "./talent.js";
import type { Passenger } from "./unit.js";

interface Storm {
    readonly source: Ref<Passenger>;
    readonly attack: number;
    readonly attackHit: damage.AttackHit;
    readonly groundArea: GroundArea;
}

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

export function createStorm(skill: Skill, analysis: Parameters["analysis"]) {
    const effects = attachments(skill.chain.sluggishTicks, analysis);

    function pulse(battle: BattleState, self: projectiles.Projectile<Storm>) {
        const { source, attack, attackHit } = self.state;
        const unit = source.get(battle)!;
        const selected = rng.sample(
            battle,
            candidates(battle, unit).filter(targeting.inRange(self.position, skill.pulseRange)),
            1,
        );
        battle = selected.state;
        const [root] = selected.value;
        if (root === undefined) {
            return battle;
        }

        const targets = path(battle, unit, root, skill.chain.maxTargets);
        const identity = ref(self);

        for (const { target, multiplier } of attenuate(targets, skill.chain.jumpMultiplier)) {
            for (const attach of effects) {
                if (identity.get(battle)?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
                    break;
                }

                battle = attach(battle, source, target);
            }

            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const request = damage.createRequest({
                source,
                target,
                attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: { power: attack, multiplier: skill.scale * multiplier },
                },
            });
            const formula = damage.formula(battle, request, source, {
                exclude: [[damage.sourceFormula, null]],
            });
            battle = damage.apply(damage.output(formula)).state;
        }

        return battle;
    }

    const definition = {
        id: "projectile_chr_pasngr_s3",
        eliminatable: true,
        onEnter(battle, self) {
            const shot = ref(self);

            return update(
                battle,
                self.state.source,
                setHook(removing, {
                    id: `@projectile/${self.id}/storm`,
                    priority: 0,
                    invoke: (state) => ({
                        state: projectiles.remove(state, shot, "SOURCE_UNAVAILABLE"),
                        value: undefined,
                    }),
                }),
            );
        },
        onTick(battle, self) {
            const identity = ref(self);
            const elapsed = battle.tick - self.state.groundArea.startsAtTick;
            if (elapsed > 0 && elapsed % skill.intervalTicks === 0) {
                battle = pulse(battle, self);
            }

            return elapsed >= skill.durationTicks && identity.get(battle)?.lifecycle === "ACTIVE"
                ? projectiles.remove(battle, identity, "EXPIRED")
                : battle;
        },
        onEnd(battle, self) {
            const { source } = self.state;

            return source.get(battle)?.lifecycle === "ACTIVE"
                ? update(battle, source, removeHook(removing, `@projectile/${self.id}/storm`))
                : battle;
        },
    } satisfies projectiles.Definition<Storm> & projectiles.Eliminatable["definition"];

    return (
        battle: BattleState,
        source: Ref<Passenger>,
        position: WorldPosition,
        attackHit: damage.AttackHit,
    ) => {
        const unit = source.get(battle)!;
        const shot = projectiles.initialize<Storm, object, typeof definition>(battle, {
            definition,
            position,
            side: unit.side.value,
            state: {
                source,
                attack: resolveAttack(battle, unit),
                attackHit,
                groundArea: { startsAtTick: battle.tick, origins: [position] },
            },
        });

        return projectiles.add(shot.state, shot.value);
    };
}
