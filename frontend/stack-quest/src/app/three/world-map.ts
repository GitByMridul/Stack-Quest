import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, output, signal, DestroyRef, effect } from '@angular/core';
import * as THREE from 'three';
import { Island } from '../content/model';
import { Settings } from '../core/settings';
import { SceneKit, makeGlowRing, makeIsland, masteryColor } from './scene-kit';

export interface IslandView { island: Island; unlocked: boolean; readiness: number }

/** The Citadel: every island floats in a ring; glow = Mastery Map (FSRS retrievability, red -> gold). */
@Component({
  selector: 'sq-world-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="canvas" (click)="click($event)" (pointermove)="hover($event)" aria-hidden="true"></div>
    @if (hovered(); as h) { <div class="tip">{{ h }}</div> }
  `,
  styles: `
    :host { position: relative; display: block; min-height: 420px; }
    .canvas { position: absolute; inset: 0; cursor: pointer; }
    .tip { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); background: #ffffffe6; color: #221c4a; box-shadow: 0 2px 10px #221c4a26; padding: 6px 12px; border-radius: 8px; pointer-events: none; font-weight: 600; }
  `,
})
export class WorldMap {
  readonly islands = input.required<IslandView[]>();
  readonly select = output<string>();
  readonly hovered = signal<string | null>(null);
  private kit?: SceneKit;
  private readonly settings = inject(Settings);
  private readonly el = inject(ElementRef<HTMLElement>);

  constructor() {
    afterNextRender(() => this.build());
    inject(DestroyRef).onDestroy(() => this.kit?.dispose());
    effect(() => { this.islands(); if (this.kit) this.build(); });
  }

  private build() {
    this.kit?.dispose();
    const kit = (this.kit = new SceneKit(this.el.nativeElement.querySelector('.canvas')!, 45));
    kit.scene.fog = new THREE.Fog(0xcfe6ff, 30, 70);
    const views = this.islands();
    const ring = views.filter((v) => v.island.id !== 'final-panel');
    ring.forEach((v, i) => {
      const a = (i / ring.length) * Math.PI * 2;
      const g = makeIsland(v.unlocked ? v.island.color : 0xb9b3d6, v.unlocked ? v.island.accent : 0xd6d1ec, 2.1, i + 3);
      g.position.set(Math.cos(a) * 11, Math.sin(i * 1.7) * 0.8, Math.sin(a) * 11);
      g.add(makeGlowRing(2.3, v.unlocked ? masteryColor(v.readiness / 100) : new THREE.Color(0xc9c3e6)));
      g.userData['id'] = v.island.id;
      g.userData['label'] = `${v.island.num}. ${v.island.name}${v.unlocked ? ` · readiness ${v.readiness}` : ' · locked'}`;
      kit.scene.add(g);
      kit.clickables.push(g);
    });
    const final = views.find((v) => v.island.id === 'final-panel');
    if (final) {
      const g = makeIsland(final.unlocked ? final.island.color : 0xb9b3d6, final.island.accent, 3, 99);
      g.position.y = 4;
      const throne = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0xd4af37, flatShading: true, emissive: 0x6b5200 }));
      throne.position.y = 1.3;
      g.add(throne);
      g.userData['id'] = final.island.id;
      g.userData['label'] = `★ ${final.island.name}${final.unlocked ? '' : ' · locked (beat every boss at B+)'}`;
      kit.scene.add(g);
      kit.clickables.push(g);
    }
    kit.camera.position.set(0, 16, 28);
    kit.camera.lookAt(0, 0, 0);
    const still = this.settings.reducedMotion();
    kit.onTick((t) => {
      if (still) return;
      kit.clickables.forEach((o, i) => (o.position.y = (o.userData['id'] === 'final-panel' ? 4 : Math.sin(i * 1.7) * 0.8) + Math.sin(t + i) * 0.15));
      kit.camera.position.x = Math.sin(t * 0.05) * 28;
      kit.camera.position.z = Math.cos(t * 0.05) * 28;
      kit.camera.lookAt(0, 0, 0);
    });
  }

  click(ev: MouseEvent) {
    const o = this.kit?.pick(ev);
    if (o) this.select.emit(o.userData['id']);
  }

  hover(ev: PointerEvent) {
    const o = this.kit?.pick(ev);
    this.hovered.set(o ? o.userData['label'] : null);
  }
}
