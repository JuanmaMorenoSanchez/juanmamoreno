import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The exact command to start a local server, as a code block to paste.
 *
 * The pages that are front ends for a program on this machine — the atelier and
 * /code — all say the same thing when that program is not answering: here is the
 * line that starts it. One block so it reads and copies the same everywhere.
 */
@Component({
  selector: 'app-command-hint',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<code class="command-hint">{{ command() }}</code>`,
  styleUrl: './command-hint.component.scss',
})
export class CommandHintComponent {
  /** The command, or newline-separated commands, to run in a terminal. */
  readonly command = input.required<string>();
}
