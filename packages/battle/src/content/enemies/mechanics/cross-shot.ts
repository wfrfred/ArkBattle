import type { State as BattleState } from "../../../core/battle/index.js";
import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { topK } from "../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import { camouflageRestriction } from "../../../core/effects/visibility.js";
import { sweep } from "../../../core/geometry/intersection.js";
import * as projectiles from "../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../core/tick.js";
import { hasHitbox } from "../../../core/unit/capability/hitbox/capability.js";
import { resolveAttack } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../core/unit/index.js";
import {
    roundHit,
    type AttackTiming,
    type PreparedAttackDefinition,
} from "../../common/actions/attack.js";
import * as projectileEvent from "../../common/projectiles/event.js";
import { hatred } from "../../common/targeting.js";
import type { Host } from "../common/attack.js";

export interface Aim {
    readonly position: Vec2;
}

type Program = PreparedAttackDefinition<object, Aim, Host>;

type Receiver = Ref<Unit & Vitality>;

export function aim(hitType: "ARTS" | "PHYSICAL", timing: AttackTiming): Program["prepare"] {
    return (battle, host) => {
        const source = host.get(battle);
        if (source?.blockable.relation !== null) {
            return { state: battle, value: null };
        }

        const { columns, rows } = battle.battlefield.map;
        const candidates = all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(source.position, [
                    { type: "BOX", offset: [0, 0], halfExtents: [columns, 0] },
                    { type: "BOX", offset: [0, 0], halfExtents: [0, rows] },
                ]),
            );
        const [target] = topK(candidates, 1, hatred(battle));

        return {
            state: battle,
            value:
                target === undefined
                    ? null
                    : {
                          hitType,
                          timing,
                          targets: [ref(target)],
                          data: { position: target.position },
                      },
        };
    };
}

interface Shot {
    readonly launcher: Unit & Host;
    readonly direction: Vec2;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly elapsed: number;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Projectile = projectiles.Projectile<Shot>;

type Impact = (battle: BattleState, self: Projectile, receiver: Receiver) => BattleState;

export function hit(
    battle: BattleState,
    self: Projectile,
    target: Receiver,
    type: "PHYSICAL" | "ARTS",
    multiplier: number,
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const { launcher, power, attackHit } = self.state;
    const host = ref(launcher);
    const source = host.get(battle);

    return damage.deal(
        battle,
        damage.createRequest({
            source: source === undefined ? null : host,
            killer: host,
            target,
            attackHit,
            applyWay: "RANGED",
            parameters: {
                type,
                attack: {
                    power: source === undefined ? power : resolveAttack(battle, source),
                    multiplier,
                },
            },
        }),
    ).state;
}

export function launch(id: string, impact: Impact): Program["output"] {
    type Definition = projectiles.Definition<Shot, Capabilities> &
        projectiles.Eliminatable["definition"];

    const definition: Definition = {
        id,
        eliminatable: true,
        onTick(battle, self) {
            const { launcher, direction } = self.state;
            const delta = projectiles.resolveMoveScale(self);
            const elapsed = self.state.elapsed + delta;
            const end = Vec2.add(
                self.position,
                Vec2.scale(direction, perSecondToPerTick(5) * delta),
            );
            const source = ref(launcher).get(battle) ?? launcher;
            const targets = all(battle)
                .filter(targeting.damage(source, (rule) => rule === camouflageRestriction)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(hasHitbox);
            const priority = hatred(battle);
            const contacts = targets.flatMap((target) => {
                const time = sweep(
                    { type: "CIRCLE", offset: [0, 0], radius: 0.3 },
                    self.position,
                    end,
                    target.definition.hitbox.shape,
                    target.position,
                );

                return time === null ? [] : [{ target, time }];
            });
            const [first] = topK(
                contacts,
                1,
                (a, b) => a.time - b.time || priority(a.target, b.target),
            );
            const position = first === undefined ? end : Vec2.lerp(self.position, end, first.time);
            const identity = ref(self);
            battle = projectiles.update(battle, identity, {
                position,
                state: { ...self.state, elapsed },
            });

            if (first !== undefined) {
                const current = identity.get(battle)!;
                battle = projectileEvent.impact(battle, current, ref(first.target));
                battle = projectiles.remove(battle, identity, "ARRIVED");

                return impact(battle, current, ref(first.target));
            }

            const { rows, columns } = battle.battlefield.map;

            return elapsed >= secondsToTicks(10) ||
                position[0] < -0.5 ||
                position[0] > columns - 0.5 ||
                position[1] < -0.5 ||
                position[1] > rows - 0.5
                ? projectiles.remove(battle, identity, "EXPIRED")
                : battle;
        },
    };

    return (battle, host, self) => {
        const launcher = host.get(battle)!;
        const { round } = self.state;
        const point = round.targets[0].get(battle)?.position ?? round.data.position;
        const diff = Vec2.sub(point, launcher.position);
        const length = Vec2.length(diff);
        const shot = projectiles.initialize<Shot, Capabilities, Definition>(battle, {
            definition,
            side: launcher.side.value,
            position: launcher.position,
            move: { contributions: [] },
            state: {
                launcher,
                direction: length === 0 ? [1, 0] : Vec2.scale(diff, 1 / length),
                power: resolveAttack(battle, launcher),
                attackHit: roundHit(round),
                elapsed: 0,
            },
        });

        return projectileEvent.launch(shot.state, shot.value, host);
    };
}
