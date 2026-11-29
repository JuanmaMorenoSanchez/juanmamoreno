import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import testProviders from '../../../../test-providers';
import { LocalEngineDownComponent } from './local-engine-down.component';

// A host so the projected control (what each page does about it) can be asserted.
@Component({
  imports: [LocalEngineDownComponent],
  template: `<app-local-engine-down heading="Ollama is not answering" address="127.0.0.1:11434"
    command="ollama serve"
  ><button>Look again</button></app-local-engine-down>`,
})
class HostComponent {}

describe('LocalEngineDownComponent', () => {
  it('shows the heading, the address, the start command, and all three causes', () => {
    TestBed.configureTestingModule({ providers: [...testProviders] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const text = el.textContent ?? '';
    expect(text).toContain('Ollama is not answering');
    expect(text).toContain('127.0.0.1:11434');
    expect(el.querySelector('.command-hint')?.textContent).toBe('ollama serve');
    expect(text).toContain('not running');
    expect(text).toContain('different machine');
    expect(text).toContain('Chrome refused');
  });

  it('projects the page’s own control', () => {
    TestBed.configureTestingModule({ providers: [...testProviders] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(button?.textContent).toContain('Look again');
  });
});
