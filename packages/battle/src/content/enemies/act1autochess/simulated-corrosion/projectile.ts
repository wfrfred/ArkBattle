import type { State as BattleState } from "../../../../core/battle/index.js";
import { createRequest, deal } from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import {
    hasProfession,
    type Sided,
} from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import type { GroundArea } from "../../../common/projectiles/area.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { deathProjectile } from "../../mechanics/death-projectile.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & Vitality;

interface Contact {
    readonly effect: Ref<effects.Effect> | null;
    readonly readyAt: number;
}

interface Field extends GroundArea {
    readonly contacts: ReadonlyMap<Ref<Recipient>, Contact>;
}

interface State extends tracking.FlightState {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly groundArea: Field | null;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Definition = projectiles.Definition<State, Capabilities> &
    projectiles.Eliminatable["definition"];

const speed = perSecondToPerTick(5);
const flightLimit = secondsToTicks(100);
const hitCooldown = secondsToTicks(1);

function corrosion(power: number, interval: number): effects.Definition<PeriodicTimer, Recipient> {
    const id = "simulated-corrosion/poison";

    return {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => periodic(interval),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const request = createRequest({
                source: null,
                killer: self.source,
                target: self.ref.host,
                attackType: "BUFF",
                applyWay: "NONE",
                hitRecovery: false,
                attackHit: null,
                parameters: { type: "ARTS", attack: { power } },
            });

            return deal(battle, request).state;
        },
    };
}

function contact(
    battle: BattleState,
    self: projectiles.Projectile<State>,
    field: Field,
    fog: Parameters["fog"],
): BattleState {
    const identity = ref(self);
    if (battle.tick >= field.startsAtTick + fog.durationTicks) {
        return projectiles.remove(battle, identity, "EXPIRED");
    }

    const { selector, power } = self.state;
    const eligible = targeting.damage(selector, (rule) => rule === camouflageRestriction);
    const targets = new Set<Ref<Recipient>>(
        all(battle)
            .filter(eligible(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(hasProfession)
            .filter((unit) => unit.definition.profession.base !== "TRAP")
            .filter(
                targeting.inRange(self.position, [
                    { type: "CIRCLE", offset: [0, 0], radius: fog.radius },
                ]),
            )
            .map(ref)
            .toArray(),
    );

    const contacts = new Map(field.contacts);

    for (const [target, { effect, readyAt }] of contacts) {
        if (targets.has(target) && effect?.get(battle) !== undefined) {
            continue;
        }
        if (effect !== null) {
            battle = effects.remove(battle, effect, "CONTACT_ENDED");
        }
        if (battle.tick < readyAt) {
            contacts.set(target, { effect: null, readyAt });
        } else {
            contacts.delete(target);
        }
    }

    for (const target of targets) {
        if (identity.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (contacts.has(target) || !canReceiveHp(battle, target)) {
            continue;
        }

        const installed = effects.install(battle, target, corrosion(power, fog.intervalTicks), {
            source: ref(selector),
            scopes: [identity],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        });
        battle = installed.state;
        contacts.set(target, { effect: installed.value, readyAt: battle.tick + hitCooldown });
    }

    const current = identity.get(battle);

    return current?.lifecycle === "ACTIVE"
        ? projectiles.update(battle, identity, {
              state: { ...current.state, groundArea: { ...field, contacts } },
          })
        : battle;
}

export function toxicFog(fog: Parameters["fog"]) {
    const definition: Definition = {
        id: "projectile_enemy_actoxi",
        eliminatable: true,
        target: (_battle, self) => (self.state.groundArea === null ? self.state.target : null),
        onTick(battle, self) {
            if (self.state.groundArea !== null) {
                return contact(battle, self, self.state.groundArea, fog);
            }

            const identity = ref(self);
            const progress = tracking.advance(
                battle,
                self,
                speed,
                projectiles.resolveMoveScale(self),
                flightLimit,
            );
            if (progress.reason === "EXPIRED") {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            const field: Field | null =
                progress.reason === "ARRIVED"
                    ? {
                          startsAtTick: battle.tick,
                          origins: [progress.position],
                          contacts: new Map(),
                      }
                    : null;
            battle = projectiles.update(battle, identity, {
                position: progress.position,
                state: {
                    ...self.state,
                    destination: progress.destination,
                    elapsedTicks: progress.elapsedTicks,
                    groundArea: field,
                },
            });

            if (field === null) {
                return battle;
            }

            const current = identity.get(battle)!;
            battle = projectileEvent.impact(battle, current, null);

            return contact(battle, current, field, fog);
        },
    };

    return deathProjectile("simulated-corrosion/deadrattle", (battle, source, killer) => {
        const attacker = killer?.get(battle);
        if (attacker?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const target =
            hasProfession(attacker) && attacker.definition.profession.base !== "TRAP"
                ? attacker
                : source;
        const created = projectiles.initialize<State, Capabilities, Definition>(battle, {
            definition,
            position: source.position,
            side: source.side.value,
            move: { contributions: [] },
            state: {
                selector: source,
                power: resolveAttack(battle, source) * fog.attackScale,
                target: ref(target),
                destination: target.position,
                elapsedTicks: 0,
                groundArea: null,
            },
        });

        return projectileEvent.launch(created.state, created.value, ref(source));
    });
}
