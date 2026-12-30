import * as card from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { Tile, World, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import * as projectile from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import * as deployable from "../../../../../../core/unit/capability/deployable/index.js";
import { hasSide } from "../../../../../../core/unit/capability/classification/index.js";
import {
    hasFacing,
    type Direction as Facing,
} from "../../../../../../core/unit/capability/facing/index.js";
import { hasDirection } from "../../../../../../core/unit/capability/occupancy/index.js";
import { all, entered, remove, type Unit } from "../../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import { towards } from "../../../../../common/projectiles/motion.js";
import type { Parameters } from "../parameters.js";
import { explode, snapshot, type Shot, type Shooter } from "../projectile.js";
import { createWeaken } from "./weaken.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

interface Rush extends Shot {
    readonly member: Ref<card.Card>;
    readonly direction: Direction;
    readonly facing: Facing;
    readonly origin: TilePosition;
    readonly destination: TilePosition;
    readonly elapsedTicks: number;
}

const speed = perSecondToPerTick(20);
const startDelay = secondsToTicks(0.25);
const lifetime = secondsToTicks(10);
const landingId = "mechanist/landing";

function destination(
    battle: BattleState,
    source: Shooter,
    origin: TilePosition,
    direction: Direction,
    distance: number,
) {
    const enemies = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));
    const step = Direction.vector(direction);
    let tile = origin;

    for (let i = 0; i < distance; i++) {
        if (enemies.some((enemy) => Vec2.equal(World.toTile(enemy.position), tile))) {
            break;
        }

        const next = Vec2.add(tile, step);
        const state = getTile(battle.battlefield.map, next)?.state;
        if (!state || state.elevation === "HIGHLAND" || state.passability === "NONE") {
            break;
        }

        tile = next;
    }

    return tile;
}

function landing(
    battle: BattleState,
    { member, direction, destination, origin, source }: Rush,
): card.DeployRequest | null {
    const step = Direction.vector(direction);

    const definition = member.get(battle)!.unitDefinition;
    const owner = source.get(battle) ?? null;

    for (let tile = destination; ; tile = Vec2.sub(tile, step)) {
        const request = {
            card: member,
            tilePosition: tile,
            direction,
            quote: { dp: null, stock: 1, slots: 0 },
        };
        const state = getTile(battle.battlefield.map, tile)?.state;
        const occupant = at(battle.battlefield, tile);
        if (
            (state?.passability === "ALL" || state?.passability === "WALK_ONLY") &&
            occupant?.support == null &&
            deployable.canPlace(battle.battlefield, definition, { tile, direction }, owner)
        ) {
            return request;
        }
        if (Vec2.equal(tile, origin)) {
            return null;
        }
    }
}

function projectileId(direction: Direction, facing: Facing) {
    const vertical = { UP: "_up", DOWN: "_down", RIGHT: "", LEFT: "" }[direction];

    return "projectile_chr_mcnist_s3_token" + vertical + (facing === "RIGHT" ? "_right" : "");
}

export function createRush(skill: Skill) {
    const distance = Math.max(...skill.rush.map(([x]) => x));
    const weaken = createWeaken(skill.weaken);
    const hidden = "mechanist/rush";

    function finish(
        battle: BattleState,
        self: projectile.Projectile<Rush>,
        reason: projectile.EndReason,
    ) {
        const { source, member, facing } = self.state;
        battle = card.removeSelectionRestriction(battle, member, hidden);
        battle = replace(battle, card.supply.setPaused(member.get(battle)!, false));

        if (reason !== "ARRIVED" || source.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const request = landing(battle, self.state);
        if (request === null) {
            return battle;
        }

        const behavior: card.DeploymentBehavior = {
            canDeploy: (current, input) =>
                input === request && card.unitDeployment.canDeploy(current, input),
            deploy: card.unitDeployment.deploy,
        };
        battle = card.setDeploymentContribution(battle, member, landingId, 1, behavior);

        if (card.resolveDeployment(member.get(battle)!) !== behavior) {
            return card.removeDeploymentContribution(battle, member, landingId);
        }

        battle = card.setHook(battle, member, card.beforeDeploy, {
            id: landingId,
            priority: 0,
            accepts: (_current, input) => input === request,
            invoke(current, _request, input) {
                const hooks = input.hooks.set(entered, {
                    id: landingId,
                    priority: -1,
                    invoke: (state, unit) => ({
                        state:
                            source.get(state)?.lifecycle === "ACTIVE" && hasSide(unit)
                                ? weaken(state, ref(unit))
                                : state,
                        value: undefined,
                    }),
                });

                return {
                    state: current,
                    value: {
                        ...input,
                        definition: { ...input.definition, mechanistLandingOwner: source },
                        hooks,
                        initial: { ...input.initial, facing: { direction: facing } },
                    },
                };
            },
        });
        battle = card.deploy(battle, request);
        battle = card.removeHook(battle, member, card.beforeDeploy, landingId);

        return card.removeDeploymentContribution(battle, member, landingId);
    }

    type Definition = projectile.Definition<Rush, projectile.Slowable> &
        projectile.Eliminatable["definition"];

    function advance(battle: BattleState, self: projectile.Projectile<Rush> & projectile.Slowable) {
        const identity = ref(self);
        const delta = projectile.resolveMoveScale(self);
        const elapsedTicks = self.state.elapsedTicks + delta;
        if (elapsedTicks >= lifetime) {
            return projectile.remove(battle, identity, "EXPIRED");
        }

        const state = { ...self.state, elapsedTicks };
        if (elapsedTicks <= startDelay) {
            return projectile.update(battle, identity, { state });
        }

        const moved = towards(
            self.position,
            Tile.center(self.state.destination),
            speed,
            Math.min(delta, elapsedTicks - startDelay),
            0.1,
        );
        battle = projectile.update(battle, identity, {
            position: moved.reached ? self.state.destination : moved.position,
            state,
        });

        if (!moved.reached) {
            return battle;
        }

        battle = projectileEvents.impact(battle, identity.get(battle)!, null);
        battle = explode(
            battle,
            identity.get(battle)!,
            [{ type: "CIRCLE", offset: [0, 0], radius: skill.radius }],
            "PHYSICAL",
            skill.rushScale,
        );

        return projectile.remove(battle, identity, "ARRIVED");
    }

    return (battle: BattleState, source: Ref<Shooter>, host: Ref<Unit>) => {
        const token = host.get(battle);
        const member = cardForUnit(battle, host);
        if (!member || token?.lifecycle !== "ACTIVE" || !hasDirection(token) || !hasFacing(token)) {
            return battle;
        }

        const { tile: origin, direction } = token.occupancy;
        const facing = token.facing.direction;
        const shot = snapshot(battle, source, null);
        const definition: Definition = {
            id: projectileId(direction, facing),
            eliminatable: true,
            onTick: advance,
            onEnd: finish,
        };
        const created = projectile.initialize<Rush, projectile.Slowable, Definition>(battle, {
            definition,
            side: shot.selectionSource.side.value,
            position: token.position,
            move: { contributions: [] },
            state: {
                ...shot,
                member,
                origin,
                direction,
                facing,
                elapsedTicks: 0,
                destination: destination(battle, shot.selectionSource, origin, direction, distance),
            },
        });
        battle = card.setSelectionRestriction(created.state, member, {
            id: hidden,
            group: null,
            value: { allows: () => false },
        });
        battle = replace(battle, card.supply.setPaused(member.get(battle)!, true));
        battle = projectileEvents.launch(battle, created.value, host);

        return remove(battle, host, { reason: "DEATH", killer: null });
    };
}
