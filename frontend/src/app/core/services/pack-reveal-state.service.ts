import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PackRevealStateService {
  private readonly state = new BehaviorSubject(false);
  readonly locked$ = this.state.asObservable();

  setLocked(locked: boolean): void {
    this.state.next(locked);
  }
}
