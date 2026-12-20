import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { contains } from "../../../../../../core/battlefield/map/map.js";
import { sweep } from "../../../../../../core/battlefield/spatial/query.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { stun } from "../../../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../../../core/effects/visibility.js";
import { Tile, type WorldPosition } from "../../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { turn } from "../../../../../../core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { resolveRangeTiles } from "../../../../../../core/unit/capability/range/index.js";
import type { ActivationRef } from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { all } from "../../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import { createRelease, roundHit } from "../../../../../common/actions/attack.js";
import * as timed from "../../../../../common/actions/timed.js";
import { towards } from "../../../../../common/projectiles/motion.js";
import type { Operator } from "../../../../common/unit.js";
import { timing } from "../attack.js";
import type { Parameters } from "../parameters.js";
import type { Jessica } from "../unit.js";

type Bomb = Extract<Parameters["skill"], { type: "S3" }>["bomb"];

interface Flight {
    readonly source: Ref<Operator>;
    readonly selectionSource: Operator;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly destination: WorldPosition;
    readonly elapsedTicks: number;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Projectile = projectiles.Definition<Flight, Capabilities> &
    projectiles.Eliminatable["definition"];

const category = targeting.inCategories(["DEFAULT"]);
const layer = targeting.inLayers(["GROUND", "AIR"]);

function projectile({ radius, scale, stunTicks }: Bomb): Projectile {
    return {
        id: "projectile_chr_jesca2_s3_bomb",
        eliminatable: true,
        onTick(battle, self) {
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= secondsToTicks(10)) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }

            const moved = towards(
                self.position,
                self.state.destination,
                perSecondToPerTick(5),
                delta,
                0,
            );
            const eligible = targeting.damage(
                self.state.source.get(battle) ?? self.state.selectionSource,
            )(battle);
            const contact = sweep(
                battle.battlefield,
                { type: "CIRCLE", radius: 0.5, offset: [0, 0] },
                self.position,
                moved.position,
            ).find(({ target }) => {
                const unit = target.get(battle)!;

                return eligible(unit) && category(unit) && layer(unit);
            });
            const position =
                contact === undefined
                    ? moved.position
                    : Vec2.lerp(self.position, moved.position, contact.fraction);
            battle = projectiles.update(battle, ref(self), {
                position,
                state: { ...self.state, elapsedTicks },
            });

            if (contact === undefined && !moved.reached) {
                return battle;
            }

            battle = projectileEvents.impact(battle, self, contact?.target ?? null, position);

            return projectiles.remove(battle, ref(self), "ARRIVED");
        },
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            const { source, selectionSource, power, attackHit } = self.state;
            const victims = all(battle)
                .filter(
                    targeting.damage(
                        source.get(battle) ?? selectionSource,
                        (r) => r === camouflageRestriction,
                    )(battle),
                )
                .filter(category)
                .filter(layer)
                .filter(
                    targeting.inRange(self.position, [{ type: "CIRCLE", radius, offset: [0, 0] }]),
                )
                .map(ref)
                .toArray();

            for (const target of victims) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = effects.install(battle, target, stun, {
                    source,
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: true,
                    expiration: effects.duration(stunTicks),
                }).state;

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const current = source.get(battle);
                const request = damage.createRequest({
                    source: current === undefined ? null : source,
                    killer: source,
                    attackHit,
                    target,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: current === undefined ? power : resolveAttack(battle, current),
                            multiplier: scale,
                        },
                    },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
    };
}

function endpoint(battle: BattleState, source: Operator) {
    const { tile, direction } = source.occupancy;
    if (direction === null) {
        return null;
    }

    let distance = -1;
    let destination: WorldPosition | null = null;

    for (const offset of resolveRangeTiles(source)) {
        if (offset[1] !== 0 || offset[0] <= distance) {
            continue;
        }

        const candidate = Vec2.add(tile, Tile.rotate(offset, direction));
        if (contains(battle.battlefield.map, candidate)) {
            destination = Tile.center(candidate);
            distance = offset[0];
        }
    }

    return destination;
}

export interface Pending {
    readonly activation: ActivationRef | null;
}

export function createBomb(parameters: Bomb, regular: string) {
    const definition = projectile(parameters);

    const attack = createRelease<Pending, { readonly destination: WorldPosition }, Jessica>({
        id: "jessica-the-liberated/extra-bomb",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { activation: null } }),
        prepare(battle, host, self) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE" || ref(active) !== self.state.activation) {
                return { state: battle, value: null };
            }

            const destination = endpoint(battle, source);

            return {
                state: battle,
                value:
                    destination === null
                        ? null
                        : { timing: timing(54, 1), hitType: "PHYSICAL", data: { destination } },
            };
        },
        onStart(battle, host, self) {
            battle = timed.reportStart(battle, host, self);

            return turn(
                battle,
                host,
                host.get(battle)!.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT",
            );
        },
        output(battle, host, self) {
            const source = host.get(battle)!;
            const initialized = projectiles.initialize<Flight, Capabilities, Projectile>(battle, {
                definition,
                move: { contributions: [] },
                position: source.position,
                side: source.side.value,
                state: {
                    source: host,
                    selectionSource: source,
                    power: resolveAttack(battle, source),
                    attackHit: roundHit(self.state.round),
                    destination: self.state.round.data.destination,
                    elapsedTicks: 0,
                },
            });

            return projectileEvents.launch(initialized.state, initialized.value, host);
        },
        onEnd(battle, host, _self, action) {
            const regularAttack = host.get(battle)!.action.actions.get(regular)!;

            return actions.setCooldown(battle, ref(regularAttack), action.get(battle)!.cooldown);
        },
    });

    return {
        ...attack,
        onStart(battle, host, self, action) {
            // ActionToOwner consumes the pending bomb on ON_CAST_START, before ON_SPELL_ON.
            battle = actions.setState(battle, action, { activation: null });

            return attack.onStart?.(battle, host, self, action) ?? battle;
        },
    } satisfies typeof attack;
}
