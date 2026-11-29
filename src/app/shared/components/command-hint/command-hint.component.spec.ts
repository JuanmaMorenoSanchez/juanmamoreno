import { TestBed } from '@angular/core/testing';
import testProviders from '../../../../test-providers';
import { CommandHintComponent } from './command-hint.component';

describe('CommandHintComponent', () => {
  it('prints the command it is given, verbatim', () => {
    TestBed.configureTestingModule({ providers: [...testProviders] });
    const fixture = TestBed.createComponent(CommandHintComponent);
    fixture.componentRef.setInput('command', 'ollama serve');
    fixture.detectChanges();

    const code = (fixture.nativeElement as HTMLElement).querySelector('.command-hint');
    expect(code?.textContent).toBe('ollama serve');
  });
});
