import type { JsonObject } from "arkbattle/data/json.js";
import type { Tables } from "arkbattle/data/tables.js";

export interface SandboxData {
    readonly version: string;
    readonly maps: readonly SandboxMap[];
    readonly templates: readonly Template[];
    readonly groups: readonly EnemyGroup[];
    readonly enemies: readonly EnemyOption[];
    readonly database: ReadonlyMap<string, JsonObject>;
    readonly tables: Pick<Tables, "characters" | "skills">;
    readonly power: Readonly<Record<string, number>>;
    readonly factors: Readonly<Record<string, number>>;
}

export interface SandboxMap {
    readonly stageId: string;
    readonly id: string;
    readonly label: string;
    readonly weight: number;
    readonly notes: readonly string[];
    readonly mapData: JsonObject;
    readonly predefines: JsonObject;
}

export interface Template {
    readonly id: string;
    readonly round: number;
    readonly routes: readonly JsonObject[];
    readonly actions: readonly TemplateAction[];
}

export interface TemplateAction {
    readonly enemyId: string;
    readonly slot: "normal" | "elite" | "special" | null;
    readonly routeIndex: number;
    readonly count: number;
    readonly interval: number;
    readonly time: number;
}

export interface EnemyGroup {
    readonly id: string;
    readonly label: string;
    readonly weight: number;
    readonly firstHalf: boolean;
    readonly normal: readonly string[];
    readonly elite: readonly string[];
    readonly fly: boolean;
}

export interface EnemyOption {
    readonly id: string;
    readonly label: string;
    readonly levels: readonly number[];
    readonly fly: boolean;
}
