import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { TextFormComponent } from './text-form.component';

/** Which text is being corrected, or null to write a new one. */
export interface TextFormDialogData {
  slug: string | null;
}

/**
 * The authoring form, in a window over the page.
 *
 * A wrapper so the form stays a component that knows nothing about being in a
 * dialog, the way the cv form does.
 */
@Component({
  selector: 'app-text-form-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextFormComponent, MatDialogContent, MatDialogTitle, TranslatePipe],
  template: `
    <h2 mat-dialog-title>
      {{ (data.slug ? 'textsPage.form.edit' : 'textsPage.form.new') | translate }}
    </h2>
    <mat-dialog-content>
      <app-text-form [slug]="data.slug" (done)="ref.close()" />
    </mat-dialog-content>
  `,
})
export class TextFormDialogComponent {
  protected readonly data = inject<TextFormDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<TextFormDialogComponent>);
}
