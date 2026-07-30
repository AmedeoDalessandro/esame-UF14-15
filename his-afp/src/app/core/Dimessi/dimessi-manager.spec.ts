import { TestBed } from '@angular/core/testing';

import { DimessiManager } from './dimessi-manager';

describe('DimessiManager', () => {
  let service: DimessiManager;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DimessiManager);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
