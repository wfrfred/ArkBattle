import type { State } from "../../../../../core/battle/index.js";
import { at } from "../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { Operator } from "../../../common/unit.js";
import { contacts, type Contacts } from "./contact.js";
import type { Parameters, S2, S3 } from "./parameters.js";
import { spawn } from "./summons/unit.js";
import { fall, forward, region, spread, type Snow } from "./tiles.js";

interface Wind {
    readonly front: ReadonlySet<string> | null;
    readonly remaining: number;
    readonly next: number;
}

interface Field {
    readonly contacts: Contacts;
    readonly cells: Snow;
    readonly next: number;
    readonly mode: S2 | S3 | null;
    readonly wind: Wind | null;
}

export type FieldRef = Ref<effects.Effect<Field, Operator>>;

const step = TICKS_PER_SECOND / 4;

function snowfall(battle: State, field: FieldRef, max: number) {
    const source = field.host.get(battle)!;
    const { mode, cells } = field.get(battle)!.state;
    if (mode?.type === "S2") {
        const expanded = spread(battle, source, cells, region(battle, source), max, mode.limit);
        battle = effects.setState(battle, field, { ...field.get(battle)!.state, cells: expanded });

        for (const { type, position } of battle.battlefield.map.markers) {
            const current = field.get(battle);
            if (current?.lifecycle !== "ACTIVE" || current.state.mode !== mode) {
                return battle;
            }
            if (
                type !== "END" ||
                current.state.cells.get(position.toString())?.layers !== max ||
                at(battle.battlefield, position)?.occupant
            ) {
                continue;
            }

            const next = new Map(current.state.cells);
            next.delete(position.toString());
            battle = effects.setState(battle, field, { ...current.state, cells: next });
            battle = spawn(battle, field.host, position, mode.token);
        }
    }

    const current = field.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const area = region(battle, field.host.get(battle)!);

    return effects.setState(battle, field, {
        ...current.state,
        cells: fall(current.state.cells, area, max),
    });
}

export function createSnow(talent: Parameters["snow"]) {
    const definition: effects.Definition<Field, Operator> = {
        id: "pramanix-the-prerita/snow",
        group: null,
        initialize: (battle) => ({
            contacts: new Map(),
            cells: new Map(),
            mode: null,
            wind: null,
            next: battle.tick + talent.interval,
        }),
        onInstall(battle, self) {
            if (!talent.initial) {
                return battle;
            }

            const area = region(battle, self.ref.host.get(battle)!);

            return effects.setState(battle, ref(self), {
                ...self.state,
                cells: fall(self.state.cells, area, talent.max),
            });
        },
        onTick(battle, self) {
            const field = ref(self);
            const { wind, next, mode } = self.state;
            if (wind && battle.tick >= wind.next) {
                const moved = forward(
                    battle,
                    field.host.get(battle)!,
                    self.state.cells,
                    wind.front ?? new Set(self.state.cells.keys()),
                );
                battle = effects.setState(battle, field, {
                    ...self.state,
                    cells: moved.cells,
                    wind:
                        wind.remaining > 1
                            ? {
                                  front: moved.front,
                                  remaining: wind.remaining - 1,
                                  next: wind.next + step,
                              }
                            : null,
                });
            }
            if (battle.tick >= next) {
                const interval = mode?.type === "S3" ? mode.interval : talent.interval;
                battle = effects.setState(battle, field, {
                    ...field.get(battle)!.state,
                    next: next + interval,
                });
                battle = snowfall(battle, field, talent.max);
            }

            return field.get(battle)?.lifecycle === "ACTIVE"
                ? contacts(battle, field, talent)
                : battle;
        },
    };

    function current(battle: State, host: Ref<Operator>) {
        const self = effects
            .forHost(battle, host)
            .find((e) => e.definition === definition && e.lifecycle === "ACTIVE");

        return self && effects.get(battle, ref(self), definition);
    }

    return {
        install: (battle: State, host: Ref<Operator>) =>
            effects.install(battle, host, definition, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            }).state,
        blow(battle: State, host: Ref<Operator>, steps: number) {
            const self = current(battle, host);

            return self
                ? effects.setState(battle, ref(self), {
                      ...self.state,
                      wind: { front: null, remaining: steps, next: battle.tick + step },
                  })
                : battle;
        },
        stopWind(battle: State, host: Ref<Operator>) {
            const self = current(battle, host);

            return self?.state.wind
                ? effects.setState(battle, ref(self), { ...self.state, wind: null })
                : battle;
        },
        switchMode(battle: State, host: Ref<Operator>, mode: S2 | S3 | null) {
            const self = current(battle, host);
            if (!self) {
                return battle;
            }

            let next = self.state.next;
            if (mode?.type === "S3") {
                next = battle.tick + mode.interval;
            } else if (self.state.mode?.type === "S3") {
                next = battle.tick + talent.interval;
            }

            return effects.setState(battle, ref(self), { ...self.state, mode, next });
        },
    };
}

export type Snowfall = ReturnType<typeof createSnow>;
