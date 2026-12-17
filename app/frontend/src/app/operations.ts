import { inject, Injectable, makeStateKey, REQUEST_CONTEXT, TransferState } from '@angular/core';

export interface Operation {
  connectionId: string;
  platform: string;
  saleReference: string;
  saleAmount: number;
  expectedAmount: number;
  receivedAmount: number | null;
  status: 'PENDING' | 'MATCHED' | 'DIVERGENT';
}

export interface OperationsPage {
  state: 'guest' | 'expired' | 'error' | 'ready';
  operations: Operation[];
  csrf?: string;
  loginUnavailable?: boolean;
  account?: { username: string; role: string; passwordChangeAllowed: boolean };
  passwordChanged?: boolean;
  accountView?: boolean;
  usersView?: boolean;
  users?: { username: string; role: string; passwordChangeAllowed: boolean }[];
  usersUnavailable?: boolean;
  accountResult?: string;
}

const pageKey = makeStateKey<OperationsPage>('operations');

@Injectable({ providedIn: 'root' })
export class OperationsService {
  private readonly transfer = inject(TransferState);
  private readonly context = inject(REQUEST_CONTEXT) as OperationsPage | null;

  read(): OperationsPage {
    if (this.context) {
      this.transfer.set(pageKey, this.context);
      return this.context;
    }
    return this.transfer.get(pageKey, { state: 'guest', operations: [] });
  }
}
