import type { IBackend } from './backend';
import BaseBackend from './BaseBackend';
import { BackendType } from './types';

class NoneBackend extends BaseBackend implements IBackend {
  constructor() {
    super(BackendType.none);
  }
  loadBudgets(): Promise<void> {
    console.error('Method not implemented.');
    return Promise.resolve();
  }
  loadNetWorth(): Promise<void> {
    console.error('Method not implemented.');
    return Promise.resolve();
  }
  loadIncome(): Promise<void> {
    console.error('Method not implemented.');
    return Promise.resolve();
  }
}

export const noneBackend = new NoneBackend();
