import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    hasProfession,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, hpRatio } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Target } from "../action.js";
import type { Shelter } from "./parameters.js";

export const interval = secondsToTicks(0.1);

export type Host = Unit & Sided & Occupancy & Range;

export const permanent = {
    enabled: true,
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
} as const;

export function friendlyAura<S extends object>(
    id: string,
    child: effects.Definition<S, Target>,
    operatorsOnly: boolean,
) {
    return contactAura(
        id,
        child,
        (battle, source: Host) =>
            all(battle)
                .filter(side(source.side.value))
                .filter(
                    targeting.inRange(
                        source.position,
                        source.occupancy.direction === null
                            ? fromTiles(source.range.tiles, "RIGHT")
                            : resolveRange(source),
                    ),
                ),
        (battle, source, target): target is Target =>
            living(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            hasLayer(target) &&
            allowsRestrictions(battle, source)(target) &&
            (!operatorsOnly ||
                (hasProfession(target) &&
                    target.definition.profession.base !== "TOKEN" &&
                    target.definition.profession.base !== "TRAP")),
        { intervalTicks: interval, firstDelayTicks: interval },
    );
}

interface Band {
    readonly next: number;
    readonly level: number;
    readonly protection: Ref<effects.Effect> | null;
}

function controller(p: Shelter, scale: number): effects.Definition<Band, Target> {
    function refresh(battle: State, self: effects.Effect<Band, Target>) {
        const ratio = hpRatio(self.ref.host.get(battle)!);
        const level = Math.floor((1 - Math.max(p.floor, ratio)) / p.interval + 1e-9);
        const next = battle.tick + interval;
        const key = ref(self);
        if (level === self.state.level) {
            return effects.setState(battle, key, { ...self.state, next });
        }
        if (self.state.protection) {
            battle = effects.remove(battle, self.state.protection);
        }
        if (key.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const child = effects.install(
            battle,
            self.ref.host,
            shelter(p.base * scale * (1 + level * p.step)),
            { ...permanent, source: self.source, scopes: [key] },
        );

        return key.get(child.state)?.lifecycle === "ACTIVE"
            ? effects.setState(child.state, key, { level, next, protection: child.value })
            : child.state;
    }

    return {
        id: "silence-the-paradigmatic/band",
        group: null,
        initialize: () => ({ next: 0, level: -1, protection: null }),
        onEnable: refresh,
        onTick: (battle, self) => (battle.tick >= self.state.next ? refresh(battle, self) : battle),
        onDisable(battle, self) {
            battle = effects.setState(battle, ref(self), { next: 0, level: -1, protection: null });

            return self.state.protection ? effects.remove(battle, self.state.protection) : battle;
        },
    };
}

const id = "silence-the-paradigmatic/sanctuary";

export function sanctuary(battle: State, host: Ref<Host>, p: Shelter, scale: number) {
    const prior = effects
        .forHost(battle, host)
        .find((e) => e.definition.id === id && e.lifecycle !== "ENDING");
    if (prior) {
        battle = effects.remove(battle, ref(prior));
    }

    return host.get(battle)?.lifecycle === "ACTIVE"
        ? effects.install(battle, host, friendlyAura(id, controller(p, scale), false), {
              ...permanent,
              source: host,
              scopes: [],
          }).state
        : battle;
}
