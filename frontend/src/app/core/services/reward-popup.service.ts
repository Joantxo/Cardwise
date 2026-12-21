import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface RewardPopup {
  title: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class RewardPopupService {
  private readonly state = new BehaviorSubject<RewardPopup | null>(null);
  readonly popup$ = this.state.asObservable();

  show(title: string, message: string): void {
    this.state.next({ title, message });
  }

  close(): void {
    this.state.next(null);
  }
}
