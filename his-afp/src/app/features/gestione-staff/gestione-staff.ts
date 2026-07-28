import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { Password } from 'primeng/password';
import { SelectModule } from 'primeng/select';
import { TabellaStaff } from '../../pattern/tabella-staff/tabella-staff';
import { StaffManager } from '../../core/Staff/staff-manager';
import { StaffMember, UserRole } from '../../core/Staff/staff.model';

interface RoleOption {
  code: UserRole;
  desc: string;
}

@Component({
  selector: 'his-gestione-staff',
  imports: [
    Button,
    Dialog,
    InputText,
    Message,
    Password,
    ReactiveFormsModule,
    SelectModule,
    TabellaStaff,
  ],
  templateUrl: './gestione-staff.html',
  styleUrl: './gestione-staff.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GestioneStaff {
  readonly staffManager = inject(StaffManager);

  readonly roleOptions: RoleOption[] = [
    { code: 'DOC', desc: 'Medico' },
    { code: 'INF', desc: 'Infermiere' },
    { code: 'AMM', desc: 'Amministrativo' },
  ];

  showCreateDialog = signal(false);
  showEditDialog = signal(false);
  editingStaff = signal<StaffMember | null>(null);

  readonly #fb = inject(FormBuilder);

  nuovoOperatore = this.#fb.group({
    username: [
      '',
      [Validators.required, Validators.minLength(3), Validators.pattern(/^\S+$/)],
      [this.staffManager.usernameAvailableValidator()],
    ],
    password: ['', [Validators.required, Validators.minLength(4)]],
    role: ['', [Validators.required]],
  });

  modificaRuolo = this.#fb.group({
    role: ['', [Validators.required]],
  });

  constructor() {
    this.staffManager.fetchStaff();
  }

  checkFormControl(form: FormGroup, control: string) {
    const fc = form.get(control);
    return fc?.invalid && (fc.touched || fc.dirty);
  }

  checkFormControlError(form: FormGroup, control: string, err: string) {
    const fc = form.get(control);
    if (fc && fc.hasError(err)) {
      return fc.getError(err);
    }
    return null;
  }

  openCreateDialog() {
    this.nuovoOperatore.reset();
    this.showCreateDialog.set(true);
  }

  onCreateSubmit() {
    if (this.nuovoOperatore.invalid || this.nuovoOperatore.pending) {
      this.nuovoOperatore.markAllAsTouched();
      return;
    }
    const { username, password, role } = this.nuovoOperatore.getRawValue();
    this.staffManager.createStaff(
      { username: username ?? '', password: password ?? '', role: role as UserRole },
      () => this.showCreateDialog.set(false),
    );
  }

  openEditDialog(staff: StaffMember) {
    this.editingStaff.set(staff);
    this.modificaRuolo.reset({ role: staff.role });
    this.showEditDialog.set(true);
  }

  onEditSubmit() {
    const staff = this.editingStaff();
    if (!staff || this.modificaRuolo.invalid) {
      this.modificaRuolo.markAllAsTouched();
      return;
    }
    const { role } = this.modificaRuolo.getRawValue();
    this.staffManager.editRole(staff.id, role as UserRole, () => this.showEditDialog.set(false));
  }
}
