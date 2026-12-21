import type { State as BattleState } from "../../../core/battle/index.js";
import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { get } from "../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../core/common/timer.js";
import * as effects from "../../../core/effect/index.js";
import { World, type WorldPosition } from "../../../core/geometry/coordinate.js";
import * as projectiles from "../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../core/tick.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../core/unit/index.js";
import type { GroundArea } from "../../common/projectiles/area.js";

interface Parameters {
    readonly id: string;
    readonly radius: number;
    readonly lifetimeTicks: number;
    readonly lowland: number;
    readonly highland: number;
    readonly contactTicks: number | null;
}

type Target = Unit & Vitality;

interface Contact {
    readonly effect: Ref<effects.Effect>;
    readonly refreshAt: number;
}

interface Area {
    readonly contacts: ReadonlyMap<Ref<Target>, Contact>;
    readonly groundArea: GroundArea;
}

export function pollute(
    battle: BattleState,
    source: Unit & Sided,
    position: WorldPosition,
    { id, radius, lifetimeTicks, lowland, highland, contactTicks }: Parameters,
) {
    const pollution: effects.Definition<PeriodicTimer, Target> = {
        id: "enemy/pollution",
        group: { id: "enemy/pollution", type: "DEFAULT", priority: 0 },
        initialize: () => periodic(TICKS_PER_SECOND),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);
            const target = self.ref.host;
            const unit = target.get(battle);
            if (!triggered || unit === undefined) {
                return battle;
            }

            const tile = get(battle.battlefield.map, World.toTile(unit.position));
            const power = tile?.state.elevation === "LOWLAND" ? lowland : highland;
            const request = damage.createRequest({
                source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
                killer: self.source,
                target,
                attackType: "BUFF",
                attackHit: null,
                applyWay: "NONE",
                hitRecovery: false,
                parameters: { type: "TRUE", attack: { power } },
            });

            // 固定威力跳过公式阶段，仍接受在场来源的输出修正。
            return damage.apply(
                damage.output({
                    state: battle,
                    request,
                    value: { basis: { type: "TRUE", power }, amount: power },
                }),
            ).state;
        },
    };

    function scan(battle: BattleState, self: projectiles.Projectile<Area>) {
        const area = ref(self);
        const targets = all(battle)
            .filter(targeting.damage(source, () => true)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
            .map(ref);
        const contacts = new Map<Ref<Target>, Contact>();

        for (const target of targets) {
            const previous = self.state.contacts.get(target);
            if (previous?.effect.get(battle) !== undefined) {
                if (contactTicks !== null && battle.tick >= previous.refreshAt) {
                    battle = effects.setExpiration(
                        battle,
                        previous.effect,
                        effects.duration(contactTicks),
                    );
                    contacts.set(target, {
                        effect: previous.effect,
                        refreshAt: battle.tick + TICKS_PER_SECOND,
                    });
                } else {
                    contacts.set(target, previous);
                }

                continue;
            }

            if (area.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const attached = effects.install(battle, target, pollution, {
                source: ref(source),
                scopes: [area],
                expiration:
                    contactTicks === null ? { type: "INFINITE" } : effects.duration(contactTicks),
                enabled: true,
                resistable: false,
                durable: false,
            });
            battle = attached.state;

            if (attached.value !== null) {
                contacts.set(target, {
                    effect: attached.value,
                    refreshAt: battle.tick + TICKS_PER_SECOND,
                });
            }
        }
        for (const [target, contact] of self.state.contacts) {
            if (!contacts.has(target)) {
                battle = effects.remove(battle, contact.effect, "LEFT_AREA");
            }
        }

        return area.get(battle)?.lifecycle === "ACTIVE"
            ? projectiles.update(battle, area, { state: { ...self.state, contacts } })
            : battle;
    }

    const definition: projectiles.Definition<Area> = {
        id,
        onEnter: scan,
        onTick: (battle, self) =>
            battle.tick >= self.state.groundArea.startsAtTick + lifetimeTicks
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : scan(battle, self),
    };
    const area = projectiles.initialize(battle, {
        definition,
        position,
        side: source.side.value,
        state: {
            contacts: new Map(),
            groundArea: { startsAtTick: battle.tick, origins: [position] },
        },
    });

    return projectiles.add(area.state, area.value);
}
