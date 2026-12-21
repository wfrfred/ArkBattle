import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { dodge } from "../../../../core/effects/protection/index.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks, perSecondToPerTick } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { side, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, update, optional, type Unit } from "../../../../core/unit/index.js";
import type { GroundArea } from "../../../common/projectiles/area.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import { towards } from "../../../common/projectiles/motion.js";
import type { Parameters } from "./parameters.js";

type Target = Unit & Vitality;

interface Area {
    readonly source: Ref<Unit & Sided>;
    readonly tile: WorldPosition;
    readonly landBy: number;
    readonly groundArea: GroundArea | null;
    readonly nextScan: number;
    readonly contacts: ReadonlyMap<Ref<Target>, Ref<effects.Effect>>;
}

export function createBarrel({ attackSpeedBonus, dodgeChance, durationTicks }: Parameters) {
    const evade = dodge(dodgeChance, ["PHYSICAL"]);
    const id = "brine-peddler/brine";
    const buff = effects.composeEffect<object, Target, [typeof evade]>(
        {
            id,
            group: { type: "EXTEND", id },
            initialize: () => ({}),
            onEnable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    optional(
                        actions.hasAction,
                        actions.setSpeedContribution({
                            id: `@effect/${self.id}/speed`,
                            group: null,
                            value: [modifier({ addition: attackSpeedBonus })],
                        }),
                    ),
                ),
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    optional(
                        actions.hasAction,
                        actions.removeSpeedContribution(`@effect/${self.id}/speed`),
                    ),
                ),
        },
        [evade],
    );

    const barrel: projectiles.Definition<Area> = {
        id: "projectile_enemy_wintun_range",
        onTick(battle, self) {
            const area = ref(self);
            const { source, tile, landBy, nextScan, contacts } = self.state;
            let { groundArea } = self.state;
            if (groundArea === null) {
                const move = towards(self.position, tile, perSecondToPerTick(10), 1, 0.1);
                if (!move.reached && battle.tick < landBy) {
                    return projectiles.update(battle, area, { position: move.position });
                }

                battle = projectileEvent.impact(battle, self, null, tile);
                groundArea = { startsAtTick: battle.tick, origins: [tile] };
            } else if (battle.tick >= groundArea.startsAtTick + secondsToTicks(10)) {
                return projectiles.remove(battle, area, "EXPIRED");
            }

            if (battle.tick < nextScan) {
                return battle;
            }

            const current = new Map<Ref<Target>, Ref<effects.Effect>>();
            const targets = all(battle)
                .filter(side(self.side))
                .filter(living)
                .filter(isPresent)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(tile, [{ type: "CIRCLE", offset: [0, 0], radius: 2 }]))
                .map(ref)
                .toArray();

            for (const target of targets) {
                const attached = contacts.get(target);
                if (attached?.get(battle) !== undefined) {
                    current.set(target, attached);
                    continue;
                }

                const result = effects.install(battle, target, buff, {
                    source,
                    scopes: [area],
                    expiration: effects.duration(durationTicks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                });
                battle = result.state;

                if (result.value !== null) {
                    current.set(target, result.value);
                }
            }
            for (const [target, effect] of contacts) {
                if (!current.has(target) && effect.get(battle)?.source === source) {
                    battle = effects.remove(battle, effect, "LEFT_AREA");
                }
            }

            return projectiles.update(battle, area, {
                position: tile,
                state: { ...self.state, groundArea, nextScan: battle.tick + 10, contacts: current },
            });
        },
    };

    return (battle: BattleState, source: Unit & Sided, tile: WorldPosition) => {
        const created = projectiles.initialize(battle, {
            definition: barrel,
            position: source.position,
            side: source.side.value,
            state: {
                source: ref(source),
                tile,
                landBy: battle.tick + secondsToTicks(0.1),
                groundArea: null,
                nextScan: battle.tick,
                contacts: new Map(),
            },
        });

        return projectileEvent.launch(created.state, created.value, ref(source));
    };
}
