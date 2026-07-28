import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GestioneStaff } from './gestione-staff';

describe('GestioneStaff', () => {
  let component: GestioneStaff;
  let fixture: ComponentFixture<GestioneStaff>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestioneStaff],
    }).compileComponents();

    fixture = TestBed.createComponent(GestioneStaff);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
