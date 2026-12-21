import { Component, inject } from '@angular/core';
import { GradingRulesService } from './grading-rules.service';

@Component({
  selector: 'cw-grading-page',
  standalone: true,
  templateUrl: './grading.page.html',
  styleUrl: './grading.page.css',
})
export class GradingPage {
  private readonly gradingRules = inject(GradingRulesService);
  readonly quota = this.gradingRules.getDailyQuota();
}
