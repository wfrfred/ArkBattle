import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { createFear } from "../../../../../core/effects/abnormal/index.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectile from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasProfession } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasRoute } from "../../../../../core/unit/capability/route/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { hole } from "../../../../terrain/definition.js";
import { selectTargets } from "../attack.js";
import { dealWithInjury } from "../trait.js";
import type { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { enhancedSoul } from "./soul.js";
import type { Nymph } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Target = Ref<Unit & Vitality>;

interface Shot extends tracking.FlightState {
    readonly source: Ref<Nymph>;
    readonly target: Target;
    readonly attackHit: damage.AttackHit;
    readonly stopAt: number | null;
}

type Capabilities = projectile.Slowable & projectile.Eliminatable;

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly destination: WorldPosition;
}

const fear = createFear(
    (battle, position) => get(battle.battlefield.map, position, hole) !== undefined,
);
const speed = perSecondToPerTick(10);
const lifetime = secondsToTicks(20);
const delay = secondsToTicks(0.33);

function createProjectile(skill: Skill, soul: Parameters["soul"]) {
    const enhance = enhancedSoul(soul, skill.elementalScale);

    function strike(battle: State, { source, attackHit }: Shot, target: Target) {
        const owner = source.get(battle);
        if (owner?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const hit = dealWithInjury(
            battle,
            damage.createRequest({
                source,
                target,
                attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: { power: resolveAttack(battle, owner), multiplier: skill.scale },
                },
            }),
            "NECROSIS",
            skill.epRatio,
        );

        return hit.value.type === "APPLIED" && !hit.value.killed
            ? enhance(hit.state, source, target)
            : hit.state;
    }

    const definition: projectile.Definition<Shot, Capabilities> &
        projectile.Eliminatable["definition"] = {
        id: "projectile_chr_nymph_s2",
        eliminatable: true,
        target: (_battle, self) => (self.state.stopAt === null ? self.state.target : null),
        onTick(battle, self) {
            const { source, target, stopAt } = self.state;
            const identity = ref(self);
            if (source.get(battle)?.lifecycle !== "ACTIVE") {
                return projectile.remove(battle, identity, "SOURCE_UNAVAILABLE");
            }
            if (stopAt !== null) {
                return battle.tick >= stopAt
                    ? projectile.remove(battle, identity, "ARRIVED")
                    : battle;
            }

            const progress = tracking.advance(
                battle,
                self,
                speed,
                projectile.resolveMoveScale(self),
                lifetime,
            );
            if (progress.reason === "EXPIRED") {
                return projectile.remove(battle, identity, "EXPIRED");
            }

            battle = projectile.update(battle, identity, {
                position: progress.position,
                state: {
                    ...self.state,
                    elapsedTicks: progress.elapsedTicks,
                    destination: progress.destination,
                    stopAt: progress.reason === "ARRIVED" ? battle.tick + delay : null,
                },
            });

            if (progress.reason !== "ARRIVED") {
                return battle;
            }

            const victim = target.get(battle);
            if (!victim || !living(victim)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target, progress.position);

            if (!hasProfession(victim) && hasRoute(victim)) {
                battle = effects.install(battle, ref(victim), fear, {
                    source,
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: true,
                    expiration: effects.duration(skill.fearTicks),
                }).state;
            }

            return identity.get(battle)?.lifecycle === "ACTIVE"
                ? strike(battle, self.state, target)
                : battle;
        },
        onEnd(battle, self, reason) {
            const owner = self.state.source.get(battle);
            if (
                reason === "ELIMINATED" ||
                reason === "SOURCE_UNAVAILABLE" ||
                owner?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const targets = all(battle)
                .filter(targeting.damage(owner)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: skill.radius },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                battle = strike(battle, self.state, target);
            }

            return battle;
        },
    };

    return definition;
}

export function createS2(
    skill: Skill,
    normal: ReturnType<typeof createNormal>,
    soul: Parameters["soul"],
) {
    const shot = createProjectile(skill, soul);
    const action = createPrepared<object, Cast, Nymph>({
        id: "nymph/s2",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            const targets = selectTargets(battle, source, 1);
            const victim = targets[0]?.get(battle);
            if (active?.lifecycle !== "ACTIVE" || !victim) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    targets,
                    data: { activation: ref(active), destination: victim.position },
                    timing: {
                        type: "FIXED",
                        durationTicks: 33,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;
            const target = round.targets[0];
            const initialized = projectile.initialize<Shot, Capabilities, typeof shot>(battle, {
                definition: shot,
                move: { contributions: [] },
                side: source.side.value,
                position: source.position,
                state: {
                    source: host,
                    target,
                    attackHit: roundHit(round),
                    destination: target.get(battle)?.position ?? round.data.destination,
                    elapsedTicks: 0,
                    stopAt: null,
                },
            });

            return projectileEvent.launch(initialized.state, initialized.value, host);
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, object, Nymph> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => selectTargets(battle, host.get(battle)!, 1).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), action, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    action,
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

    return { action, skill: definition };
}
