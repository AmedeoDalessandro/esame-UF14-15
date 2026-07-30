import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Button } from 'primeng/button';
import { TabellaDimessi } from '../../pattern/tabella-dimessi/tabella-dimessi';
import { DimessiManager } from '../../core/Dimessi/dimessi-manager';

@Component({
  selector: 'his-monitor-dimessi',
  imports: [Button, TabellaDimessi],
  templateUrl: './monitor-dimessi.html',
  styleUrl: './monitor-dimessi.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonitorDimessi {
  readonly dimessiManager = inject(DimessiManager);

  constructor() {
    this.dimessiManager.fetchDimessi();
  }
}
