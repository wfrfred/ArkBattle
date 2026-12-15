import * as THREE from "three";
import type { WorldCoord } from "../scene/index.js";
import { threeToWorld, worldToThree } from "./space.js";

/**
 * Oblique tactical camera: owns frustum framing, screen ray construction,
 * and 3D-to-screen projection. Coordinate transforms live in space.ts.
 */
export class BoardCamera {
    readonly camera: THREE.PerspectiveCamera;
    private readonly target = new THREE.Vector3();
    private readonly raycaster = new THREE.Raycaster();

    constructor() {
        this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
    }

    fitMap(rows: number, columns: number, viewportWidth: number, viewportHeight: number): void {
        const aspect = Math.max(0.5, viewportWidth / Math.max(1, viewportHeight));
        this.camera.aspect = aspect;

        const centerX = (columns - 1) / 2;
        const centerZ = -((rows - 1) / 2);

        // Slight south bias leaves breathing room above the bottom deck bar.
        this.target.set(centerX, 0.1, centerZ + 0.52);

        const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
        const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

        // Stronghold's battle optics: 30° from vertical, or 60° above horizontal.
        const pitchRad = THREE.MathUtils.degToRad(60);
        const spanX = columns + 1.5;
        const spanZ = rows + 2.6;

        const distForWidth = spanX / 2 / Math.tan(hFovRad / 2);
        const distForHeight = (spanZ * Math.sin(pitchRad)) / 2 / Math.tan(vFovRad / 2);
        const distance = Math.max(distForWidth, distForHeight) * 1.1;

        const offsetY = distance * Math.sin(pitchRad);
        const offsetZ = distance * Math.cos(pitchRad);

        this.camera.position.set(this.target.x, this.target.y + offsetY, this.target.z + offsetZ);
        this.camera.lookAt(this.target);
        this.camera.updateProjectionMatrix();
        this.camera.updateMatrixWorld();
    }

    rayFromClient(clientX: number, clientY: number, rect: DOMRect): THREE.Raycaster {
        const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ndcY = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
        this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

        return this.raycaster;
    }

    raycastPlane(raycaster: THREE.Raycaster, planeY = 0): WorldCoord | null {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(plane, hit) === null) {
            return null;
        }

        return threeToWorld(hit);
    }

    worldToScreen(
        world: WorldCoord,
        y: number,
        viewportWidth: number,
        viewportHeight: number,
    ): { readonly x: number; readonly y: number; readonly visible: boolean } {
        return this.projectWorldPoint(worldToThree(world, y), viewportWidth, viewportHeight);
    }

    projectWorldPoint(
        point: THREE.Vector3,
        viewportWidth: number,
        viewportHeight: number,
    ): { readonly x: number; readonly y: number; readonly visible: boolean } {
        const projected = point.clone().project(this.camera);
        const visible = projected.z >= -1 && projected.z <= 1;

        return {
            x: (projected.x * 0.5 + 0.5) * viewportWidth,
            y: (-projected.y * 0.5 + 0.5) * viewportHeight,
            visible,
        };
    }

    /** CSS pixels per world unit in the camera-facing plane at this anchor's depth. */
    screenScale(
        point: THREE.Vector3,
        viewportWidth: number,
        viewportHeight: number,
    ): { readonly x: number; readonly y: number } {
        const depth = -point.clone().applyMatrix4(this.camera.matrixWorldInverse).z;
        if (depth <= 0) {
            return { x: 0, y: 0 };
        }

        const projection = this.camera.projectionMatrix.elements;
        return {
            x: (viewportWidth * projection[0]) / (2 * depth),
            y: (viewportHeight * projection[5]) / (2 * depth),
        };
    }
}
