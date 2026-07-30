import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { APIResponse } from '../models/APIResponse.model';
import { DischargedPatient } from './dimessi.model';

@Injectable({
  providedIn: 'root',
})
export class DimessiManager {
  readonly #http = inject(HttpClient);
  readonly #dimessi = signal<DischargedPatient[]>([]);
  dimessi = this.#dimessi.asReadonly();

  public fetchDimessi() {
    this.#http
      .get<APIResponse<DischargedPatient[]>>(`${environment.apiUrl}/admissions/reports/discharged`)
      .subscribe({
        next: (res) => {
          this.#dimessi.set(res.data);
        },
        error: (err) => {
          console.error('Errore durante il fetch dei pazienti dimessi:', err);
        },
      });
  }
}
