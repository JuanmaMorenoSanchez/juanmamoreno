import { Component } from '@angular/core';
import { PRESS } from '@domain/press/press.constants';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-press',
  templateUrl: './press.component.html',
  styleUrls: ['./press.component.scss'],
  imports: [TranslatePipe],
})
export class PressComponent {
  readonly press = PRESS;
}
