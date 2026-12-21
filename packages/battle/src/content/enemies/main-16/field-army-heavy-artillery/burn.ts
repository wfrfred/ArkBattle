import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import type { GroundArea } from "../../../common/projectiles/area.js";
import type { Parameters } from "./parameters.js";

type Target = Unit & Vitality;

interface Area {
    readonly contacts: ReadonlyMap<Ref<Target>, Ref<effects.Effect>>;
    readonly groundArea: GroundArea;
}

export function ignite(
    battle: BattleState,
    source: Unit & Sided,
    position: WorldPosition,
    { power, radius, lifetimeTicks }: Parameters["burn"],
) {
    const burn: effects.Definition<PeriodicTimer, Target> = {
        id: "field-army-heavy-artillery/burn",
        group: null,
        initialize: () => periodic(TICKS_PER_SECOND),
        onTick(battle, self) {
            const { triggered, timer } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);
            const target = self.ref.host;
            if (!triggered || !canReceiveHp(battle, target)) {
                return battle;
            }

            const request = damage.createRequest({
                source: self.source,
                target,
                attackHit: null,
                attackType: "BUFF",
                applyWay: "NONE",
                parameters: { type: "ARTS", attack: { power } },
            });
            // FixedValueDamage keeps target defenses and attribution but skips source formula hooks.
            const formula = damage.formula(battle, request, request.source, {
                exclude: [[damage.sourceFormula, null]],
            });

            return damage.apply(damage.output(formula)).state;
        },
    };

    function scan(battle: BattleState, self: projectiles.Projectile<Area>) {
        const area = ref(self);
        const targets = all(battle)
            .filter(targeting.damage(ref(source).get(battle) ?? source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
            .map(ref)
            .toArray();
        const contacts = new Map<Ref<Target>, Ref<effects.Effect>>();

        for (const target of targets) {
            const previous = self.state.contacts.get(target);
            if (previous?.get(battle)?.lifecycle === "ACTIVE") {
                contacts.set(target, previous);
                continue;
            }

            if (area.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const attached = effects.install(battle, target, burn, {
                source: ref(source),
                scopes: [area],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            });
            battle = attached.state;

            if (attached.value !== null) {
                contacts.set(target, attached.value);
            }
        }
        for (const [target, effect] of self.state.contacts) {
            if (!contacts.has(target)) {
                battle = effects.remove(battle, effect, "LEFT_AREA");
            }
        }

        return area.get(battle)?.lifecycle === "ACTIVE"
            ? projectiles.update(battle, area, { state: { ...self.state, contacts } })
            : battle;
    }

    const definition: projectiles.Definition<Area> = {
        id: "projectile_enemy_uacann_range",
        onEnter: scan,
        onTick: (battle, self) =>
            battle.tick >= self.state.groundArea.startsAtTick + lifetimeTicks
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : scan(battle, self),
    };
    const created = projectiles.initialize(battle, {
        definition,
        position,
        side: source.side.value,
        state: {
            contacts: new Map(),
            groundArea: { startsAtTick: battle.tick, origins: [position] },
        },
    });

    return projectiles.add(created.state, created.value);
}
