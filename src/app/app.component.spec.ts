import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';

describe('ColorLab', () => {
  it('renders the generated colour', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(fixture.componentInstance.sample.hex);
  });
});
