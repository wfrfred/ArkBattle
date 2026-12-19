import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import * as projectile from "../../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { burstStarting } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as ammo from "../../../../common/actions/ammo.js";
import { resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { periodicMaxHpLoss } from "../../../../common/effects/hp-loss.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { selectTargets } from "../attack.js";
import { isInBurst } from "../trait.js";
import { attackMode, type createNormal } from "./attack.js";
import { globalFireAura } from "./ignition.js";
import type { Parameters } from "./parameters.js";
import type { Blaze } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

interface Shot {
    readonly source: Ref<Blaze>;
    readonly selector: Blaze;
    readonly target: Ref<Unit & Vitality>;
    readonly hit: AttackHit;
    readonly attack: number;
    readonly expires: number;
}

function expandingShot(
    skill: Skill,
): projectile.Definition<Shot> & projectile.Eliminatable["definition"] {
    return {
        id: "projectile_chr_blaze2_s3",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const target = self.state.target.get(battle);
            if (target && isPresent(target)) {
                battle = projectile.update(battle, ref(self), { position: target.position });
            }

            return battle.tick >= self.state.expires
                ? projectile.remove(battle, ref(self), "EXPIRED")
                : battle;
        },
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source, selector, hit, attack } = self.state;
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        source.get(battle) ?? selector,
                        (r) => r === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.7 },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                const victim = target.get(battle);
                const caster = source.get(battle);
                if (!victim || !canReceiveHp(battle, target)) {
                    continue;
                }
                if (isInBurst(victim, "BURN")) {
                    const request = damage.createRequest({
                        source: caster ? source : null,
                        target,
                        attackHit: hit,
                        applyWay: "NONE",
                        parameters: {
                            type: "ELEMENTAL",
                            attack: {
                                power: caster ? resolveAttack(battle, caster) : attack,
                                multiplier: skill.scale,
                            },
                        },
                    });
                    battle = damage.deal(battle, request).state;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const request = damage.createRequest({
                    source: source.get(battle) ? source : null,
                    target,
                    attackHit: hit,
                    applyWay: "RANGED",
                    parameters: { type: "ARTS", attack: { power: attack } },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
    };
}

function loader(active: skills.ActivationRef, amount: number) {
    return globalFireAura("blaze2/ammo-aura", {
        id: "blaze2/ammo",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(burstStarting, {
                    id: `@effect/${self.id}/grant`,
                    priority: 0,
                    accepts: (_battle, { event }) => event.type === "BURN",
                    invoke: (battle) => ({
                        state: skills.grant(battle, active, amount).state,
                        value: undefined,
                    }),
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(burstStarting, `@effect/${self.id}/grant`)),
    });
}

export function createS3(skill: Skill, normal: ReturnType<typeof createNormal>) {
    const mode = attackMode(skill);
    const opening = startup.create("blaze2/s3-startup", 12);
    const shot = expandingShot(skill);
    const action = ammo.create<Blaze>({
        id: "blaze2/s3",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        ammoPerAction: 1,
        spareable: true,
        consumeAt: "RELEASE",
        checkAt: "ACTION_END",
        prepare: (battle, host) => ({
            state: battle,
            value: {
                targets: selectTargets(battle, host.get(battle)!, 1),
                hitType: "ARTS",
                timing: {
                    type: "FIXED",
                    durationTicks: 0,
                    triggers: [{ type: "RELEASE", offsetTicks: 0 }],
                },
            },
        }),
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];
            const unit = target.get(battle);
            const source = host.get(battle);
            if (!unit || source?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const result = projectile.initialize<Shot, object, typeof shot>(battle, {
                definition: shot,
                position: unit.position,
                side: source.side.value,
                state: {
                    source: host,
                    selector: source,
                    target,
                    hit: roundHit(round),
                    attack: resolveAttack(battle, source),
                    expires: battle.tick + 9,
                },
            });

            return projectileEvent.launch(result.state, result.value, host);
        },
    });
    const loss = {
        id: "blaze2/s3-loss",
        group: null,
        ...periodicMaxHpLoss(skill.loss, TICKS_PER_SECOND),
    };
    const definition: skills.Definition<object, object, Blaze> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.ammo } }),
            operations: { STOP: (battle, _host, active) => skills.finish(battle, ref(active)) },
            onStart(battle, host, self) {
                const active = ref(self);
                battle = update(battle, host, mode.enter);
                battle = resetAttack(battle, host, action);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const initial: effects.Initial = {
                    source: host,
                    scopes: [active],
                    enabled: true,
                    durable: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                };
                battle = effects.install(battle, host, loss, initial).state;

                return effects.install(battle, host, loader(active, skill.grant), initial).state;
            },
            onEnd(battle, host) {
                const unit = host.get(battle);

                return unit
                    ? resetAttack(update(battle, host, mode.leave(unit)), host, normal)
                    : battle;
            },
        },
    };

    return { skill: definition, action, opening };
}
