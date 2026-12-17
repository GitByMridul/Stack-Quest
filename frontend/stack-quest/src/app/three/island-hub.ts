import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input, output, signal } from '@angular/core';
import * as THREE from 'three';
import { Island } from '../content/model';
import { Settings } from '../core/settings';
import { SceneKit, makeGlowRing, makeIsland, makeMage, makePortal, masteryColor } from './scene-kit';

export interface PortalView { key: string; label: string; locked: boolean; cleared: boolean; due: number }

/** One island: portals per level + boss gate. Click a portal; the Dev-Mage walks there, then the level opens. */
@Component({
  selector: 'sq-island-hub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="canvas" (click)="click($event)" (pointermove)="hover($event)" aria-hidden="true"></div>
    @if (hovered(); as h) { <div class="tip">{{ h }}</div> }
  `,
  styles: `
    :host { position: relative; display: block; min-height: 380px; }
    .canvas { position: absolute; inset: 0; cursor: pointer; }
    .tip { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); background: #ffffffe6; color: #221c4a; box-shadow: 0 2px 10px #221c4a26; padding: 6px 12px; border-radius: 8px; pointer-events: none; font-weight: 600; }
  `,
})
export class IslandHub {
  readonly island = input.required<Island>();
  readonly portals = input.required<PortalView[]>();
  readonly readiness = input(0);
  readonly enter = output<string>();
  readonly hovered = signal<string | null>(null);
  private kit?: SceneKit;
  private mage?: THREE.Group;
  private walking = false;
  private readonly settings = inject(Settings);
  private readonly el = inject(ElementRef<HTMLElement>);

  constructor() {
    afterNextRender(() => this.build());
    inject(DestroyRef).onDestroy(() => this.kit?.dispose());
    effect(() => { this.portals(); if (this.kit) this.build(); });
  }

  private build() {
    this.kit?.dispose();
    const isl = this.island();
    const kit = (this.kit = new SceneKit(this.el.nativeElement.querySelector('.canvas')!, 45));
    const ground = makeIsland(isl.color, isl.accent, 6, isl.num * 7);
    ground.add(makeGlowRing(6.2, masteryColor(this.readiness() / 100)));
    kit.scene.add(ground);
    const ps = this.portals();
    ps.forEach((p, i) => {
      const boss = p.key === 'boss';
      const portal = makePortal(boss ? 0xff3355 : isl.accent, p.locked, boss);
      portal.scale.setScalar(1.5);
      // levels on a front arc (left -> right), boss gate at the back; arches face the camera (+z) unrotated
      const a = Math.PI * (0.9 - (0.8 * i) / Math.max(1, ps.length - 2));
      if (boss) portal.position.set(0, 0.25, -4.3);
      else portal.position.set(Math.cos(a) * 4.4, 0.25, Math.sin(a) * 2.6 - 0.4);
      if (p.cleared) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), new THREE.MeshStandardMaterial({ color: 0xffd34d, emissive: 0xffd34d, emissiveIntensity: 1.5 }));
        gem.position.y = boss ? 2 : 1.4;
        portal.add(gem);
      }
      if (p.due) {
        const wisp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x9fe8ff, emissiveIntensity: 2 }));
        wisp.position.set(0.5, 1.2, 0);
        wisp.name = 'wisp';
        portal.add(wisp);
      }
      portal.userData['id'] = p.key;
      portal.userData['label'] = `${p.label}${p.locked ? ' · locked' : p.cleared ? ' · cleared' : ''}${p.due ? ` · ${p.due} due` : ''}`;
      portal.userData['locked'] = p.locked;
      kit.scene.add(portal);
      kit.clickables.push(portal);
    });
    this.mage = makeMage();
    this.mage.position.set(0, 0.25, 0);
    kit.scene.add(this.mage);
    kit.camera.position.set(0, 8.5, 12.5);
    kit.camera.lookAt(0, 0, -0.8);
    const still = this.settings.reducedMotion();
    kit.onTick((t) => {
      if (still) return;
      const orb = this.mage?.getObjectByName('orb');
      if (orb) orb.position.y = 0.75 + Math.sin(t * 3) * 0.06;
      kit.scene.traverse((o) => { if (o.name === 'wisp') o.position.y = 1.2 + Math.sin(t * 2 + o.id) * 0.15; });
    });
  }

  click(ev: MouseEvent) {
    const o = this.kit?.pick(ev);
    if (!o || this.walking || !this.mage) return;
    if (o.userData['locked']) { this.hovered.set(`${o.userData['label']}: clear earlier levels first`); return; }
    const key: string = o.userData['id'];
    const from = this.mage.position.clone();
    const to = o.position.clone().multiplyScalar(0.8).setY(0.25);
    this.mage.lookAt(to.x, 0.25, to.z);
    if (this.settings.reducedMotion()) { this.enter.emit(key); return; }
    this.walking = true;
    this.kit!.tween(700, (k) => this.mage!.position.lerpVectors(from, to, k), () => { this.walking = false; this.enter.emit(key); });
  }

  hover(ev: PointerEvent) {
    const o = this.kit?.pick(ev);
    this.hovered.set(o ? o.userData['label'] : null);
  }
}
