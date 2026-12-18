import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { AppComponent } from '../../app.component';
import { FeedbackService } from './feedback.service';
import { FeedbackDialog } from './feedback';

describe('Beta feedback', () => {
  it('opens from the header and closes without starting a round', () => {
    const fixture=TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const root: HTMLElement=fixture.nativeElement;
    const button=root.querySelector<HTMLButtonElement>('header .feedback')!;
    expect(button.textContent).toContain('Feedback');
    button.click();
    const dialog=root.querySelector('feedback-dialog dialog') as HTMLDialogElement;
    expect(dialog.open).toBeTrue();
    dialog.querySelector<HTMLButtonElement>('button[type=button]')!.click();
    expect(dialog.open).toBeFalse();
    expect(fixture.componentInstance.game.target()).toBeNull();
  });

  it('blocks empty, blank, oversized and trapped submissions', async () => {
    const send=spyOn(TestBed.inject(FeedbackService),'send');
    const fixture=TestBed.createComponent(FeedbackDialog);
    fixture.detectChanges();
    const dialog=fixture.componentInstance;
    const trap=document.createElement('input');
    for (const [name,message] of [['',''],['  ','hello'],['Tester','  '],['x'.repeat(81),'ok'],['Tester','x'.repeat(2001)]]) {
      dialog.form.setValue({name,message});
      expect(dialog.form.invalid).toBeTrue();
      await dialog.submit(trap);
    }
    dialog.form.setValue({name:'Tester',message:'Hello'});
    trap.type='checkbox';
    trap.checked=true;
    await dialog.submit(trap);
    expect(send).not.toHaveBeenCalled();
  });

  it('trims input, sends once without email, retains failures and clears only on acceptance',async ()=>{
    const request=spyOn(window,'fetch').and.resolveTo(Response.json({success:false}));
    const fixture=TestBed.createComponent(FeedbackDialog);
    fixture.detectChanges();
    const dialog=fixture.componentInstance;
    const value={name:'  Tester ',message:'  Hello  '};
    const trap=document.createElement('input');
    dialog.form.setValue(value);
    const first=dialog.submit(trap);
    expect(dialog.form.disabled).toBeTrue();
    await dialog.submit(trap);
    await first;
    expect(request.calls.count()).toBe(1);
    const [url,options]=request.calls.first().args;
    expect(url).toBe('https://api.web3forms.com/submit');
    expect(options?.method).toBe('POST');
    const body=JSON.parse(String(options?.body));
    expect(Object.keys(body).sort()).toEqual(['access_key','app','from_name','message','name','source','subject']);
    expect(body.name).toBe('Tester');
    expect(body.message).toBe('Hello');
    expect(dialog.state()).toBe('rejected');
    expect(dialog.form.value).toEqual(value);
    request.and.resolveTo(Response.json({success:true}));
    await dialog.submit(trap);
    expect(dialog.state()).toBe('sent');
    expect(dialog.form.value).toEqual({name:'',message:''});
  });

  it('distinguishes transport, HTTP and invalid acceptance responses',async ()=>{
    const service=TestBed.inject(FeedbackService);
    const request=spyOn(window,'fetch').and.rejectWith(new TypeError('Offline'));
    expect(await service.send('Test','Message')).toBe('network');
    request.and.resolveTo(Response.json({success:true},{status:400}));
    expect(await service.send('Test','Message')).toBe('http');
    request.and.resolveTo(Response.json({success:'true'}));
    expect(await service.send('Test','Message')).toBe('rejected');
    request.and.resolveTo(new Response('bad json'));
    expect(await service.send('Test','Message')).toBe('rejected');
  });

  it('aborts on timeout without an automatic retry',fakeAsync(()=>{
    const request=spyOn(window,'fetch').and.callFake((_,options)=>new Promise<Response>((_,reject)=>{
      options?.signal?.addEventListener('abort',()=>reject(new Error('aborted')));
    }));
    let result='';
    TestBed.inject(FeedbackService).send('Test','Hello').then(value=>result=value);
    tick(15000);
    expect(result).toBe('timeout');
    expect(request.calls.count()).toBe(1);
  }));
});
