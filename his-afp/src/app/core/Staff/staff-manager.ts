import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AbstractControl, AsyncValidatorFn, ValidationErrors } from '@angular/forms';
import { catchError, debounceTime, map, Observable, of, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { APIResponse } from '../models/APIResponse.model';
import { CreateStaffRequest, StaffMember, UserRole, UsernameAvailability } from './staff.model';

@Injectable({
  providedIn: 'root',
})
export class StaffManager {
  readonly #http = inject(HttpClient);
  readonly #staffList = signal<StaffMember[]>([]);
  staffList = this.#staffList.asReadonly();

  public fetchStaff() {
    this.#http.get<APIResponse<StaffMember[]>>(`${environment.apiUrl}/users`).subscribe({
      next: (res) => {
        this.#staffList.set(res.data);
      },
      error: (err) => {
        console.error('Errore durante il fetch dello staff:', err);
      },
    });
  }

  public checkUsernameAvailable(username: string): Observable<boolean> {
    return this.#http
      .get<APIResponse<UsernameAvailability>>(`${environment.apiUrl}/users/check/${username}`)
      .pipe(map((res) => res.data.available));
  }

  public usernameAvailableValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      const username = (control.value as string)?.trim();
      if (!username) {
        return of(null);
      }
      return of(username).pipe(
        debounceTime(300),
        switchMap((value) => this.checkUsernameAvailable(value)),
        map((available) => (available ? null : { usernameTaken: true })),
        catchError(() => of(null)),
      );
    };
  }

  public createStaff(req: CreateStaffRequest, onSuccess: () => void) {
    this.#http.post<APIResponse<StaffMember>>(`${environment.apiUrl}/users`, req).subscribe({
      next: () => {
        this.fetchStaff();
        onSuccess();
      },
      error: (err) => {
        console.error("Errore durante la creazione dell'operatore:", err);
      },
    });
  }

  public editRole(id: number, role: UserRole, onSuccess: () => void) {
    this.#http
      .patch<APIResponse<StaffMember>>(`${environment.apiUrl}/users/${id}/editrole`, { role })
      .subscribe({
        next: () => {
          this.fetchStaff();
          onSuccess();
        },
        error: (err) => {
          console.error('Errore durante il cambio ruolo:', err);
        },
      });
  }

  public setActive(id: number, active: boolean) {
    const action = active ? 'activate' : 'deactivate';
    this.#http
      .patch<APIResponse<null>>(`${environment.apiUrl}/users/${id}/${action}`, {})
      .subscribe({
        next: () => {
          this.fetchStaff();
        },
        error: (err) => {
          console.error("Errore durante l'aggiornamento dello stato dell'operatore:", err);
        },
      });
  }
}
