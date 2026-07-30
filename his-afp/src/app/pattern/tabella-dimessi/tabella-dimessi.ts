import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { DimessiManager } from '../../core/Dimessi/dimessi-manager';

@Component({
  selector: 'his-tabella-dimessi',
  imports: [DatePipe, TableModule],
  templateUrl: './tabella-dimessi.html',
  styleUrl: './tabella-dimessi.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabellaDimessi {
  readonly dimessiManager = inject(DimessiManager);
}
