import * as THREE from "three";
import type { BoardInteractionHandlers, BoardScene, WorldCoord } from "../scene/index.js";
import { BoardCamera } from "./camera.js";
import { ProceduralBoardSurface, type BoardSurface } from "./board-mesh.js";
import { HudLayer } from "./hud-layer.js";
import { OverlayRenderer } from "./overlay-mesh.js";
import { PointerController } from "./pointer.js";
import { ProjectileLayout, type ProjectilePose } from "./projectiles.js";
import { worldToThree } from "./space.js";
import { TacticalUnitRenderer, type UnitMounts, type UnitRenderer } from "./unit-renderer.js";

type Renderable = THREE.Object3D & { material: THREE.Material | THREE.Material[] };

function hasMaterial(object: THREE.Object3D): object is Renderable {
    return "material" in object;
}

export interface EffectRenderer {
    readonly hasGround: boolean;
    /** Unit keys whose body effects were drawn by the most recent sync. */
    readonly drawnBodies?: ReadonlySet<string>;
    /** Return projectile keys that suppress fallback meshes, including during delays and trail startup. */
    sync(
        scene: BoardScene,
        shots: readonly ProjectilePose[],
        surfaceHeightAt: (world: WorldCoord) => number,
        camera: THREE.Camera,
        mounts?: UnitMounts,
    ): ReadonlySet<string>;
    draw(renderer: THREE.WebGLRenderer, layer: "ground" | "over"): void;
    dispose(): void;
}

export interface BoardStageOptions {
    readonly container: HTMLElement;
    readonly handlers?: BoardInteractionHandlers;
    readonly surface?: BoardSurface;
    readonly unitRenderer?: UnitRenderer;
    readonly effectRenderer?: EffectRenderer;
}

/**
 * Controlled, reusable 3D battlefield stage.
 * Owns Three.js rendering, camera framing, pluggable board/unit renderers,
 * projected HUD bars/floats, and pure geometric pointer gestures.
 * Holds zero battle rules, zero mode state, and zero ArkBattle engine imports.
 */
export class BoardStage {
    private readonly container: HTMLElement;
    private readonly root: HTMLDivElement;
    private readonly renderer: THREE.WebGLRenderer;
    private readonly threeScene: THREE.Scene;
    private readonly shadowOnly = new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
    });
    private readonly hidden = new THREE.MeshBasicMaterial({ visible: false });
    private readonly camera: BoardCamera;
    private readonly surface: BoardSurface;
    private readonly unitRenderer: UnitRenderer;
    private readonly effects: EffectRenderer | undefined;
    private readonly overlays: OverlayRenderer;
    private readonly projectiles = new ProjectileLayout();
    private readonly hudLayer: HudLayer;
    private readonly pointer: PointerController;
    private readonly resizeObserver: ResizeObserver;

    private width = 1;
    private height = 1;
    private lastMapRows = 0;
    private lastMapCols = 0;
    private lastFraming: BoardSurface["framing"];
    private revision?: number;
    private timeSeconds = 0;

    constructor(options: BoardStageOptions) {
        this.container = options.container;
        this.root = document.createElement("div");
        this.root.className = "ark-board-stage";
        this.root.style.position = "relative";
        this.root.style.width = "100%";
        this.root.style.height = "100%";
        this.root.style.overflow = "hidden";
        this.root.style.touchAction = "none";
        this.container.append(this.root);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;
        this.renderer.domElement.style.display = "block";
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        this.root.append(this.renderer.domElement);

        this.threeScene = new THREE.Scene();
        this.renderer.setClearColor(0x0b1019);
        this.threeScene.fog = new THREE.FogExp2(0x0b1019, 0.018);

        this.camera = new BoardCamera();
        this.surface = options.surface ?? new ProceduralBoardSurface();
        this.unitRenderer = options.unitRenderer ?? new TacticalUnitRenderer();
        this.overlays = new OverlayRenderer();
        this.threeScene.add(this.surface.group, this.unitRenderer.group, this.overlays.group);
        this.effects = options.effectRenderer;

        this.setupLighting();

        this.hudLayer = new HudLayer(this.root);
        this.pointer = new PointerController(
            this.renderer.domElement,
            this.camera,
            this.surface,
            this.unitRenderer,
            options.handlers ?? {},
        );

        this.resizeObserver = new ResizeObserver(() => {
            this.updateViewport();
        });
        this.resizeObserver.observe(this.root);
        this.updateViewport();
    }

    setHandlers(handlers: BoardInteractionHandlers): void {
        this.pointer.setHandlers(handlers);
    }

    beginExternalDrag(clientX: number, clientY: number, pointerId?: number): void {
        this.pointer.beginExternalDrag(clientX, clientY, pointerId);
    }

    cancelInteraction(): void {
        this.pointer.cancel();
    }

    projectWorldToScreen(
        world: WorldCoord,
        yOffset = 0.6,
    ): { readonly x: number; readonly y: number; readonly visible: boolean } {
        const y = this.surface.surfaceHeightAt(world) + yOffset;

        return this.camera.worldToScreen(world, y, this.width, this.height);
    }

    render(scene: BoardScene): void {
        const previousTime =
            scene.revision === this.revision ? this.timeSeconds : scene.timeSeconds;
        this.revision = scene.revision;
        this.timeSeconds = Math.max(scene.timeSeconds, previousTime);
        const dtSeconds = this.timeSeconds - previousTime;
        this.pointer.setScene(scene);
        this.pointer.panDuringDrag();

        const framingChanged = this.surface.framing !== this.lastFraming;
        if (
            scene.map.rows !== this.lastMapRows ||
            scene.map.columns !== this.lastMapCols ||
            framingChanged
        ) {
            this.lastMapRows = scene.map.rows;
            this.lastMapCols = scene.map.columns;
            this.lastFraming = this.surface.framing;
            this.camera.fitMap(
                scene.map.rows,
                scene.map.columns,
                this.width,
                this.height,
                this.lastFraming,
            );
        }

        this.surface.sync(scene.map);
        if (framingChanged) {
            this.pointer.refreshDrag();
        }
        const surfaceHeightAt = (world: WorldCoord) => this.surface.surfaceHeightAt(world);
        const camera = this.camera.camera;
        this.unitRenderer.sync(scene.units, surfaceHeightAt, dtSeconds, camera, scene);
        const shots = this.projectiles.place(scene, surfaceHeightAt, camera, this.unitRenderer);
        const claimed = this.effects?.sync(
            scene,
            shots,
            surfaceHeightAt,
            camera,
            this.unitRenderer,
        );
        this.effects?.drawnBodies?.forEach((key) => this.unitRenderer.hideBodyMarker?.(key));
        this.overlays.sync(
            scene.overlay,
            scene.units,
            claimed?.size
                ? shots.filter((shot) => shot.linkOrigin || !claimed.has(shot.key))
                : shots,
            (tile) => this.surface.tileTopHeight(tile),
            surfaceHeightAt,
            dtSeconds,
        );

        this.draw(camera);

        this.hudLayer.sync(
            scene.units,
            scene.floatingEvents,
            this.camera,
            surfaceHeightAt,
            this.width,
            this.height,
            scene.overlay.debugUnits
                ? (unit, baseY) =>
                      this.unitRenderer.headAnchor?.(unit, camera) ??
                      worldToThree(unit.position, baseY + this.unitRenderer.headHeightOffset(unit))
                : undefined,
        );
    }

    private drawSurface(camera: THREE.Camera): void {
        // Three builds the shadow map from the visible scene in the first pass.
        const materials = new Map<Renderable, Renderable["material"]>();
        const overlays = this.overlays.group;
        const showOverlays = overlays.visible;
        try {
            overlays.visible = false;
            this.unitRenderer.group.traverseVisible((object) => {
                if (hasMaterial(object)) {
                    materials.set(object, object.material);
                    object.material = object.castShadow ? this.shadowOnly : this.hidden;
                }
            });
            this.renderer.render(this.threeScene, camera);
        } finally {
            overlays.visible = showOverlays;
            for (const [object, material] of materials) {
                object.material = material;
            }
        }
    }

    private draw(camera: THREE.Camera): void {
        const { renderer, threeScene, effects } = this;
        if (effects?.hasGround) {
            this.drawSurface(camera);
            effects.draw(renderer, "ground");
            const board = this.surface.group;
            const showBoard = board.visible;
            try {
                board.visible = false;
                renderer.shadowMap.autoUpdate = false;
                renderer.autoClear = false;
                renderer.render(threeScene, camera);
            } finally {
                board.visible = showBoard;
                renderer.shadowMap.autoUpdate = true;
                renderer.autoClear = true;
            }
        } else {
            renderer.render(threeScene, camera);
        }
        effects?.draw(renderer, "over");
    }

    dispose(): void {
        this.resizeObserver.disconnect();
        this.pointer.dispose();
        this.hudLayer.dispose();
        this.effects?.dispose();
        this.shadowOnly.dispose();
        this.hidden.dispose();
        this.overlays.dispose();
        this.unitRenderer.dispose();
        this.surface.dispose();
        this.renderer.dispose();
        this.renderer.domElement.remove();
        this.root.remove();
    }

    private setupLighting(): void {
        const hemi = new THREE.HemisphereLight(0xbcd4f5, 0x161c28, 0.9);
        this.threeScene.add(hemi);

        const key = new THREE.DirectionalLight(0xfff4e6, 1.35);
        key.position.set(8, 16, 10);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 45;
        key.shadow.camera.left = -14;
        key.shadow.camera.right = 14;
        key.shadow.camera.top = 14;
        key.shadow.camera.bottom = -14;
        key.shadow.bias = -0.0005;
        this.threeScene.add(key);

        const rim = new THREE.DirectionalLight(0x38bdf8, 0.45);
        rim.position.set(-10, 8, -8);
        this.threeScene.add(rim);
    }

    private updateViewport(): void {
        const rect = this.root.getBoundingClientRect();
        this.width = Math.max(1, Math.floor(rect.width));
        this.height = Math.max(1, Math.floor(rect.height));
        this.renderer.setSize(this.width, this.height, false);

        if (this.lastMapRows > 0 && this.lastMapCols > 0) {
            this.camera.fitMap(
                this.lastMapRows,
                this.lastMapCols,
                this.width,
                this.height,
                this.lastFraming,
            );
            this.pointer.refreshDrag();
        }
    }
}
