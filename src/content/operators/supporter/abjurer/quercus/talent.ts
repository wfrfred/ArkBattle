import { Hooks } from "../../../../../core/hook.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    hpRatio,
    living,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { contactAura } from "../../../../common/aura.js";

type Host = Unit & Sided & Occupancy & Range;

type Recipient = Unit & Vitality;

interface ControllerState {
    readonly shelter: Ref<Effect<object, Recipient>> | null;
}

function shelterController(
    parameters: NonNullable<Parameters["shelter"]>,
): Definition<ControllerState, Recipient> {
    const protection = shelter(parameters.ratio);

    function refresh(battle: BattleState, self: Effect<ControllerState, Recipient>): BattleState {
        const reference = ref(self);
        const current = reference.get(battle);
        const target = current?.ref.host.get(battle);
        if (current?.lifecycle !== "ACTIVE" || !current.enabled || target?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const previous = current.state.shelter;
        if (hpRatio(target) < parameters.threshold) {
            if (previous === null) {
                return battle;
            }

            battle = setState(battle, reference, { shelter: null });

            return remove(battle, previous);
        }

        const attached = previous?.get(battle);
        if (attached !== undefined && attached.lifecycle !== "ENDING") {
            return battle;
        }

        const installed = install(battle, current.ref.host, protection, {
            source: current.source,
            scopes: [reference],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
        });
        battle = installed.state;

        const latest = reference.get(battle);
        if (latest?.lifecycle !== "ACTIVE" || !latest.enabled || latest.state !== current.state) {
            return installed.value === null ? battle : remove(battle, installed.value);
        }

        return setState(battle, reference, { shelter: installed.value });
    }

    return {
        id: "quercus/shelter-controller",
        group: null,
        initialize: () => ({ shelter: null }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { shelter: null });

            return self.state.shelter === null ? battle : remove(battle, self.state.shelter);
        },
    };
}

export function aura(parameters: NonNullable<Parameters["shelter"]>) {
    return contactAura(
        "quercus/shelter-aura",
        shelterController(parameters),
        (battle, source: Host) =>
            all(battle)
                .filter(side(source.side.value))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Recipient =>
            living(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            hasLayer(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

export function hooks(parameters: Parameters) {
    const talent = parameters.shelter === null ? null : aura(parameters.shelter);

    return talent === null
        ? Hooks.empty()
        : Hooks.empty().set(entered, {
              id: "quercus/talent",
              priority: 0,
              invoke(battle, host) {
                  if (!hasSide(host) || !hasOccupancy(host) || !hasRange(host)) {
                      return { state: battle, value: undefined };
                  }

                  const source = ref(host);

                  return {
                      state: install(battle, source, talent, {
                          source,
                          scopes: [],
                          enabled: true,
                          resistable: false,
                          durable: false,
                          expiration: { type: "INFINITE" },
                      }).state,
                      value: undefined,
                  };
              },
          });
}
