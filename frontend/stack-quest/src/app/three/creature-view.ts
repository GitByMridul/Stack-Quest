import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input } from '@angular/core';
import * as THREE from 'three';
import { Settings } from '../core/settings';
import { CreatureKind, SceneKit, makeCreature, makeMage } from './scene-kit';

export type CreatureState = 'idle' | 'crit' | 'hit' | 'shield' | 'defeat';

/** Encounter stage: the Dev-Mage vs one creature. Only renders state; all logic lives in engine/run.ts. */
@Component({
  selector: 'sq-creature-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="canvas" aria-hidden="true"></div>`,
  styles: `:host { display: block; position: relative; height: 220px; } .canvas { position: absolute; inset: 0; }`,
})
export class CreatureView {
  readonly kind = input.required<CreatureKind>();
  readonly state = input<CreatureState>('idle');
  readonly combo = input(0);
  private kit?: SceneKit;
  private creature?: THREE.Group;
  private shield?: THREE.Mesh;
  private flashUntil = 0;
  private readonly settings = inject(Settings);
  private readonly el = inject(ElementRef<HTMLElement>);

  constructor() {
    afterNextRender(() => {
      const kit = (this.kit = new SceneKit(this.el.nativeElement.querySelector('.canvas')!, 40));
      const mage = makeMage();
      mage.position.set(-2.2, -0.9, 0);
      mage.rotation.y = Math.PI / 2;
      kit.scene.add(mage);
      kit.camera.position.set(0, 0.6, 6);
      kit.camera.lookAt(0, 0, 0);
      this.spawn(this.kind());
      kit.onTick((t, dt) => this.animate(t, dt));
    });
    inject(DestroyRef).onDestroy(() => this.kit?.dispose());
    effect(() => { const k = this.kind(); if (this.kit) this.spawn(k); });
    effect(() => { const s = this.state(); if (this.kit) this.react(s); });
  }

  private spawn(kind: CreatureKind) {
    if (this.creature) this.kit!.scene.remove(this.creature);
    this.creature = makeCreature(kind);
    this.creature.position.set(1.6, 0, 0);
    if (kind === 'boss') this.creature.scale.setScalar(1.2);
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshStandardMaterial({ color: 0x66aaff, emissive: 0x3366ff, emissiveIntensity: 0.6, transparent: true, opacity: 0, wireframe: true }));
    this.creature.add(this.shield);
    this.kit!.scene.add(this.creature);
  }

  private react(s: CreatureState) {
    if (!this.creature) return;
    const c = this.creature;
    (this.shield!.material as THREE.MeshStandardMaterial).opacity = s === 'shield' ? 0.6 : 0;
    if (s === 'idle') { c.scale.setScalar(this.kind() === 'boss' ? 1.2 : 1); c.rotation.set(0, 0, 0); return; }
    if (s === 'shield') return;
    this.castSpell(s === 'crit');
    this.flashUntil = performance.now() + 350;
  }

  /** Spell bolt from the mage's orb; colour shifts with the combo meter (cosmetic only). */
  private castSpell(crit: boolean) {
    const kit = this.kit!;
    const hue = (0.52 + Math.min(this.combo(), 10) * 0.05) % 1;
    const color = new THREE.Color().setHSL(hue, 1, 0.6);
    const bolt = new THREE.Mesh(new THREE.IcosahedronGeometry(crit ? 0.22 : 0.14, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3 }));
    const from = new THREE.Vector3(-1.85, -0.15, 0), to = this.creature!.position.clone();
    kit.scene.add(bolt);
    if (this.settings.reducedMotion()) { kit.scene.remove(bolt); return; }
    kit.tween(260, (k) => bolt.position.lerpVectors(from, to, k), () => { kit.scene.remove(bolt); bolt.geometry.dispose(); });
  }

  private animate(t: number, dt: number) {
    const c = this.creature;
    if (!c) return;
    const s = this.state();
    const still = this.settings.reducedMotion();
    if (s === 'defeat' || s === 'crit' || s === 'hit') {
      if (performance.now() > this.flashUntil) {
        c.scale.multiplyScalar(Math.max(0, 1 - dt * 3));
        if (!still) c.rotation.y += dt * 8;
      } else if (!still) c.position.x = 1.6 + Math.sin(t * 80) * 0.05;
      return;
    }
    if (still) return;
    c.position.y = Math.sin(t * 2) * 0.12;
    c.rotation.y = Math.sin(t * 0.7) * 0.4;
    c.children.forEach((o) => { if (o.name.startsWith('seg')) o.position.x = Math.sin(t * 3 + Number(o.name.slice(3))) * 0.4; });
  }
}
