import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommandHintComponent } from '../command-hint/command-hint.component';

/**
 * What a front-end-for-a-local-program shows when that program is not answering.
 *
 * The atelier and /code both face the same three causes — it is not running,
 * you are on another machine, or Chrome refused the loopback connection — and
 * said them in two slightly different voices. This is the one voice. The heading,
 * the address it looked for, and the command that starts it are the page's; the
 * controls below (a start switch, a "look again" button) are projected, because
 * what a page can do about it differs: the atelier can ask Windows to launch its
 * engine, and nothing can launch Ollama.
 */
@Component({
  selector: 'app-local-engine-down',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommandHintComponent],
  templateUrl: './local-engine-down.component.html',
  styleUrl: './local-engine-down.component.scss',
})
export class LocalEngineDownComponent {
  /** The whole heading line, e.g. "The engine is not answering". */
  readonly heading = input.required<string>();
  /** Where the program was expected, e.g. 127.0.0.1:11434. */
  readonly address = input.required<string>();
  /** The command that starts it, shown as a block to paste. */
  readonly command = input.required<string>();
}
