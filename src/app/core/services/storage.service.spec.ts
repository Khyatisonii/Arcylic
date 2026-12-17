import { StorageService } from './storage.service';

describe('Local history', () => {
  const target = {name:'Red',hex:'#E53935',recipe:{Red:1}};
  const score = (percentage:number) => ({percentage,mixture:'#FFFFFF'});
  beforeEach(() => {
    spyOn(Storage.prototype,'getItem').and.returnValue(null);
    spyOn(Storage.prototype,'setItem');
  });

  it('keeps ten recent rounds and preserves a target record when removing swatches', () => {
    const store = new StorageService();
    const {round} = store.record(target,score(99),'easy');
    store.save(round);
    store.save(round);
    expect(store.data().saved.length).toBe(1);
    for(let n=0;n<11;n++) store.record(target,score(n),'easy');
    store.remove(round.id);
    expect(store.data().recent.length).toBe(10);
    expect(store.data().recent[0].percentage).toBe(10);
    expect(store.data().count).toBe(12);
    expect(store.data().sum).toBe(154);
    expect(store.data().best).toEqual(round);
    expect(store.data().byTarget[target.hex]).toBe(99);
  });

  it('continues in memory when persistence is denied', () => {
    (Storage.prototype.setItem as jasmine.Spy).and.throwError('Quota exceeded');
    const store = new StorageService();
    store.save(store.record(target,score(70),'easy').round);
    expect(store.warning()).toBeTruthy();
    expect(store.data().saved.length).toBe(1);
  });

  it('keeps legacy and partial records alongside new mode snapshots across reload', () => {
    const old={id:1,date:1700000000000,hex:target.hex,name:'Red',mix:'#FFFFFF',percentage:60};
    const get=Storage.prototype.getItem as jasmine.Spy;
    get.and.returnValue(JSON.stringify({version:1,count:1,sum:60,best:old,
      recent:[old],saved:[{...old,difficulty:'invalid'}],byTarget:{[target.hex]:60}}));
    const store=new StorageService();
    expect(store.data().best).toEqual(old);
    expect(store.data().saved).toEqual([old]);
    store.save(store.record(target,score(91),'hard').round);
    get.and.returnValue((Storage.prototype.setItem as jasmine.Spy).calls.mostRecent().args[1]);
    const data=new StorageService().data();
    expect(data.count).toBe(2);
    expect(data.sum).toBe(151);
    expect(data.best?.difficulty).toBe('hard');
    expect(data.recent).toEqual([data.best!,old]);
    expect(data.saved).toEqual(data.recent);
  });

  it('recovers from truncated or incomplete history', () => {
    for (const raw of ['{','{"version":1,"count":2}']) {
      (Storage.prototype.getItem as jasmine.Spy).and.returnValue(raw);
      const store=new StorageService();
      expect(store.warning()).toBeTruthy();
      expect(store.record(target,score(88),'easy').round.id).toBe(1);
    }
  });
});
