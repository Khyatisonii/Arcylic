import { Injectable, signal } from '@angular/core';
import { Difficulty, Target } from '../models/game.model';
import { Score } from '../models/score.model';

export interface Round {
  readonly difficulty?: Difficulty; // Absent on earlier version 1 records.
  id: number;
  date: number;
  name: string;
  hex: string;
  mix: string;
  percentage: number;
}

interface HistoryData {
  version: 1;
  count: number;
  sum: number;
  best: Round | null;
  byTarget: Record<string,number>;
  recent: Round[];
  saved: Round[];
}

const key = 'colorlab.v1';
const validHex = (x: unknown) => typeof x === 'string' && /^#[0-9A-F]{6}$/.test(x);
const validScore = (x: number) => Number.isFinite(x) && x >= 0 && x <= 100;
function valid(data: HistoryData) {
  const round = (r: Round) => r && Number.isSafeInteger(r.id) && r.id > 0 && r.id <= data.count &&
    Number.isFinite(r.date) && Number.isFinite(new Date(r.date).getTime()) &&
    typeof r.name === 'string' && validHex(r.hex) && validHex(r.mix) &&
    validScore(r.percentage) && data.byTarget[r.hex] >= r.percentage;
  return data?.version === 1 && Number.isSafeInteger(data.count) && data.count >= 0 &&
    Number.isFinite(data.sum) && data.sum >= 0 && data.sum <= data.count*100 &&
    data.byTarget && typeof data.byTarget === 'object' && !Array.isArray(data.byTarget) &&
    Object.entries(data.byTarget).every(([hex,n]) => validHex(hex) && validScore(n)) &&
    (data.count ? round(data.best!) : data.best === null) &&
    Array.isArray(data.recent) && data.recent.length === Math.min(10,data.count) && data.recent.every(round) &&
    Array.isArray(data.saved) && data.saved.every(round);
}

@Injectable({providedIn:'root'})
export class StorageService {
  readonly warning = signal('');
  private state = signal<HistoryData>(this.read());
  readonly data = this.state.asReadonly();

  private read(): HistoryData {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (valid(parsed)) {
          for (const record of [parsed.best, ...parsed.recent, ...parsed.saved]) {
            if (record && record.difficulty !== 'easy' && record.difficulty !== 'hard')
              delete record.difficulty;
          }
          return parsed;
        }
        this.warning.set('Unreadable history. Starting fresh.');
      }
    } catch (error) {
      this.warning.set(error instanceof SyntaxError ? 'Unreadable history. Starting fresh.' : 'Storage unavailable. Progress is temporary.');
    }
    return {version:1,count:0,sum:0,best:null,byTarget:{},recent:[],saved:[]};
  }

  private write(data: HistoryData) {
    this.state.set(data);
    try {
      localStorage.setItem(key,JSON.stringify(data));
      this.warning.set('');
    } catch {
      this.warning.set('Browser storage unavailable or full. Changes are temporary.');
    }
  }

  record(target: Target, score: Score, difficulty: Difficulty) {
    const data = this.data();
    const {hex,name} = target;
    const round: Round = {difficulty,id:data.count+1,date:Date.now(),hex,name,mix:score.mixture!,percentage:score.percentage};
    const personalBest = !data.best || round.percentage > data.best.percentage;
    this.write({...data,count:round.id,sum:data.sum+round.percentage,
      best:personalBest ? round : data.best,
      byTarget:{...data.byTarget,[hex]:Math.max(data.byTarget[hex] ?? 0,round.percentage)},
      recent:[round,...data.recent].slice(0,10)});
    return {round,personalBest};
  }

  save(round: Round) {
    const data = this.data();
    if (!data.saved.some(item => item.id === round.id))
      this.write({...data,saved:[round,...data.saved]});
  }

  remove(id: number) {
    const data = this.data();
    this.write({...data,saved:data.saved.filter(item => item.id !== id)});
  }
}
