import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { hasImmunity } from "../../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import * as projectile from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { getRecovery, hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { towards } from "../../../../common/projectiles/motion.js";
import type { Parameters } from "./parameters.js";
import type { Talulah } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

export const collisionImmunity: effects.Definition<object, Unit> = {
    id: "talulah/fireball-collision-immunity",
    group: null,
    initialize: () => ({}),
};

interface Wave {
    readonly hits: ReadonlySet<Ref<Unit>>;
    readonly remaining: number;
}

interface Fireball {
    readonly wave: Ref<effects.Effect<Wave, null>>;
    readonly source: Ref<Talulah>;
    readonly snapshot: Talulah;
    readonly power: number;
    readonly destination: WorldPosition;
    readonly expires: number;
}

function explode(battle: BattleState, shot: Fireball, center: Unit, skill: Skill) {
    const selector = shot.source.get(battle) ?? shot.snapshot;
    const valid = targeting.damage(selector)(battle);
    const targets = all(battle)
        .filter(targeting.damage(selector, (r) => r === camouflageRestriction)(battle))
        .filter((target) => target === center || valid(target))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(center.position, [
                { type: "CIRCLE", offset: [0, 0], radius: skill.radius },
            ]),
        );

    for (const candidate of targets) {
        const target = ref(candidate);
        const victim = target.get(battle);
        const wave = shot.wave.get(battle);
        if (wave?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!victim || !canReceiveHp(battle, target)) {
            continue;
        }

        const repeat = wave.state.hits.has(target);
        if (!repeat) {
            battle = effects.setState(battle, shot.wave, {
                ...wave.state,
                hits: new Set(wave.state.hits).add(target),
            });
        }

        const burning = hasElemental(victim) && getRecovery(victim)?.type === "BURN";
        const request = damage.createRequest({
            source: shot.source.get(battle)?.lifecycle === "ACTIVE" ? shot.source : null,
            killer: shot.source,
            target,
            attackHit: null,
            applyWay: "RANGED",
            parameters: {
                type: burning ? "ELEMENTAL" : "ARTS",
                attack: {
                    power: shot.power,
                    multiplier: skill.scale * (repeat ? skill.repeatScale : 1),
                },
            },
        });
        battle = damage.apply(damage.output(damage.formula(battle, request, null))).state;
    }

    return battle;
}

function createFireball(skill: Skill): projectile.Definition<Fireball> {
    return {
        id: "projectile_chr_oxi_s_3_heatwave",
        onTick(battle, self) {
            const shot = self.state;
            if (battle.tick >= shot.expires) {
                return projectile.remove(battle, ref(self), "EXPIRED");
            }

            const moved = towards(self.position, shot.destination, skill.speed, 1, 0);
            battle = projectile.update(battle, ref(self), { position: moved.position });
            const source = shot.source.get(battle) ?? shot.snapshot;
            const center = all(battle)
                .filter(targeting.damage(source, (r) => r === camouflageRestriction)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(moved.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: skill.collision },
                    ]),
                )
                .find((target) => !hasImmunity(battle, ref(target), collisionImmunity));
            if (center) {
                battle = projectileEvents.impact(battle, self, ref(center), moved.position);
                battle = explode(battle, shot, center, skill);
            }

            return center || moved.reached
                ? projectile.remove(battle, ref(self), "ARRIVED")
                : battle;
        },
        onEnd(battle, self) {
            const { wave } = self.state;
            const current = wave.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const { remaining, hits } = current.state;

            return remaining === 1
                ? effects.remove(battle, wave, "FINISHED")
                : effects.setState(battle, wave, { remaining: remaining - 1, hits });
        },
    };
}

function launch(
    battle: BattleState,
    host: Ref<Talulah>,
    skill: Skill,
    fireball: projectile.Definition<Fireball>,
    halfWidth: number,
) {
    const source = host.get(battle)!;
    const { direction, tile } = source.occupancy;
    if (direction === null) {
        return battle;
    }

    const { columns, rows } = battle.battlefield.map;
    const [dx, dy] = Direction.vector(direction);
    const horizontal = dx !== 0;
    const breadth = horizontal ? rows : columns;
    const length = horizontal ? columns : rows;
    const center = horizontal ? tile[1] : tile[0];
    const origin = horizontal ? tile[0] : tile[1];
    const count = Math.min(breadth, halfWidth * 2 + 1);
    const first = Math.min(Math.max(0, center - halfWidth), breadth - count);
    const forward = dx + dy;
    const start = forward > 0 ? Math.max(0, origin - 11) : Math.min(length - 1, origin + 11);
    const end = forward > 0 ? length - 1 + skill.extension : -skill.extension;
    const power = offense.resolveAttack(battle, source);
    const wave: effects.Definition<Wave, null> = {
        id: "talulah/heatwave",
        group: null,
        initialize: () => ({ hits: new Set(), remaining: count }),
        onInstall(state, self) {
            for (let lane = first; lane < first + count; lane++) {
                const result = projectile.initialize<Fireball, object, typeof fireball>(state, {
                    definition: fireball,
                    side: source.side.value,
                    position: horizontal ? [start, lane] : [lane, start],
                    state: {
                        wave: ref(self),
                        source: host,
                        snapshot: source,
                        power,
                        destination: horizontal ? [end, lane] : [lane, end],
                        expires: state.tick + secondsToTicks(25),
                    },
                });
                state = projectileEvents.launch(result.state, result.value, host);
            }

            return state;
        },
    };

    return effects.install(battle, null, wave, {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: true,
    }).state;
}

export function createS3(skill: Skill): skills.Definition<object, object, Talulah> {
    const fireball = createFireball(skill);
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const half = skill.durationTicks / 2;

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle) =>
                !all(battle).some(
                    (unit) =>
                        skills.hasSkill(unit) &&
                        unit.skill.definition.id === skill.id &&
                        unit.skill.activation?.lifecycle === "ACTIVE",
                ),
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, bonus), host, "normal-attack");

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const direction = host.get(battle)!.occupancy.direction;
                if (direction === "LEFT" || direction === "RIGHT") {
                    battle = turn(battle, host, direction, "FORCED");
                }

                return launch(battle, host, skill, fireball, skill.normal.halfWidth);
            },
            onTick(battle, host, self) {
                const elapsed = battle.tick - self.startedAtTick;
                const stage = elapsed < half ? skill.normal : skill.overload;
                const offset = elapsed < half ? elapsed : elapsed - half;

                return elapsed > 0 && offset % stage.intervalTicks === 0
                    ? launch(battle, host, skill, fireball, stage.halfWidth)
                    : battle;
            },
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onEnd: (battle, host) =>
                update(battle, host, offense.removeAttackContribution(skill.id)),
        },
    };
}
