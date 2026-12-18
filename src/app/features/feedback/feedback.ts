import { ChangeDetectorRef, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Delivery, FeedbackService } from './feedback.service';

@Component({
  selector: 'feedback-dialog',
  imports: [ReactiveFormsModule],
  templateUrl: './feedback.html',
  styleUrl: './feedback.scss'
})
export class FeedbackDialog {
  private readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  private readonly changes = inject(ChangeDetectorRef);
  private readonly service = inject(FeedbackService);
  private opener?: HTMLElement;
  readonly state = signal<'idle' | 'sending' | Delivery>('idle');
  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
    message: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(2000)]]
  });

  open(opener: HTMLElement) {
    this.opener = opener;
    this.state.set('idle');
    this.changes.detectChanges();
    this.modal().nativeElement.showModal();
  }

  closed() {
    this.opener?.focus();
  }

  async submit(botcheck: HTMLInputElement) {
    if (!this.form.valid || this.state() === 'sending' || this.state() === 'sent') return;
    // Unchecked checkboxes are omitted from the JSON, just as in FormData.
    if (botcheck.checked) {
      this.state.set('rejected');
      return;
    }
    const {name,message} = this.form.getRawValue();
    this.state.set('sending');
    this.form.disable();
    const result = await this.service.send(name,message);
    this.form.enable();
    this.state.set(result);
    if (result === 'sent') this.form.reset();
    this.changes.detectChanges();
    const dialog = this.modal().nativeElement;
    dialog.querySelector<HTMLElement>(result === 'sent' ? 'button' : '[type=submit]')?.focus();
  }
}
