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
    const {round} = store.record(target,score(99));
    store.save(round);
    store.save(round);
    expect(store.data().saved.length).toBe(1);
    for(let n=0;n<11;n++) store.record(target,score(n));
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
    store.save(store.record(target,score(70)).round);
    expect(store.warning()).toBeTruthy();
    expect(store.data().saved.length).toBe(1);
  });
});
