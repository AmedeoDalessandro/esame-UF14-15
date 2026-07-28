import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { Tag } from 'primeng/tag';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { StaffManager } from '../../core/Staff/staff-manager';
import { StaffMember, UserRole, UserRoleLabel } from '../../core/Staff/staff.model';

@Component({
  selector: 'his-tabella-staff',
  imports: [Button, FormsModule, Tag, TableModule, ToggleSwitch],
  templateUrl: './tabella-staff.html',
  styleUrl: './tabella-staff.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabellaStaff {
  readonly staffManager = inject(StaffManager);

  modificaRuolo = output<StaffMember>();

  roleLabel(role: UserRole): string {
    return UserRoleLabel[role];
  }

  onToggleActive(staff: StaffMember, active: boolean) {
    this.staffManager.setActive(staff.id, active);
  }
}
