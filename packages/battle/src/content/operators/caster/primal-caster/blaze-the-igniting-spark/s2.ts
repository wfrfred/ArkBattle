import type { State } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { includesMode } from "../../../../../core/battlefield/map/navigation.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { resolveMaxHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, optional, ref, update, type Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { contactAura } from "../../../../common/aura.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hole } from "../../../../terrain/definition.js";
import { selectTargets } from "../attack.js";
import { dealWithInjury } from "../trait.js";
import { attackMode, type createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Blaze } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Victim = Unit & Vitality;

type Burn = effects.Effect<{ readonly next: number }, Victim>;

function fire(skill: Skill, tile: TilePosition) {
    function pulse(battle: State, self: Burn) {
        const source = self.source?.get(battle);
        if (!source || !hasOffense(source) || self.state.next > battle.tick) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), { next: battle.tick + TICKS_PER_SECOND });
        const request = damage.createRequest({
            source: ref(source),
            target: self.ref.host,
            applyWay: "NONE",
            attackHit: null,
            parameters: {
                type: "ARTS",
                attack: { power: resolveAttack(battle, source), multiplier: skill.scale },
            },
        });

        return dealWithInjury(battle, request, "BURN", skill.epRatio).state;
    }

    const child: effects.Definition<Burn["state"], Victim> = {
        id: "blaze2/burn",
        group: { id: "blaze2/burn", type: "DEFAULT", priority: 0 },
        initialize: (battle) => ({ next: battle.tick }),
        onEnable(battle, self) {
            battle = update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/slow`,
                        group: null,
                        value: [modifier({ multiplier: skill.speed })],
                    }),
                ),
            );
            const active = ref(self).get(battle);

            return active?.lifecycle === "ACTIVE" ? pulse(battle, active) : battle;
        },
        onTick: pulse,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/slow`),
                ),
            ),
    };
    const aura = contactAura(
        "blaze2/fire",
        child,
        (battle) =>
            all(battle)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter((unit) => Vec2.equal(World.toTile(unit.position), tile)),
        (battle, source: Blaze, target): target is Victim =>
            targeting.damage(source)(battle)(target),
    );

    return { ...aura, group: { id: `blaze2/fire/${tile[0]}/${tile[1]}`, type: "UNIQUE" as const } };
}

interface Shot {
    readonly activation: skills.ActivationRef;
    readonly power: number;
    readonly hit: AttackHit;
}

function launcher(skill: Skill) {
    return singleTarget.create<Blaze, Shot>(
        {
            id: "projectile_chr_blaze2_s2",
            speedPerSecond: 99,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, host, target, shot) => {
            const tile = World.toTile(target.get(battle)!.position);
            const cell = get(battle.battlefield.map, tile);
            if (
                shot.activation.get(battle)?.lifecycle === "ACTIVE" &&
                cell?.state.elevation === "LOWLAND" &&
                cell.definition.terrain.definition !== hole &&
                includesMode(cell.state.passability, "WALK")
            ) {
                battle = effects.install(battle, host, fire(skill, tile), {
                    source: host,
                    scopes: [shot.activation],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            const source = host.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: source ? host : null,
                    target,
                    applyWay: "RANGED",
                    attackHit: shot.hit,
                    parameters: {
                        type: "ARTS",
                        attack: { power: source ? resolveAttack(battle, source) : shot.power },
                    },
                }),
            ).state;
        },
    );
}

export function createS2(skill: Skill, normal: ReturnType<typeof createNormal>) {
    const mode = attackMode(skill);
    const opening = startup.create("blaze2/s2-startup", 10);
    const launch = launcher(skill);
    const action = createPrepared<object, skills.ActivationRef, Blaze>({
        id: "blaze2/s2",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    targets: selectTargets(battle, source, skill.maxTargets),
                    data: ref(active),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 75,
                        triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                },
            };
        },
        onStart(battle, host, self) {
            battle = faceTarget(battle, host, self);
            const unit = host.get(battle)!;
            const amount = resolveMaxHp(unit.definition.vitality, unit.vitality) * skill.loss;
            const request = damage.createRequest({
                source: host,
                target: host,
                attackHit: null,
                applyWay: "NONE",
                hitRecovery: false,
                nature: "LOSS",
                parameters: { type: "TRUE", attack: { power: amount } },
            });

            return damage.apply({
                state: battle,
                request,
                value: {
                    basis: { type: "TRUE", power: amount },
                    initial: { type: "NORMAL", amount },
                },
            }).state;
        },
        output(battle, host, self) {
            const { round } = self.state;

            for (const target of round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    round.data.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = launch(battle, host, target, {
                    activation: round.data,
                    power: resolveAttack(battle, source),
                    hit: roundHit(round),
                });
            }

            return battle;
        },
    });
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
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, mode.enter);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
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
