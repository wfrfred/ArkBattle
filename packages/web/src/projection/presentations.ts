import {
    isContentEvent,
    type State as BattleState,
    type ContentEvent,
    type ContentEventKey,
} from "arkbattle/core/battle/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import type { Unit } from "arkbattle/core/unit/index.js";
import type { ActionStart } from "arkbattle/content/common/actions/event.js";
import type { GiantBossHud, UnitVisualKind, WorldCoord } from "../scene/index.js";
import type { FlagStatusKind } from "./battle.js";
import { loaders as devices } from "./content/devices.js";
import { loaders as enemies } from "./content/enemies/index.js";
import { loaders as operators } from "./content/operators/index.js";

export interface PresentationOutput {
    transition(host: Ref<Unit>, mode: string): void;
    effect(host: Ref<Unit>, position: WorldCoord, effect: string): void;
}

export interface ContentPresentation {
    readonly modules?: ReadonlyMap<string, PresentationModule>;
    readonly linkedProjectiles?: ReadonlySet<string>;
    readonly bodyEffects?: ReadonlyMap<string, string>;
    readonly effectFlags?: ReadonlyMap<string, FlagStatusKind>;
    readonly alwaysShowHp?: ReadonlySet<string>;
    readonly spAsAmmo?: ReadonlySet<string>;
    readonly loopEffects?: (battle: BattleState, unit: Unit) => readonly string[];
    dispatch?(event: ContentEvent, output: PresentationOutput, battle: BattleState): void;
}

type Register = <P extends object>(
    key: ContentEventKey<P>,
    handle: (payload: Readonly<P>, output: PresentationOutput, battle: BattleState) => void,
) => void;

export interface PresentationModule extends Pick<
    ContentPresentation,
    "effectFlags" | "loopEffects"
> {
    readonly visualKind?: UnitVisualKind;
    readonly linkedProjectiles?: readonly string[];
    readonly bodyEffect?: (battle: BattleState, unit: Unit) => string;
    readonly giantBossHud?: GiantBossHud & { readonly delaySeconds: number };
    readonly mode?: (battle: BattleState, unit: Unit) => string | null;
    readonly actionMode?: (start: ActionStart) => string | null | undefined;
    readonly register?: (on: Register) => void;
    readonly skillEndsAtTick?: (battle: BattleState, unit: Unit) => number | null | undefined;
    readonly endOnRelease?: (start: ActionStart) => boolean;
}

const loaders = new Map([...operators, ...enemies, ...devices]);

export async function loadPresentation(ids: Iterable<string>): Promise<ContentPresentation> {
    const modules = new Map<string, PresentationModule>();
    const requests = new Map<() => Promise<PresentationModule>, string[]>();
    for (const id of new Set(ids)) {
        const load = loaders.get(id);
        if (!load) {
            continue;
        }
        const selected = requests.get(load);
        if (selected) {
            selected.push(id);
        } else {
            requests.set(load, [id]);
        }
    }

    const loaded = await Promise.all(
        Array.from(requests, async ([load, definitions]) => {
            try {
                return { module: await load(), definitions };
            } catch (cause) {
                throw new Error(`Failed to load presentation for ${definitions.join(", ")}`, {
                    cause,
                });
            }
        }),
    );

    for (const { module, definitions } of loaded) {
        for (const id of definitions) {
            modules.set(id, module);
        }
    }

    const effectFlags = new Map<string, FlagStatusKind>();
    const linkedProjectiles = new Set<string>();
    const handlers = new Map<ContentEvent["key"], NonNullable<ContentPresentation["dispatch"]>[]>();
    const on: Register = (key, handle) => {
        let group = handlers.get(key);
        if (!group) {
            group = [];
            handlers.set(key, group);
        }
        group.push((event, output, battle) => {
            if (isContentEvent(event, key)) {
                handle(event.payload, output, battle);
            }
        });
    };
    for (const module of new Set(modules.values())) {
        for (const id of module.linkedProjectiles ?? []) {
            linkedProjectiles.add(id);
        }
        for (const [id, flag] of module.effectFlags ?? []) {
            effectFlags.set(id, flag);
        }
        module.register?.(on);
    }

    return {
        modules,
        linkedProjectiles,
        effectFlags,
        loopEffects: (battle, unit) =>
            modules.get(unit.definition.id)?.loopEffects?.(battle, unit) ?? [],
        dispatch(event, output, battle) {
            for (const handle of handlers.get(event.key) ?? []) {
                handle(event, output, battle);
            }
        },
    };
}
